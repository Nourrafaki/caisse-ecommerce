from django.contrib import admin

from .models import Order, OrderItem


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    fields = ("product_name", "product_sku", "unit_price", "quantity")
    readonly_fields = fields
    can_delete = False

    def has_add_permission(self, request, obj=None):
        return False


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ("number", "full_name", "shipping_city", "status", "payment_method", "total", "created_at")
    list_filter = ("status", "payment_method", "created_at")
    list_editable = ("status",)
    search_fields = ("number", "email", "full_name", "phone", "company_name")
    readonly_fields = ("number", "subtotal", "shipping_cost", "total", "created_at", "updated_at")
    date_hierarchy = "created_at"
    inlines = [OrderItemInline]
    fieldsets = (
        ("Commande", {"fields": ("number", "status", "payment_method", "user", "created_at", "updated_at")}),
        ("Client", {"fields": ("full_name", "email", "phone", "company_name")}),
        ("Livraison", {"fields": ("shipping_line1", "shipping_line2", "shipping_city", "shipping_postal_code", "note")}),
        ("Montants", {"fields": ("subtotal", "shipping_cost", "total")}),
    )
