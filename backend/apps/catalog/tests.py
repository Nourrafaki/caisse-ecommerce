from decimal import Decimal

from django.db import IntegrityError
from rest_framework.test import APITestCase

from .models import Category, Product


def make_product(category, name, price="100.00", stock=5, **kwargs):
    return Product.objects.create(
        category=category, name=name, sku=name.upper().replace(" ", "-"),
        price=Decimal(price), stock=stock, **kwargs,
    )


class ProductAPITests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.pos = Category.objects.create(name="Terminaux POS")
        cls.printers = Category.objects.create(name="Imprimantes")
        cls.hidden_cat = Category.objects.create(name="Archives", is_active=False)
        cls.terminal = make_product(cls.pos, "Terminal Alpha", "2500.00", stock=3, brand="Demo")
        cls.printer = make_product(cls.printers, "Imprimante Beta", "900.00", stock=0)
        make_product(cls.pos, "Brouillon", is_active=False)
        make_product(cls.hidden_cat, "Ancien produit")

    def test_list_only_published_products(self):
        response = self.client.get("/api/products/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 2)
        names = {p["name"] for p in response.data["results"]}
        self.assertEqual(names, {"Terminal Alpha", "Imprimante Beta"})

    def test_price_is_serialized_as_decimal_string(self):
        response = self.client.get(f"/api/products/{self.terminal.slug}/")
        self.assertEqual(response.data["price"], "2500.00")

    def test_detail_by_slug_includes_specifications(self):
        self.terminal.specifications = {"Écran": "8 pouces"}
        self.terminal.save()
        response = self.client.get("/api/products/terminal-alpha/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["specifications"], {"Écran": "8 pouces"})
        self.assertEqual(response.data["category"]["slug"], "terminaux-pos")

    def test_unpublished_product_detail_returns_404(self):
        self.assertEqual(self.client.get("/api/products/brouillon/").status_code, 404)

    def test_filter_by_category(self):
        response = self.client.get("/api/products/", {"category": "imprimantes"})
        self.assertEqual([p["name"] for p in response.data["results"]], ["Imprimante Beta"])

    def test_filter_by_price_range_and_stock(self):
        response = self.client.get("/api/products/", {"min_price": 1000})
        self.assertEqual(response.data["count"], 1)
        response = self.client.get("/api/products/", {"in_stock": "true"})
        self.assertEqual([p["name"] for p in response.data["results"]], ["Terminal Alpha"])

    def test_search(self):
        response = self.client.get("/api/products/", {"search": "beta"})
        self.assertEqual(response.data["count"], 1)

    def test_ordering_by_price(self):
        response = self.client.get("/api/products/", {"ordering": "price"})
        self.assertEqual([p["price"] for p in response.data["results"]], ["900.00", "2500.00"])

    def test_pagination(self):
        for i in range(15):
            make_product(self.pos, f"Produit {i}")
        response = self.client.get("/api/products/")
        self.assertEqual(len(response.data["results"]), 12)
        self.assertIsNotNone(response.data["next"])

    def test_catalog_is_read_only(self):
        response = self.client.post("/api/products/", {"name": "Hack"})
        self.assertIn(response.status_code, (401, 403, 405))

    def test_categories_list_with_counts(self):
        response = self.client.get("/api/categories/")
        self.assertEqual(response.status_code, 200)
        counts = {c["slug"]: c["product_count"] for c in response.data}
        self.assertEqual(counts, {"terminaux-pos": 1, "imprimantes": 1})

    def test_categories_ordered_by_position(self):
        Category.objects.filter(slug="terminaux-pos").update(position=5)
        Category.objects.filter(slug="imprimantes").update(position=1)
        response = self.client.get("/api/categories/")
        self.assertEqual([c["slug"] for c in response.data], ["imprimantes", "terminaux-pos"])


class ProductConstraintTests(APITestCase):
    def test_compare_at_price_must_exceed_price(self):
        category = Category.objects.create(name="Test")
        with self.assertRaises(IntegrityError):
            make_product(category, "Promo invalide", "100.00", compare_at_price=Decimal("50.00"))
