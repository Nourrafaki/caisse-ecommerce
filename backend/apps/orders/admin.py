from django.contrib import admin, messages

from .models import Order, OrderEvent, OrderItem
from .services import InvalidTransition, change_order_status, mark_order_paid


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    fields = ("product_name", "product_sku", "unit_price", "quantity", "line_total")
    readonly_fields = fields
    can_delete = False

    def has_add_permission(self, request, obj=None):
        return False


class OrderEventInline(admin.TabularInline):
    model = OrderEvent
    extra = 0
    fields = ("created_at", "from_status", "to_status", "message", "created_by")
    readonly_fields = fields
    can_delete = False
    verbose_name_plural = "historique"

    def has_add_permission(self, request, obj=None):
        return False


def _status_action(new_status, description):
    def action(modeladmin, request, queryset):
        done, refused = [], []
        for order in queryset.order_by("pk"):
            try:
                change_order_status(order.pk, new_status, request.user)
                done.append(order.number)
            except InvalidTransition as exc:
                refused.append(str(exc))
        if done:
            modeladmin.message_user(request, f"{description} : {', '.join(done)}", messages.SUCCESS)
        for reason in refused:
            modeladmin.message_user(request, reason, messages.ERROR)

    action.__name__ = f"mark_{new_status}"
    action.short_description = description
    action.allowed_permissions = ("change",)
    return action


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    """Commandes : consultation, recherche, et statuts modifiables uniquement par les actions
    (transitions contrôlées, stock restauré une seule fois à l'annulation)."""

    list_display = (
        "number", "created_at", "full_name", "phone", "shipping_city", "total",
        "status", "payment_status", "payment_method",
    )
    list_filter = ("status", "payment_status", "payment_method", "created_at")
    search_fields = ("number", "email", "full_name", "phone", "company_name")
    date_hierarchy = "created_at"
    inlines = [OrderItemInline, OrderEventInline]
    readonly_fields = (
        "number", "status", "payment_method", "payment_status", "paid_at", "stock_restored", "user",
        "full_name", "email", "phone", "company_name",
        "shipping_line1", "shipping_line2", "shipping_city", "shipping_postal_code", "note",
        "subtotal", "shipping_cost", "total", "created_at", "updated_at",
    )
    fieldsets = (
        ("Commande", {"fields": ("number", "status", "created_at", "updated_at", "user")}),
        ("Paiement", {"fields": ("payment_method", "payment_status", "paid_at")}),
        ("Client", {"fields": ("full_name", "email", "phone", "company_name")}),
        ("Livraison", {"fields": ("shipping_line1", "shipping_line2", "shipping_city", "shipping_postal_code", "note")}),
        ("Montants (MAD)", {"fields": ("subtotal", "shipping_cost", "total")}),
        ("Suivi interne", {"fields": ("admin_note", "stock_restored")}),
    )
    actions = [
        _status_action(Order.Status.CONFIRMED, "Confirmer"),
        _status_action(Order.Status.PREPARING, "Passer en préparation"),
        _status_action(Order.Status.SHIPPED, "Marquer expédiée"),
        _status_action(Order.Status.DELIVERED, "Marquer livrée"),
        _status_action(Order.Status.CANCELLED, "Annuler (remet le stock en vente)"),
        "mark_paid",
    ]

    @admin.action(description="Enregistrer le paiement encaissé (livraison)", permissions=["change"])
    def mark_paid(self, request, queryset):
        for order in queryset.order_by("pk"):
            try:
                mark_order_paid(order.pk, request.user)
                self.message_user(request, f"{order.number} : paiement enregistré.", messages.SUCCESS)
            except InvalidTransition as exc:
                self.message_user(request, str(exc), messages.ERROR)

    # Les commandes naissent sur le site et se conservent (historique comptable).
    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
