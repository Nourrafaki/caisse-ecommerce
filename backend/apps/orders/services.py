from decimal import Decimal

from django.db import transaction

from apps.cart.models import Cart
from apps.inventory.models import StockMovement
from apps.inventory.services import adjust_stock

from .models import Order, OrderItem

FREE_SHIPPING_THRESHOLD = Decimal("2000.00")
SHIPPING_COST = Decimal("50.00")


class EmptyCart(Exception):
    pass


class ProductUnavailable(Exception):
    """Produit retiré de la vente (non publié ou catégorie masquée)."""


def compute_shipping(subtotal):
    return Decimal("0.00") if subtotal >= FREE_SHIPPING_THRESHOLD else SHIPPING_COST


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
            raise ProductUnavailable(f"« {item.product.name} » n'est plus en vente.")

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
