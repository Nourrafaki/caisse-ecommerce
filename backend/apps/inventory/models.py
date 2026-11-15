from django.conf import settings
from django.db import models


class StockMovement(models.Model):
    """Journal de chaque variation de stock (traçabilité)."""

    class Reason(models.TextChoices):
        RESTOCK = "restock", "Réapprovisionnement"
        SALE = "sale", "Vente"
        RETURN = "return", "Retour client"
        ADJUSTMENT = "adjustment", "Ajustement inventaire"
        CANCELLATION = "cancellation", "Annulation de commande"

    product = models.ForeignKey(
        "catalog.Product", on_delete=models.CASCADE, related_name="stock_movements"
    )
    quantity = models.IntegerField("variation", help_text="Positif = entrée, négatif = sortie")
    reason = models.CharField("motif", max_length=20, choices=Reason.choices)
    reference = models.CharField("référence", max_length=100, blank=True)
    stock_after = models.PositiveIntegerField("stock après mouvement")
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, verbose_name="par"
    )
    created_at = models.DateTimeField("date", auto_now_add=True)

    class Meta:
        verbose_name = "mouvement de stock"
        verbose_name_plural = "mouvements de stock"
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(condition=~models.Q(quantity=0), name="stock_movement_non_zero")
        ]

    def __str__(self):
        return f"{self.product} : {self.quantity:+d} ({self.get_reason_display()})"
