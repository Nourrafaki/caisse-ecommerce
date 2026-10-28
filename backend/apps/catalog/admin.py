from django.contrib import admin, messages

from apps.inventory.models import StockMovement
from apps.inventory.services import adjust_stock

from .models import Category, Product, ProductImage


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "slug", "parent", "position", "is_active")
    list_editable = ("position", "is_active")
    prepopulated_fields = {"slug": ("name",)}
    search_fields = ("name",)


class ProductImageInline(admin.TabularInline):
    model = ProductImage
    extra = 1


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ("name", "sku", "category", "price", "stock", "is_active", "is_featured")
    list_filter = ("category", "is_active", "is_featured", "brand")
    list_editable = ("price", "is_active", "is_featured")
    search_fields = ("name", "sku", "brand")
    prepopulated_fields = {"slug": ("name",)}
    readonly_fields = ("created_at", "updated_at")
    inlines = [ProductImageInline]
    actions = ["restock_10"]

    def get_readonly_fields(self, request, obj=None):
        # Après création, le stock se modifie uniquement via des mouvements tracés.
        if obj:
            return self.readonly_fields + ("stock",)
        return self.readonly_fields

    @admin.action(description="Réapprovisionner de 10 unités")
    def restock_10(self, request, queryset):
        for product in queryset:
            adjust_stock(product.pk, 10, StockMovement.Reason.RESTOCK, "admin", request.user)
        self.message_user(request, f"{queryset.count()} produit(s) réapprovisionné(s).", messages.SUCCESS)
