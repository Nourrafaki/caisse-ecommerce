import csv

from django.contrib import admin, messages
from django.core.exceptions import PermissionDenied
from django.db.models import F
from django.http import HttpResponse
from django.shortcuts import get_object_or_404, redirect
from django.template.response import TemplateResponse
from django.urls import path, reverse
from django.utils.html import format_html, format_html_join

from apps.inventory.forms import StockAdjustmentForm
from apps.inventory.models import StockMovement
from apps.inventory.services import adjust_stock

from .models import Category, Product, ProductImage

STOCK_LABELS = {"out": "Rupture", "low": "Stock faible", "ok": "En stock"}


def stock_badge(product):
    return format_html(
        '<span class="lc-badge lc-badge--{}">{} · {}</span>',
        product.stock_level, STOCK_LABELS[product.stock_level], product.stock,
    )


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "slug", "parent", "position", "is_active")
    list_editable = ("position", "is_active")
    prepopulated_fields = {"slug": ("name",)}
    search_fields = ("name",)


class ProductImageInline(admin.TabularInline):
    model = ProductImage
    extra = 1


class StockLevelFilter(admin.SimpleListFilter):
    title = "état du stock"
    parameter_name = "stock_level"

    def lookups(self, request, model_admin):
        return list(STOCK_LABELS.items())

    def queryset(self, request, queryset):
        if self.value() == "out":
            return queryset.filter(stock=0)
        if self.value() == "low":
            return queryset.filter(stock__gt=0, stock__lte=F("low_stock_threshold"))
        if self.value() == "ok":
            return queryset.filter(stock__gt=F("low_stock_threshold"))
        return queryset


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    # Le stock et le prix d'abord : sur un petit écran, les colonnes de droite se lisent en faisant défiler.
    list_display = ("thumbnail", "name", "stock_status", "price", "is_active", "is_featured", "sku", "category")
    list_display_links = ("thumbnail", "name")
    list_filter = (StockLevelFilter, "category", "is_active", "is_featured", "brand")
    list_editable = ("price", "is_active", "is_featured")
    search_fields = ("name", "sku", "brand")
    list_per_page = 50
    prepopulated_fields = {"slug": ("name",)}
    readonly_fields = ("created_at", "updated_at", "stock_history")
    inlines = [ProductImageInline]
    actions = ["restock_10", "export_inventory"]
    fieldsets = (
        ("Produit", {"fields": ("name", "slug", "sku", "brand", "category")}),
        ("Prix", {"fields": ("price", "compare_at_price")}),
        ("Stock", {"fields": ("stock", "low_stock_threshold", "stock_history")}),
        ("Publication sur le site", {"fields": ("is_active", "is_featured")}),
        ("Description", {"fields": ("short_description", "description", "specifications", "warranty_months")}),
        ("Dates", {"fields": ("created_at", "updated_at"), "classes": ("collapse",)}),
    )

    def get_queryset(self, request):
        return super().get_queryset(request).select_related("category").prefetch_related("images")

    def get_readonly_fields(self, request, obj=None):
        # Après création, le stock se modifie uniquement via des mouvements tracés.
        if obj:
            return self.readonly_fields + ("stock",)
        return self.readonly_fields

    def get_urls(self):
        return [
            path("<int:object_id>/stock/", self.admin_site.admin_view(self.stock_view), name="catalog_product_stock"),
        ] + super().get_urls()

    @admin.display(description="")
    def thumbnail(self, obj):
        images = list(obj.images.all())
        if not images:
            return format_html('<span class="lc-thumb lc-thumb--empty">{}</span>', "—")
        return format_html('<img class="lc-thumb" src="{}" alt="">', images[0].image.url)

    @admin.display(description="stock", ordering="stock")
    def stock_status(self, obj):
        return format_html(
            '{} <a class="lc-link" href="{}">Ajuster</a>',
            stock_badge(obj), reverse("admin:catalog_product_stock", args=[obj.pk]),
        )

    @admin.display(description="historique du stock")
    def stock_history(self, obj):
        if not obj.pk:
            return "Le stock saisi ci-dessus sera enregistré comme « stock initial » dans l'historique."
        movements = obj.stock_movements.select_related("created_by")[:8]
        rows = format_html_join(
            "", "<tr><td>{}</td><td>{}</td><td class=\"lc-qty lc-qty--{}\">{}</td><td>{}</td><td>{}</td></tr>",
            (
                (
                    f"{m.created_at:%d/%m/%Y %H:%M}", m.get_reason_display(),
                    "in" if m.quantity > 0 else "out", f"{m.quantity:+d}", m.stock_after, m.reference or "—",
                )
                for m in movements
            ),
        )
        table = (
            format_html(
                '<table class="lc-history"><thead><tr><th>Date</th><th>Motif</th><th>Variation</th>'
                "<th>Stock après</th><th>Référence</th></tr></thead><tbody>{}</tbody></table>"
                '<a href="{}?product__id__exact={}">Voir tout l\'historique</a>',
                rows, reverse("admin:inventory_stockmovement_changelist"), obj.pk,
            )
            if movements
            else "Aucun mouvement pour l'instant."
        )
        return format_html(
            '<p>{} <a class="button lc-button" href="{}">Ajuster le stock / faire l\'inventaire</a></p>{}',
            stock_badge(obj), reverse("admin:catalog_product_stock", args=[obj.pk]), table,
        )

    def save_model(self, request, obj, form, change):
        if change or not obj.stock:
            return super().save_model(request, obj, form, change)
        # Création : le stock de départ passe par un mouvement, pour que l'historique soit complet.
        initial, obj.stock = obj.stock, 0
        super().save_model(request, obj, form, change)
        adjust_stock(obj.pk, initial, StockMovement.Reason.RESTOCK, "Stock initial", request.user)
        obj.stock = initial

    def stock_view(self, request, object_id):
        product = get_object_or_404(Product, pk=object_id)
        if not self.has_change_permission(request, product):
            raise PermissionDenied
        form = StockAdjustmentForm(request.POST or None, product=product)
        if request.method == "POST" and form.is_valid():
            message = form.save(request.user)
            if message:
                self.message_user(request, message, messages.SUCCESS)
                if "_continue" in request.POST:
                    return redirect("admin:catalog_product_stock", product.pk)
                return redirect("admin:catalog_product_changelist")
        product.refresh_from_db()
        context = {
            **self.admin_site.each_context(request),
            "title": f"Ajuster le stock : {product.name}",
            "opts": self.model._meta,
            "original": product,
            "form": form,
            "badge": stock_badge(product),
            "movements": product.stock_movements.select_related("created_by")[:10],
        }
        return TemplateResponse(request, "admin/catalog/product/stock.html", context)

    @admin.action(description="Réapprovisionner de 10 unités")
    def restock_10(self, request, queryset):
        for product in queryset:
            adjust_stock(product.pk, 10, StockMovement.Reason.RESTOCK, "admin", request.user)
        self.message_user(request, f"{queryset.count()} produit(s) réapprovisionné(s).", messages.SUCCESS)

    @admin.action(description="Exporter l'inventaire (fichier Excel / CSV)", permissions=["view"])
    def export_inventory(self, request, queryset):
        response = HttpResponse(content_type="text/csv; charset=utf-8")
        response["Content-Disposition"] = 'attachment; filename="inventaire-leader-caisse.csv"'
        response.write("﻿")  # BOM : accents corrects à l'ouverture dans Excel
        writer = csv.writer(response, delimiter=";")
        writer.writerow(["Référence", "Produit", "Catégorie", "Prix TTC (MAD)", "Stock", "Seuil d'alerte",
                         "État", "Valeur du stock (MAD)", "Publié"])
        for p in queryset.select_related("category").order_by("category__name", "name"):
            writer.writerow([
                p.sku, p.name, p.category.name, str(p.price).replace(".", ","), p.stock, p.low_stock_threshold,
                STOCK_LABELS[p.stock_level], str(p.price * p.stock).replace(".", ","), "oui" if p.is_active else "non",
            ])
        return response
