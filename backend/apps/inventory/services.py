from django.db import transaction

from apps.catalog.models import Product

from .models import StockMovement


class InsufficientStock(Exception):
    def __init__(self, product, requested):
        self.product = product
        self.requested = requested
        super().__init__(
            f"Stock insuffisant pour « {product.name} » : {product.stock} disponible(s), "
            f"{requested} demandé(s)."
        )


@transaction.atomic
def adjust_stock(product_id, quantity, reason, reference="", user=None):
    """Modifie le stock d'un produit de façon atomique et journalisée.

    La ligne produit est verrouillée (SELECT ... FOR UPDATE) pour éviter
    que deux commandes simultanées vendent le même dernier article.
    Si une sortie fait passer le stock sous le seuil d'alerte, la boutique est prévenue.
    """
    product = Product.objects.select_for_update().get(pk=product_id)
    previous = product.stock
    new_stock = previous + quantity
    if new_stock < 0:
        raise InsufficientStock(product, -quantity)
    product.stock = new_stock
    product.save(update_fields=["stock", "updated_at"])
    StockMovement.objects.create(
        product=product,
        quantity=quantity,
        reason=reason,
        reference=reference,
        stock_after=new_stock,
        created_by=user,
    )
    if previous > product.low_stock_threshold >= new_stock:
        from apps.orders.notifications import notify_low_stock

        notify_low_stock(product)
    return product


@transaction.atomic
def count_stock(product_id, counted, reference="", user=None):
    """Inventaire : aligne le stock sur la quantité comptée en rayon.

    L'écart (positif ou négatif) est journalisé en « Ajustement inventaire ».
    Renvoie l'écart appliqué (0 si le stock était déjà juste).
    """
    product = Product.objects.select_for_update().get(pk=product_id)
    difference = counted - product.stock
    if difference:
        adjust_stock(product.pk, difference, StockMovement.Reason.ADJUSTMENT, reference, user)
    return difference
