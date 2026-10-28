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
    """
    product = Product.objects.select_for_update().get(pk=product_id)
    new_stock = product.stock + quantity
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
    return product
