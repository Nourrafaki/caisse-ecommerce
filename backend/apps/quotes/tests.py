from decimal import Decimal

from django.core.cache import cache
from rest_framework.test import APITestCase

from apps.catalog.models import Category, Product

from .models import QuoteRequest

VALID = {
    "full_name": "Fatima Test",
    "company_name": "Café Démo",
    "email": "fatima@example.ma",
    "phone": "+212 612345678",
    "city": "Rabat",
    "business_type": "restaurant",
    "quantity": 2,
    "message": "Je souhaite équiper deux points de vente.",
}


class QuoteAPITests(APITestCase):
    def setUp(self):
        cache.clear()  # remet à zéro la limitation de débit
        category = Category.objects.create(name="POS")
        self.product = Product.objects.create(
            category=category, name="Caisse X", sku="CX", price=Decimal("5000.00")
        )

    def test_create_quote_anonymously(self):
        response = self.client.post("/api/quotes/", {**VALID, "product": "caisse-x"}, format="json")
        self.assertEqual(response.status_code, 201, response.data)
        quote = QuoteRequest.objects.get()
        self.assertEqual(quote.product, self.product)
        self.assertEqual(quote.status, QuoteRequest.Status.NEW)

    def test_required_fields_and_validation(self):
        response = self.client.post(
            "/api/quotes/", {**VALID, "email": "pas-un-email", "phone": "abc", "message": ""},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(set(response.data), {"email", "phone", "message"})

    def test_unknown_product_rejected(self):
        response = self.client.post("/api/quotes/", {**VALID, "product": "inconnu"}, format="json")
        self.assertEqual(response.status_code, 400)

    def test_honeypot_blocks_bots(self):
        response = self.client.post("/api/quotes/", {**VALID, "website": "spam.com"}, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertEqual(QuoteRequest.objects.count(), 0)

    def test_quotes_cannot_be_listed_publicly(self):
        self.assertEqual(self.client.get("/api/quotes/").status_code, 405)

    def test_throttling(self):
        for _ in range(10):
            self.client.post("/api/quotes/", VALID, format="json")
        response = self.client.post("/api/quotes/", VALID, format="json")
        self.assertEqual(response.status_code, 429)
