from decimal import Decimal

from django.db import IntegrityError, transaction
from django.utils import timezone

from apps.cart.models import Cart, CartItem
from apps.inventory.models import StockMovement
from apps.inventory.services import adjust_stock

from .models import Order, OrderEvent, OrderItem

# Livraison gratuite sur toutes les commandes. Pour réintroduire des frais,
# modifier uniquement compute_shipping (le site affiche ce que le serveur calcule).
SHIPPING_COST = Decimal("0.00")


class EmptyCart(Exception):
    pass


class ProductUnavailable(Exception):
    """Produit retiré de la vente (non publié ou catégorie masquée)."""

    def __init__(self, message, product=None):
        self.product = product
        super().__init__(message)


class InvalidTransition(Exception):
    """Changement de statut non autorisé par Order.TRANSITIONS."""


def compute_shipping(subtotal):
    return SHIPPING_COST


@transaction.atomic
def create_order_from_cart(cart, **customer):
    """Transforme un panier en commande, dans une seule transaction.

    - le prix de chaque produit est copié dans OrderItem (prix historique) ;
    - le stock est décrémenté sous verrou ; si un seul article manque,
      toute la transaction est annulée (aucune commande partielle) ;
    - le panier est verrouillé : un double envoi simultané ne crée qu'une commande.
    """
    # Verrou sur le panier : une seconde transaction attend ici, puis trouve le panier vide.
    Cart.objects.select_for_update().get(pk=cart.pk)
    items = list(cart.items.select_related("product__category").order_by("product_id"))
    if not items:
        raise EmptyCart("Le panier est vide.")
    for item in items:
        if not (item.product.is_active and item.product.category.is_active):
            raise ProductUnavailable(f"« {item.product.name} » n'est plus en vente.", item.product)

    order = Order.objects.create(user=cart.user, **customer)
    subtotal = Decimal("0.00")
    for item in items:
        # Le tri par product_id évite les interblocages entre transactions.
        product = adjust_stock(
            item.product_id, -item.quantity, StockMovement.Reason.SALE, reference=order.number
        )
        OrderItem.objects.create(
            order=order,
            product=product,
            product_name=product.name,
            product_sku=product.sku,
            unit_price=product.price,
            quantity=item.quantity,
        )
        subtotal += product.price * item.quantity

    order.subtotal = subtotal
    order.shipping_cost = compute_shipping(subtotal)
    order.total = subtotal + order.shipping_cost
    order.save(update_fields=["subtotal", "shipping_cost", "total", "updated_at"])
    cart.items.all().delete()
    return order


def place_order(*, lines, idempotency_key, **customer):
    """Crée une commande à partir des lignes validées [(produit, quantité)] envoyées au checkout.

    Réutilise create_order_from_cart (prix relus en base, stock verrouillé, transaction
    unique). Si la clé anti-doublon a déjà servi, renvoie la commande existante :
    un double clic ou un renvoi réseau ne crée jamais une 2e commande.
    Renvoie (commande, créée).
    """
    existing = Order.objects.filter(idempotency_key=idempotency_key).first()
    if existing:
        return existing, False
    try:
        with transaction.atomic():
            cart = Cart.objects.create(session_key=idempotency_key.hex)
            CartItem.objects.bulk_create(
                [CartItem(cart=cart, product=product, quantity=quantity) for product, quantity in lines]
            )
            order = create_order_from_cart(cart, idempotency_key=idempotency_key, **customer)
            OrderEvent.objects.create(order=order, to_status=order.status, message="Commande passée sur le site")
            cart.delete()
    except IntegrityError:
        # Envoi simultané avec la même clé : l'autre transaction a créé la commande.
        existing = Order.objects.filter(idempotency_key=idempotency_key).first()
        if existing is None:
            raise
        return existing, False
    return order, True


@transaction.atomic
def change_order_status(order_id, new_status, user=None, message=""):
    """Fait avancer une commande en respectant Order.TRANSITIONS.

    À l'annulation, le stock décrémenté lors de la commande est remis en vente une
    seule fois (stock_restored), même en cas de clics ou d'appels concurrents.
    """
    order = Order.objects.select_for_update().get(pk=order_id)
    if not order.can_transition_to(new_status):
        raise InvalidTransition(
            f"{order.number} : passage de « {order.get_status_display()} » à "
            f"« {Order.Status(new_status).label} » non autorisé."
        )
    previous = order.status
    if new_status == Order.Status.CANCELLED and not order.stock_restored:
        for item in order.items.exclude(product=None).order_by("product_id"):
            adjust_stock(item.product_id, item.quantity, StockMovement.Reason.CANCELLATION, order.number, user)
        order.stock_restored = True
    order.status = new_status
    order.save(update_fields=["status", "stock_restored", "updated_at"])
    OrderEvent.objects.create(order=order, from_status=previous, to_status=new_status, message=message, created_by=user)
    return order


@transaction.atomic
def mark_order_paid(order_id, user=None):
    """Enregistre l'encaissement (paiement à la livraison) : possible une fois la commande
    expédiée ou livrée, jamais sur une commande annulée ni deux fois."""
    order = Order.objects.select_for_update().get(pk=order_id)
    if order.payment_status == Order.PaymentStatus.PAID:
        raise InvalidTransition(f"{order.number} est déjà marquée payée.")
    if order.status not in (Order.Status.SHIPPED, Order.Status.DELIVERED):
        raise InvalidTransition(f"{order.number} : l'encaissement se constate à la livraison (commande expédiée ou livrée).")
    order.payment_status = Order.PaymentStatus.PAID
    order.paid_at = timezone.now()
    order.save(update_fields=["payment_status", "paid_at", "updated_at"])
    OrderEvent.objects.create(order=order, from_status=order.status, to_status=order.status, message="Paiement encaissé", created_by=user)
    return order
