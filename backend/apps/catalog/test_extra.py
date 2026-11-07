"""Catalogue : performances SQL (N+1), paramètres invalides, sécurité, slugs."""

from decimal import Decimal

from django.db import connection
from django.test import TestCase
from django.test.utils import CaptureQueriesContext
from rest_framework.test import APITestCase

from .models import Category, Product, ProductImage


def make_products(category, count, prefix="P"):
    products = []
    for i in range(count):
        product = Product.objects.create(
            category=category, name=f"{prefix} {i}", sku=f"{prefix}{i}", price=Decimal("100.00") + i, stock=i % 3
        )
        ProductImage.objects.create(product=product, image=f"products/{prefix}{i}.png")
        products.append(product)
    return products


class QueryCountTests(APITestCase):
    """Le nombre de requêtes SQL ne doit pas grandir avec le nombre de produits."""

    def setUp(self):
        self.category = Category.objects.create(name="POS")

    def count_queries(self, url):
        with CaptureQueriesContext(connection) as ctx:
            self.assertEqual(self.client.get(url).status_code, 200)
        return len(ctx.captured_queries)

    def test_product_list_has_no_n_plus_one(self):
        make_products(self.category, 3, "A")
        few = self.count_queries("/api/products/")
        make_products(self.category, 9, "B")
        many = self.count_queries("/api/products/")
        self.assertEqual(few, many)
        self.assertLessEqual(many, 3)  # COUNT + produits/catégories + images

    def test_category_list_is_a_single_query(self):
        for i in range(5):
            make_products(Category.objects.create(name=f"Cat {i}"), 2, f"C{i}")
        self.assertEqual(self.count_queries("/api/categories/"), 1)

    def test_product_detail_query_count_is_constant(self):
        product = make_products(self.category, 1, "D")[0]
        for i in range(5):
            ProductImage.objects.create(product=product, image=f"products/extra{i}.png")
        self.assertLessEqual(self.count_queries(f"/api/products/{product.slug}/"), 2)


class CatalogRobustnessTests(APITestCase):
    def setUp(self):
        self.category = Category.objects.create(name="Caisses")
        make_products(self.category, 3)

    def test_invalid_numeric_filter_returns_400_not_500(self):
        for query in ["min_price=abc", "max_price=1e999x"]:
            with self.subTest(query=query):
                self.assertEqual(self.client.get(f"/api/products/?{query}").status_code, 400)

    def test_invalid_boolean_filter_is_ignored(self):
        res = self.client.get("/api/products/?in_stock=peut-etre")
        self.assertEqual((res.status_code, res.json()["count"]), (200, 3))

    def test_page_out_of_range_returns_404(self):
        self.assertEqual(self.client.get("/api/products/?page=999").status_code, 404)
        self.assertEqual(self.client.get("/api/products/?page=abc").status_code, 404)

    def test_ordering_on_unlisted_field_is_ignored(self):
        res = self.client.get("/api/products/?ordering=stock")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["count"], 3)

    def test_sql_injection_in_search_is_harmless(self):
        for term in ["' OR 1=1 --", "%' UNION SELECT password FROM accounts_user --", "\\", "%"]:
            with self.subTest(term=term):
                res = self.client.get("/api/products/", {"search": term})
                self.assertEqual(res.status_code, 200)
        self.assertEqual(self.client.get("/api/products/", {"search": "' OR 1=1 --"}).json()["count"], 0)

    def test_unknown_category_filter_returns_empty_list(self):
        res = self.client.get("/api/products/?category=inexistante")
        self.assertEqual((res.status_code, res.json()["count"]), (200, 0))

    def test_hidden_category_and_its_products_are_not_exposed(self):
        hidden = Category.objects.create(name="Masquée", is_active=False)
        product = make_products(hidden, 1, "H")[0]
        self.assertEqual(self.client.get(f"/api/categories/{hidden.slug}/").status_code, 404)
        self.assertEqual(self.client.get(f"/api/products/{product.slug}/").status_code, 404)
        self.assertNotIn(product.slug, [p["slug"] for p in self.client.get("/api/products/").json()["results"]])

    def test_list_exposes_availability_not_stock_level(self):
        item = self.client.get("/api/products/").json()["results"][0]
        self.assertIn("in_stock", item)
        self.assertNotIn("stock", item)

    def test_no_order_or_cart_data_can_be_read(self):
        for url in ["/api/cart/", "/api/users/", "/api/accounts/", "/api/orders/CMD-00000000/"]:
            with self.subTest(url=url):
                self.assertEqual(self.client.get(url).status_code, 404)
        # /api/orders/ n'accepte que la création (POST) : aucune liste de commandes.
        self.assertEqual(self.client.get("/api/orders/").status_code, 405)

    def test_write_methods_are_refused(self):
        product = Product.objects.first()
        slug = product.slug
        self.assertIn(self.client.post("/api/products/", {}).status_code, (401, 403, 405))
        self.assertIn(self.client.patch(f"/api/products/{slug}/", {"price": "1"}).status_code, (401, 403, 405))
        self.assertIn(self.client.delete(f"/api/products/{slug}/").status_code, (401, 403, 405))
        self.assertEqual(Product.objects.get(slug=slug).price, product.price)
        self.assertTrue(Product.objects.filter(slug=slug).exists())


class SlugTests(TestCase):
    def test_two_products_with_same_name_get_distinct_slugs(self):
        category = Category.objects.create(name="POS")
        first = Product.objects.create(category=category, name="Caisse Pro", sku="S1", price=Decimal("1"))
        second = Product.objects.create(category=category, name="Caisse Pro", sku="S2", price=Decimal("1"))
        self.assertNotEqual(first.slug, second.slug)
        self.assertTrue(second.slug.startswith("caisse-pro"))

    def test_categories_whose_names_slugify_identically_get_distinct_slugs(self):
        first = Category.objects.create(name="Écrans")
        second = Category.objects.create(name="ecrans")
        self.assertNotEqual(first.slug, second.slug)

    def test_explicit_slug_is_kept(self):
        category = Category.objects.create(name="POS", slug="mon-slug")
        self.assertEqual(category.slug, "mon-slug")
