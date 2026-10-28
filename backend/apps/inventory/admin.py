from django.contrib import admin

from .models import StockMovement


@admin.register(StockMovement)
class StockMovementAdmin(admin.ModelAdmin):
    list_display = ("created_at", "product", "quantity", "reason", "stock_after", "reference")
    list_filter = ("reason",)
    search_fields = ("product__name", "product__sku", "reference")
    readonly_fields = [f.name for f in StockMovement._meta.fields]

    def has_add_permission(self, request):
        # Les mouvements sont créés uniquement via le service adjust_stock.
        return False

    def has_change_permission(self, request, obj=None):
        return False
