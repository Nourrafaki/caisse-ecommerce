from decimal import Decimal

from django.core.validators import FileExtensionValidator, MinValueValidator
from django.db import models
from django.db.models import F, Q
from django.utils.text import slugify


def unique_slug(instance, value, fallback):
    """Slug dérivé de value, suffixé (-2, -3…) s'il est déjà pris par un autre objet."""
    max_length = instance._meta.get_field("slug").max_length
    base = (slugify(value) or fallback)[: max_length - 6]
    others = type(instance).objects.exclude(pk=instance.pk)
    slug, n = base, 2
    while others.filter(slug=slug).exists():
        slug = f"{base}-{n}"
        n += 1
    return slug


class TimeStampedModel(models.Model):
    created_at = models.DateTimeField("créé le", auto_now_add=True)
    updated_at = models.DateTimeField("modifié le", auto_now=True)

    class Meta:
        abstract = True


class Category(TimeStampedModel):
    name = models.CharField("nom", max_length=120, unique=True)
    slug = models.SlugField(max_length=140, unique=True, blank=True)
    description = models.TextField(blank=True)
    parent = models.ForeignKey(
        "self", null=True, blank=True, on_delete=models.PROTECT, related_name="children"
    )
    position = models.PositiveIntegerField("ordre", default=0)
    is_active = models.BooleanField("active", default=True)

    class Meta:
        verbose_name = "catégorie"
        verbose_name_plural = "catégories"
        ordering = ["position", "name"]

    def __str__(self):
        return self.name

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = unique_slug(self, self.name, "categorie")
        super().save(*args, **kwargs)


class ProductQuerySet(models.QuerySet):
    def published(self):
        return self.filter(is_active=True, category__is_active=True)


class Product(TimeStampedModel):
    category = models.ForeignKey(
        Category, on_delete=models.PROTECT, related_name="products", verbose_name="catégorie"
    )
    name = models.CharField("nom", max_length=200)
    slug = models.SlugField(max_length=220, unique=True, blank=True)
    sku = models.CharField("référence (SKU)", max_length=50, unique=True)
    brand = models.CharField("marque", max_length=100, blank=True)
    short_description = models.CharField("résumé", max_length=300, blank=True)
    description = models.TextField(blank=True)
    price = models.DecimalField(
        "prix TTC (MAD)",
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.00"))],
    )
    compare_at_price = models.DecimalField(
        "ancien prix (MAD)", max_digits=10, decimal_places=2, null=True, blank=True
    )
    stock = models.PositiveIntegerField(default=0)
    low_stock_threshold = models.PositiveIntegerField(
        "seuil d'alerte",
        default=3,
        help_text="Quand le stock descend à ce niveau, le produit passe en « Stock faible » "
        "et une alerte e-mail est envoyée à la boutique.",
    )
    specifications = models.JSONField(
        "caractéristiques techniques",
        default=dict,
        blank=True,
        help_text='Ex : {"Écran": "15,6 pouces tactile", "Processeur": "Quad-core"}',
    )
    warranty_months = models.PositiveSmallIntegerField("garantie (mois)", default=12)
    is_active = models.BooleanField("publié", default=True)
    is_featured = models.BooleanField("mis en avant", default=False)

    objects = ProductQuerySet.as_manager()

    class Meta:
        verbose_name = "produit"
        verbose_name_plural = "produits"
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["is_active", "is_featured"])]
        constraints = [
            models.CheckConstraint(condition=Q(price__gte=0), name="product_price_non_negative"),
            models.CheckConstraint(condition=Q(stock__gte=0), name="product_stock_non_negative"),
            models.CheckConstraint(
                condition=Q(compare_at_price__isnull=True) | Q(compare_at_price__gt=F("price")),
                name="product_compare_price_gt_price",
            ),
        ]

    def __str__(self):
        return self.name

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = unique_slug(self, self.name, "produit")
        # Champ vidé dans l'admin : le formulaire envoie None, la base exige un objet.
        if self.specifications is None:
            self.specifications = {}
        super().save(*args, **kwargs)

    @property
    def in_stock(self):
        return self.stock > 0

    @property
    def stock_level(self):
        """« out » (rupture), « low » (à réapprovisionner) ou « ok »."""
        if self.stock == 0:
            return "out"
        if self.stock <= self.low_stock_threshold:
            return "low"
        return "ok"


def validate_image_size(file):
    from django.conf import settings
    from django.core.exceptions import ValidationError

    # Seule une nouvelle image est contrôlée : relire la taille d'une image déjà enregistrée
    # échouerait si son fichier a disparu du disque, et bloquerait l'enregistrement du produit.
    if getattr(file, "_committed", False):
        return
    if file.size > settings.MAX_UPLOAD_SIZE:
        raise ValidationError(f"Image trop lourde : {file.size // 1024} Ko (5 Mo maximum).")


class ProductImage(models.Model):
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="images")
    image = models.ImageField(
        upload_to="products/%Y/%m/",
        validators=[FileExtensionValidator(["jpg", "jpeg", "png", "webp"]), validate_image_size],
        help_text="JPG, PNG ou WebP, 5 Mo maximum. Utilisez uniquement des photos dont vous avez les droits.",
    )
    alt_text = models.CharField("texte alternatif", max_length=200, blank=True)
    position = models.PositiveIntegerField("ordre", default=0)

    class Meta:
        verbose_name = "image produit"
        verbose_name_plural = "images produit"
        ordering = ["position", "id"]

    def __str__(self):
        return self.alt_text or f"Image de {self.product}"
