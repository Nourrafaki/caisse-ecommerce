from django.db.models import Count, Q
from rest_framework import viewsets

from .filters import ProductFilter
from .models import Category, Product
from .serializers import CategorySerializer, ProductDetailSerializer, ProductListSerializer


class CategoryViewSet(viewsets.ReadOnlyModelViewSet):
    """GET /api/categories/ — catégories actives avec nombre de produits publiés."""

    serializer_class = CategorySerializer
    lookup_field = "slug"
    pagination_class = None

    def get_queryset(self):
        # order_by explicite : Meta.ordering est ignoré sur une requête agrégée (GROUP BY).
        return (
            Category.objects.filter(is_active=True)
            .annotate(product_count=Count("products", filter=Q(products__is_active=True)))
            .order_by("position", "name")
        )


class ProductViewSet(viewsets.ReadOnlyModelViewSet):
    """GET /api/products/ (paginé, filtrable, recherche) et /api/products/{slug}/."""

    lookup_field = "slug"
    filterset_class = ProductFilter
    search_fields = ["name", "sku", "brand", "short_description", "category__name"]
    ordering_fields = ["price", "created_at", "name"]
    ordering = ["-is_featured", "-created_at"]

    def get_queryset(self):
        return Product.objects.published().select_related("category").prefetch_related("images")

    def get_serializer_class(self):
        return ProductDetailSerializer if self.action == "retrieve" else ProductListSerializer
