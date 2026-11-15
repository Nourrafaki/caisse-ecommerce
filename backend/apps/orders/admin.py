from django.contrib import admin, messages
from django.core.exceptions import PermissionDenied
from django.http import Http404
from django.shortcuts import get_object_or_404, redirect
from django.urls import path
from django.utils.html import format_html
from django.views.decorators.http import require_POST

from .models import Order, OrderEvent, OrderItem
from .services import InvalidTransition, change_order_status, mark_order_paid


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    fields = ("product_name", "product_sku", "unit_price", "quantity", "total_display")
    readonly_fields = fields
    can_delete = False

    def has_add_permission(self, request, obj=None):
        return False

    @admin.display(description="total de la ligne (MAD)")
    def total_display(self, obj):
        return obj.line_total


class OrderEventInline(admin.TabularInline):
    model = OrderEvent
    extra = 0
    fields = ("created_at", "from_label", "to_label", "message", "created_by")
    readonly_fields = fields
    can_delete = False
    verbose_name_plural = "historique"

    def has_add_permission(self, request, obj=None):
        return False

    @admin.display(description="ancien statut")
    def from_label(self, obj):
        return Order.Status(obj.from_status).label if obj.from_status else "—"

    @admin.display(description="nouveau statut")
    def to_label(self, obj):
        return Order.Status(obj.to_status).label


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
        "number", "created_at", "full_name", "phone_links", "shipping_city", "total",
        "status_badge", "payment_badge",
    )
    list_per_page = 50
    change_form_template = "admin/orders/order/change_form.html"
    list_filter = ("status", "payment_status", "payment_method", "created_at")
    search_fields = ("number", "email", "full_name", "phone", "company_name")
    date_hierarchy = "created_at"
    inlines = [OrderItemInline, OrderEventInline]
    readonly_fields = (
        "number", "status", "status_badge", "payment_badge", "payment_method", "payment_status", "paid_at", "stock_restored", "user",
        "full_name", "email", "phone", "phone_links", "company_name",
        "shipping_line1", "shipping_line2", "shipping_city", "shipping_postal_code", "note",
        "subtotal", "shipping_cost", "total", "created_at", "updated_at",
    )
    fieldsets = (
        ("Commande", {"fields": ("number", "status_badge", "created_at", "updated_at")}),
        ("Paiement", {"fields": ("payment_method", "payment_badge", "paid_at")}),
        ("Client", {"fields": ("full_name", "phone_links", "email", "company_name")}),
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

    # Boutons de la fiche commande : seules les étapes autorisées depuis le statut actuel.
    STATUS_BUTTONS = {
        Order.Status.CONFIRMED: "Confirmer la commande",
        Order.Status.PREPARING: "Passer en préparation",
        Order.Status.SHIPPED: "Marquer expédiée",
        Order.Status.DELIVERED: "Marquer livrée",
        Order.Status.CANCELLED: "Annuler la commande",
    }

    @admin.display(description="statut", ordering="status")
    def status_badge(self, obj):
        return format_html('<span class="lc-status lc-status--{}">{}</span>', obj.status, obj.get_status_display())

    @admin.display(description="paiement", ordering="payment_status")
    def payment_badge(self, obj):
        return format_html(
            '<span class="lc-status lc-status--{}">{}</span>', obj.payment_status, obj.get_payment_status_display()
        )

    @admin.display(description="téléphone")
    def phone_links(self, obj):
        digits = obj.phone.lstrip("+")
        return format_html(
            '<a href="tel:{}">{}</a> · <a href="https://wa.me/{}" target="_blank" rel="noopener">WhatsApp</a>',
            obj.phone, obj.phone, digits,
        )

    def get_urls(self):
        view = self.admin_site.admin_view
        return [
            path("<int:object_id>/statut/<str:status>/", view(require_POST(self.status_view)), name="orders_order_status"),
            path("<int:object_id>/encaisser/", view(require_POST(self.paid_view)), name="orders_order_paid"),
        ] + super().get_urls()

    def change_view(self, request, object_id, form_url="", extra_context=None):
        order = self.get_object(request, object_id)
        extra_context = extra_context or {}
        if order and self.has_change_permission(request, order):
            extra_context["next_statuses"] = [
                (status, label, status == Order.Status.CANCELLED)
                for status, label in self.STATUS_BUTTONS.items()
                if order.can_transition_to(status)
            ]
            extra_context["can_mark_paid"] = (
                order.payment_status == Order.PaymentStatus.UNPAID
                and order.status in (Order.Status.SHIPPED, Order.Status.DELIVERED)
            )
        return super().change_view(request, object_id, form_url, extra_context)

    def _run(self, request, object_id, operation, success):
        order = get_object_or_404(Order, pk=object_id)
        if not self.has_change_permission(request, order):
            raise PermissionDenied
        try:
            operation(order)
            self.message_user(request, f"{order.number} : {success}", messages.SUCCESS)
        except InvalidTransition as exc:
            self.message_user(request, str(exc), messages.ERROR)
        return redirect("admin:orders_order_change", order.pk)

    def status_view(self, request, object_id, status):
        if status not in self.STATUS_BUTTONS:
            raise Http404
        return self._run(
            request, object_id, lambda order: change_order_status(order.pk, status, request.user),
            f"statut passé à « {Order.Status(status).label} ».",
        )

    def paid_view(self, request, object_id):
        return self._run(request, object_id, lambda order: mark_order_paid(order.pk, request.user), "paiement enregistré.")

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
