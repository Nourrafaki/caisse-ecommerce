import secrets
from decimal import Decimal

from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models
from django.db.models import Q

from apps.accounts.models import phone_validator


def generate_order_number():
    return f"CMD-{secrets.token_hex(4).upper()}"


class Order(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "En attente"
        CONFIRMED = "confirmed", "Confirmée"
        SHIPPED = "shipped", "Expédiée"
        DELIVERED = "delivered", "Livrée"
        CANCELLED = "cancelled", "Annulée"

    class PaymentMethod(models.TextChoices):
        CASH_ON_DELIVERY = "cod", "Paiement à la livraison"
        BANK_TRANSFER = "transfer", "Virement bancaire"

    number = models.CharField("numéro", max_length=20, unique=True, default=generate_order_number)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL,
        related_name="orders",
    )
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    payment_method = models.CharField(
        "paiement", max_length=20, choices=PaymentMethod.choices,
        default=PaymentMethod.CASH_ON_DELIVERY,
    )
    # Coordonnées et adresse figées au moment de la commande.
    email = models.EmailField()
    full_name = models.CharField("nom complet", max_length=150)
    phone = models.CharField("téléphone", max_length=20, validators=[phone_validator])
    company_name = models.CharField("société", max_length=150, blank=True)
    shipping_line1 = models.CharField("adresse", max_length=255)
    shipping_line2 = models.CharField("complément", max_length=255, blank=True)
    shipping_city = models.CharField("ville", max_length=100)
    shipping_postal_code = models.CharField("code postal", max_length=10, blank=True)
    note = models.TextField("note client", blank=True)

    subtotal = models.DecimalField("sous-total (MAD)", max_digits=12, decimal_places=2, default=Decimal("0.00"))
    shipping_cost = models.DecimalField("livraison (MAD)", max_digits=10, decimal_places=2, default=Decimal("0.00"))
    total = models.DecimalField("total (MAD)", max_digits=12, decimal_places=2, default=Decimal("0.00"))

    created_at = models.DateTimeField("passée le", auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "commande"
        verbose_name_plural = "commandes"
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=Q(subtotal__gte=0) & Q(shipping_cost__gte=0) & Q(total__gte=0),
                name="order_amounts_non_negative",
            ),
        ]

    def __str__(self):
        return self.number


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    # SET_NULL : la ligne de commande survit à la suppression du produit.
    product = models.ForeignKey(
        "catalog.Product", null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    # Instantané historique du produit au moment de l'achat.
    product_name = models.CharField("produit", max_length=200)
    product_sku = models.CharField("SKU", max_length=50)
    unit_price = models.DecimalField(
        "prix unitaire (MAD)", max_digits=10, decimal_places=2,
        validators=[MinValueValidator(Decimal("0.00"))],
    )
    quantity = models.PositiveIntegerField("quantité", validators=[MinValueValidator(1)])

    class Meta:
        verbose_name = "ligne de commande"
        verbose_name_plural = "lignes de commande"
        constraints = [
            models.CheckConstraint(condition=Q(quantity__gte=1), name="order_item_quantity_positive"),
            models.CheckConstraint(condition=Q(unit_price__gte=0), name="order_item_price_non_negative"),
        ]

    def __str__(self):
        return f"{self.quantity} × {self.product_name}"

    @property
    def line_total(self):
        return self.unit_price * self.quantity
