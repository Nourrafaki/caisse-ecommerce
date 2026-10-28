from django.core.validators import MinValueValidator
from django.db import models

from apps.accounts.models import phone_validator


class QuoteRequest(models.Model):
    class Status(models.TextChoices):
        NEW = "new", "Nouveau"
        IN_PROGRESS = "in_progress", "En cours"
        SENT = "sent", "Devis envoyé"
        WON = "won", "Gagné"
        LOST = "lost", "Perdu"

    class BusinessType(models.TextChoices):
        RESTAURANT = "restaurant", "Restaurant / Café"
        RETAIL = "retail", "Commerce de détail"
        SUPERMARKET = "supermarket", "Supérette / Supermarché"
        BAKERY = "bakery", "Boulangerie / Pâtisserie"
        PHARMACY = "pharmacy", "Pharmacie / Parapharmacie"
        OTHER = "other", "Autre"

    full_name = models.CharField("nom complet", max_length=150)
    company_name = models.CharField("société", max_length=150, blank=True)
    email = models.EmailField()
    phone = models.CharField("téléphone", max_length=20, validators=[phone_validator])
    city = models.CharField("ville", max_length=100)
    business_type = models.CharField(
        "type d'activité", max_length=20, choices=BusinessType.choices, default=BusinessType.OTHER
    )
    product = models.ForeignKey(
        "catalog.Product", null=True, blank=True, on_delete=models.SET_NULL,
        related_name="quote_requests", verbose_name="produit concerné",
    )
    quantity = models.PositiveIntegerField("quantité", default=1, validators=[MinValueValidator(1)])
    message = models.TextField(max_length=3000)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.NEW)
    internal_note = models.TextField("note interne", blank=True)
    created_at = models.DateTimeField("reçu le", auto_now_add=True)

    class Meta:
        verbose_name = "demande de devis"
        verbose_name_plural = "demandes de devis"
        ordering = ["-created_at"]

    def __str__(self):
        return f"Devis {self.full_name} ({self.created_at:%d/%m/%Y})"
