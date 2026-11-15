"""Tableau de bord de l'accueil de l'administration : ce qu'il reste à faire aujourd'hui."""

from datetime import datetime, time

from django import template
from django.db.models import F, Sum
from django.urls import reverse
from django.utils import timezone

from apps.catalog.models import Product
from apps.quotes.models import QuoteRequest

from ..models import Order

register = template.Library()


@register.inclusion_tag("admin/shop_dashboard.html", takes_context=True)
def shop_dashboard(context):
    user = context["request"].user
    can_orders = user.has_perm("orders.view_order")
    can_products = user.has_perm("catalog.view_product")
    can_quotes = user.has_perm("quotes.view_quoterequest")
    orders_url = reverse("admin:orders_order_changelist")
    products_url = reverse("admin:catalog_product_changelist")
    cards = []

    if can_orders:
        S = Order.Status
        cards += [
            {"label": "Commandes à confirmer", "hint": "Appelez le client pour valider",
             "value": Order.objects.filter(status=S.PENDING).count(),
             "url": f"{orders_url}?status__exact={S.PENDING}", "tone": "warn"},
            {"label": "À préparer et expédier", "hint": "Confirmées ou en préparation",
             "value": Order.objects.filter(status__in=[S.CONFIRMED, S.PREPARING]).count(),
             "url": f"{orders_url}?status__in={S.CONFIRMED},{S.PREPARING}", "tone": "info"},
            {"label": "Paiements à encaisser", "hint": "Expédiées ou livrées, non payées",
             "value": Order.objects.filter(status__in=[S.SHIPPED, S.DELIVERED], payment_status=Order.PaymentStatus.UNPAID).count(),
             "url": f"{orders_url}?status__in={S.SHIPPED},{S.DELIVERED}&payment_status__exact=unpaid", "tone": "info"},
        ]
    if can_quotes:
        cards.append({
            "label": "Nouvelles demandes de devis", "hint": "À recontacter",
            "value": QuoteRequest.objects.filter(status=QuoteRequest.Status.NEW).count(),
            "url": f"{reverse('admin:quotes_quoterequest_changelist')}?status__exact=new", "tone": "warn",
        })
    if can_products:
        cards += [
            {"label": "Produits en rupture", "hint": "Stock à 0",
             "value": Product.objects.filter(stock=0).count(),
             "url": f"{products_url}?stock_level=out", "tone": "danger"},
            {"label": "Stock faible", "hint": "Au niveau du seuil d'alerte ou en dessous",
             "value": Product.objects.filter(stock__gt=0, stock__lte=F("low_stock_threshold")).count(),
             "url": f"{products_url}?stock_level=low", "tone": "warn"},
        ]

    revenue = None
    recent_orders = []
    if can_orders:
        month_start = timezone.make_aware(datetime.combine(timezone.localdate().replace(day=1), time.min))
        revenue = Order.objects.filter(
            payment_status=Order.PaymentStatus.PAID, paid_at__gte=month_start
        ).aggregate(total=Sum("total"))["total"] or 0
        recent_orders = Order.objects.order_by("-created_at")[:5]

    to_restock = []
    if can_products:
        to_restock = Product.objects.filter(stock__lte=F("low_stock_threshold")).order_by("stock", "name")[:8]

    for card in cards:
        card["tone"] = card["tone"] if card["value"] else "calm"

    return {
        "cards": cards,
        "revenue": revenue,
        "recent_orders": recent_orders,
        "to_restock": to_restock,
        "can_orders": can_orders,
        "can_products": can_products,
        "can_add_product": user.has_perm("catalog.add_product"),
        "can_change_product": user.has_perm("catalog.change_product"),
        "site_url": context.get("site_url"),
    }
