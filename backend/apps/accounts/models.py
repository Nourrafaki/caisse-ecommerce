from django.conf import settings
from django.contrib.auth.models import AbstractUser
from django.core.validators import RegexValidator
from django.db import models

phone_validator = RegexValidator(
    regex=r"^\+?[0-9 ]{9,20}$",
    message="Numéro de téléphone invalide (ex : +212 6 12 34 56 78).",
)


class User(AbstractUser):
    """Utilisateur personnalisé : connexion par e-mail unique, champs pro."""

    email = models.EmailField("adresse e-mail", unique=True)
    phone = models.CharField("téléphone", max_length=20, blank=True, validators=[phone_validator])
    company_name = models.CharField("société", max_length=150, blank=True)
    ice = models.CharField(
        "ICE",
        max_length=15,
        blank=True,
        validators=[RegexValidator(r"^\d{15}$", "L'ICE doit contenir 15 chiffres.")],
    )

    class Meta:
        verbose_name = "utilisateur"
        verbose_name_plural = "utilisateurs"

    def __str__(self):
        return self.email or self.username


class Address(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="addresses"
    )
    full_name = models.CharField("nom complet", max_length=150)
    phone = models.CharField("téléphone", max_length=20, validators=[phone_validator])
    line1 = models.CharField("adresse", max_length=255)
    line2 = models.CharField("complément", max_length=255, blank=True)
    city = models.CharField("ville", max_length=100)
    postal_code = models.CharField("code postal", max_length=10, blank=True)
    country = models.CharField("pays", max_length=2, default="MA")
    is_default = models.BooleanField("adresse par défaut", default=False)

    class Meta:
        verbose_name = "adresse"
        verbose_name_plural = "adresses"
        constraints = [
            models.UniqueConstraint(
                fields=["user"],
                condition=models.Q(is_default=True),
                name="unique_default_address_per_user",
            )
        ]

    def __str__(self):
        return f"{self.full_name} — {self.city}"
