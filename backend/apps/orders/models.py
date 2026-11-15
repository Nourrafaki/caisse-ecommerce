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
        PREPARING = "preparing", "En préparation"
        SHIPPED = "shipped", "Expédiée"
        DELIVERED = "delivered", "Livrée"
        CANCELLED = "cancelled", "Annulée"

    class PaymentMethod(models.TextChoices):
        CASH_ON_DELIVERY = "cod", "Paiement à la livraison"
        BANK_TRANSFER = "transfer", "Virement bancaire"

    class PaymentStatus(models.TextChoices):
        UNPAID = "unpaid", "Non payée"
        PAID = "paid", "Payée"

    # Transitions autorisées : une commande avance étape par étape ; l'annulation
    # n'est possible qu'avant l'expédition ; livrée et annulée sont des états finaux.
    TRANSITIONS = {
        Status.PENDING: {Status.CONFIRMED, Status.CANCELLED},
        Status.CONFIRMED: {Status.PREPARING, Status.CANCELLED},
        Status.PREPARING: {Status.SHIPPED, Status.CANCELLED},
        Status.SHIPPED: {Status.DELIVERED},
        Status.DELIVERED: set(),
        Status.CANCELLED: set(),
    }

    number = models.CharField("numéro", max_length=20, unique=True, default=generate_order_number)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL,
        related_name="orders", verbose_name="compte client",
    )
    status = models.CharField("statut", max_length=20, choices=Status.choices, default=Status.PENDING)
    payment_method = models.CharField(
        "paiement", max_length=20, choices=PaymentMethod.choices,
        default=PaymentMethod.CASH_ON_DELIVERY,
    )
    # Une commande n'est payée que lorsque l'encaissement est constaté (jamais à la confirmation).
    payment_status = models.CharField(
        "paiement reçu", max_length=20, choices=PaymentStatus.choices, default=PaymentStatus.UNPAID
    )
    paid_at = models.DateTimeField("payée le", null=True, blank=True)
    # Clé envoyée par le navigateur : un double envoi renvoie la même commande au lieu d'en créer une 2e.
    idempotency_key = models.UUIDField("clé anti-doublon", null=True, blank=True, unique=True, editable=False)
    # Vrai une fois le stock remis en vente après annulation : empêche une double restauration.
    stock_restored = models.BooleanField("stock restauré", default=False)
    admin_note = models.TextField("note interne", blank=True)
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
    updated_at = models.DateTimeField("modifiée le", auto_now=True)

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

    def can_transition_to(self, status):
        return status in self.TRANSITIONS.get(self.status, set())


class OrderEvent(models.Model):
    """Historique des changements de statut et de paiement (qui, quand, quoi)."""

    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="events")
    from_status = models.CharField("ancien statut", max_length=20, blank=True)
    to_status = models.CharField("nouveau statut", max_length=20)
    message = models.CharField(max_length=255, blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, verbose_name="par"
    )
    created_at = models.DateTimeField("le", auto_now_add=True)

    class Meta:
        verbose_name = "événement de commande"
        verbose_name_plural = "historique"
        ordering = ["created_at", "id"]

    def __str__(self):
        return f"{self.order} : {self.from_status or '—'} → {self.to_status}"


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
