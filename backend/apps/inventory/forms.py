from django import forms

from .models import StockMovement
from .services import InsufficientStock, adjust_stock, count_stock


class StockAdjustmentForm(forms.Form):
    """Formulaire « Ajuster le stock » de l'admin : chaque opération crée un mouvement tracé."""

    OPERATIONS = [
        ("restock", "Réception de marchandise (ajoute au stock)"),
        ("return", "Retour client (ajoute au stock)"),
        ("loss", "Sortie : casse, perte, usage interne (retire du stock)"),
        ("count", "Inventaire : je saisis la quantité comptée en rayon"),
    ]

    operation = forms.ChoiceField(label="Opération", choices=OPERATIONS, initial="restock", widget=forms.RadioSelect)
    quantity = forms.IntegerField(label="Quantité", min_value=0, max_value=100_000)
    note = forms.CharField(
        label="Note (facultatif)", max_length=100, required=False,
        help_text="Ex : bon de livraison n° 1234, fournisseur, raison de la casse.",
    )

    def __init__(self, *args, product, **kwargs):
        self.product = product
        super().__init__(*args, **kwargs)

    def clean(self):
        data = super().clean()
        if data.get("operation") != "count" and data.get("quantity") == 0:
            self.add_error("quantity", "Saisissez une quantité supérieure à 0.")
        return data

    def save(self, user):
        """Applique l'opération et renvoie le message à afficher."""
        operation, quantity = self.cleaned_data["operation"], self.cleaned_data["quantity"]
        note = self.cleaned_data["note"]
        if operation == "count":
            difference = count_stock(self.product.pk, quantity, note or "Inventaire", user)
            if not difference:
                return f"Inventaire de « {self.product.name} » : le stock ({quantity}) était déjà juste."
            return f"Inventaire de « {self.product.name} » : écart de {difference:+d}, stock = {quantity}."
        reason, sign = {
            "restock": (StockMovement.Reason.RESTOCK, 1),
            "return": (StockMovement.Reason.RETURN, 1),
            "loss": (StockMovement.Reason.ADJUSTMENT, -1),
        }[operation]
        try:
            product = adjust_stock(self.product.pk, sign * quantity, reason, note, user)
        except InsufficientStock:
            self.add_error("quantity", f"Impossible : il n'y a que {self.product.stock} unité(s) en stock.")
            return None
        return f"« {product.name} » : {sign * quantity:+d}, nouveau stock = {product.stock}."
