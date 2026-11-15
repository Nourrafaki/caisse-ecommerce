from django.contrib import admin
from django.urls import reverse
from django.utils.html import format_html

from .models import StockMovement


@admin.register(StockMovement)
class StockMovementAdmin(admin.ModelAdmin):
    """Historique en lecture seule : les mouvements se créent via « Ajuster le stock » sur la fiche produit,
    les commandes et les annulations (service adjust_stock)."""

    list_display = ("created_at", "product_link", "variation", "reason", "stock_after", "reference", "created_by")
    list_filter = ("reason", "created_at")
    list_select_related = ("product", "created_by")
    search_fields = ("product__name", "product__sku", "reference")
    date_hierarchy = "created_at"
    readonly_fields = [f.name for f in StockMovement._meta.fields]

    @admin.display(description="produit", ordering="product__name")
    def product_link(self, obj):
        return format_html('<a href="{}">{}</a>', reverse("admin:catalog_product_change", args=[obj.product_id]), obj.product)

    @admin.display(description="variation", ordering="quantity")
    def variation(self, obj):
        return format_html(
            '<span class="lc-qty lc-qty--{}">{}</span>', "in" if obj.quantity > 0 else "out", f"{obj.quantity:+d}"
        )

    def has_add_permission(self, request):
        # Les mouvements sont créés uniquement via le service adjust_stock.
        return False

    def has_change_permission(self, request, obj=None):
        return False
