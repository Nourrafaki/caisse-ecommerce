import re

from rest_framework import serializers

from apps.catalog.models import Product

from .models import Order, OrderItem
from .services import compute_shipping

MAX_LINES = 30
MAX_QUANTITY = 99
# Numéros marocains : fixe (05), mobile (06, 07), saisis avec +212, 00212 ou 0.
PHONE_RE = re.compile(r"^(?:\+212|00212|0)([5-7]\d{8})$")


def normalize_moroccan_phone(value):
    """« 06 12-34.56 78 » → « +212612345678 » ; ValidationError si le numéro n'est pas marocain."""
    compact = re.sub(r"[\s.\-()]", "", value or "")
    match = PHONE_RE.match(compact)
    if not match:
        raise serializers.ValidationError(
            "Numéro marocain invalide : 10 chiffres commençant par 05, 06 ou 07 (ou +212…)."
        )
    return f"+212{match.group(1)}"


class LineSerializer(serializers.Serializer):
    # Seuls le produit et la quantité sont acceptés : un prix envoyé par le navigateur est ignoré.
    product = serializers.SlugField(max_length=220)
    quantity = serializers.IntegerField(min_value=1, max_value=MAX_QUANTITY)


class LinesMixin:
    """Valide les lignes : produits publiés, doublons fusionnés, quantités bornées."""

    def validate_items(self, items):
        if not items:
            raise serializers.ValidationError("Votre panier est vide.")
        if len(items) > MAX_LINES:
            raise serializers.ValidationError(f"{MAX_LINES} produits différents maximum par commande.")
        quantities = {}
        for line in items:
            quantities[line["product"]] = quantities.get(line["product"], 0) + line["quantity"]
        products = Product.objects.published().in_bulk(list(quantities), field_name="slug")
        unknown = [slug for slug in quantities if slug not in products]
        if unknown:
            raise serializers.ValidationError(f"Produit introuvable ou retiré de la vente : {', '.join(unknown)}.")
        too_many = [products[slug].name for slug, q in quantities.items() if q > MAX_QUANTITY]
        if too_many:
            raise serializers.ValidationError(f"{MAX_QUANTITY} unités maximum par produit ({', '.join(too_many)}).")
        return [(products[slug], quantity) for slug, quantity in quantities.items()]


class OrderPreviewSerializer(LinesMixin, serializers.Serializer):
    items = LineSerializer(many=True)


class CheckoutSerializer(LinesMixin, serializers.Serializer):
    first_name = serializers.CharField(max_length=70, label="prénom")
    last_name = serializers.CharField(max_length=70, label="nom")
    email = serializers.EmailField()
    phone = serializers.CharField(max_length=30)
    company_name = serializers.CharField(max_length=150, required=False, allow_blank=True, default="")
    shipping_line1 = serializers.CharField(max_length=255, label="adresse")
    shipping_line2 = serializers.CharField(max_length=255, required=False, allow_blank=True, default="")
    shipping_city = serializers.CharField(max_length=100, label="ville")
    shipping_postal_code = serializers.RegexField(
        r"^\d{5}$", required=False, allow_blank=True, default="",
        error_messages={"invalid": "Code postal marocain : 5 chiffres."},
    )
    note = serializers.CharField(max_length=1000, required=False, allow_blank=True, default="")
    # Paiement à la livraison uniquement pour le lancement.
    payment_method = serializers.ChoiceField(choices=[Order.PaymentMethod.CASH_ON_DELIVERY])
    idempotency_key = serializers.UUIDField()
    items = LineSerializer(many=True)

    def validate_phone(self, value):
        return normalize_moroccan_phone(value)

    def to_order_kwargs(self):
        data = self.validated_data
        return {
            "lines": data["items"],
            "idempotency_key": data["idempotency_key"],
            "full_name": f"{data['first_name'].strip()} {data['last_name'].strip()}",
            "email": data["email"],
            "phone": data["phone"],
            "company_name": data["company_name"],
            "shipping_line1": data["shipping_line1"],
            "shipping_line2": data["shipping_line2"],
            "shipping_city": data["shipping_city"],
            "shipping_postal_code": data["shipping_postal_code"],
            "note": data["note"],
            "payment_method": data["payment_method"],
        }


def preview(lines):
    """Récapitulatif calculé côté serveur (prix en base, frais de livraison, disponibilité)."""
    rows, subtotal, problems = [], 0, []
    for product, quantity in lines:
        line_total = product.price * quantity
        subtotal += line_total
        available = product.stock >= quantity
        if not available:
            problems.append({
                "code": "insufficient_stock", "product": product.slug, "available": product.stock,
                "detail": f"« {product.name} » : {product.stock} disponible(s), {quantity} demandé(s).",
            })
        rows.append({
            "product": product.slug, "name": product.name, "sku": product.sku,
            "unit_price": f"{product.price:.2f}", "quantity": quantity,
            "line_total": f"{line_total:.2f}", "available": available,
        })
    shipping = compute_shipping(subtotal)
    return {
        "items": rows, "subtotal": f"{subtotal:.2f}", "shipping_cost": f"{shipping:.2f}",
        "total": f"{subtotal + shipping:.2f}", "problems": problems,
    }


class OrderItemOutSerializer(serializers.ModelSerializer):
    line_total = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)

    class Meta:
        model = OrderItem
        fields = ["product_name", "product_sku", "unit_price", "quantity", "line_total"]


class OrderConfirmationSerializer(serializers.ModelSerializer):
    """Réponse du checkout : uniquement ce que le client vient lui-même de saisir."""

    items = OrderItemOutSerializer(many=True, read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    payment_method_label = serializers.CharField(source="get_payment_method_display", read_only=True)
    payment_status_label = serializers.CharField(source="get_payment_status_display", read_only=True)

    class Meta:
        model = Order
        fields = [
            "number", "status", "status_label", "payment_method", "payment_method_label",
            "payment_status", "payment_status_label", "full_name", "email", "phone",
            "shipping_line1", "shipping_line2", "shipping_city", "shipping_postal_code",
            "items", "subtotal", "shipping_cost", "total", "created_at",
        ]
