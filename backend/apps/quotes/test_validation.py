"""Validation et sécurité de POST /api/quotes/ (seul endpoint public en écriture)."""

from decimal import Decimal

from django.core.cache import cache
from rest_framework.test import APIClient, APITestCase

from apps.catalog.models import Category, Product

from .models import QuoteRequest

VALID = {
    "full_name": "Client Test",
    "email": "client@example.ma",
    "phone": "+212 612345678",
    "city": "Rabat",
    "message": "Besoin d'une caisse tactile.",
}
URL = "/api/quotes/"


class QuoteValidationTests(APITestCase):
    def setUp(self):
        cache.clear()  # remet à zéro la limitation de débit entre les tests

    def post(self, **changes):
        return self.client.post(URL, {**VALID, **changes}, format="json")

    def test_invalid_email_rejected(self):
        for email in ["pas-un-email", "a@b", "client@@exemple.ma", ""]:
            with self.subTest(email=email):
                res = self.post(email=email)
                self.assertEqual(res.status_code, 400)
                self.assertIn("email", res.json())

    def test_invalid_phone_rejected(self):
        for phone in ["12", "abcdefghij", "+212-6-12-34", "0" * 25]:
            with self.subTest(phone=phone):
                self.assertEqual(self.post(phone=phone).status_code, 400)

    def test_quantity_must_be_positive_integer(self):
        for quantity in [0, -1, "abc", 1.5]:
            with self.subTest(quantity=quantity):
                res = self.post(quantity=quantity)
                self.assertEqual(res.status_code, 400)
                self.assertIn("quantity", res.json())

    def test_huge_quantity_rejected_without_server_error(self):
        res = self.post(quantity=10**12)
        self.assertEqual(res.status_code, 400)
        self.assertEqual(QuoteRequest.objects.count(), 0)

    def test_message_length_limited(self):
        self.assertEqual(self.post(message="x" * 3001).status_code, 400)
        self.assertEqual(self.post(message="x" * 3000).status_code, 201)

    def test_unknown_business_type_rejected(self):
        self.assertEqual(self.post(business_type="casino").status_code, 400)

    def test_unpublished_product_rejected(self):
        category = Category.objects.create(name="POS")
        Product.objects.create(category=category, name="Caché", sku="H", price=Decimal("10"), is_active=False)
        res = self.post(product="cache")
        self.assertEqual(res.status_code, 400)
        self.assertIn("product", res.json())

    def test_staff_only_fields_cannot_be_set_by_client(self):
        res = self.post(status="won", internal_note="injecté", id=999)
        self.assertEqual(res.status_code, 201)
        quote = QuoteRequest.objects.get()
        self.assertEqual((quote.status, quote.internal_note), ("new", ""))
        self.assertNotEqual(quote.id, 999)
        self.assertNotIn("internal_note", res.json())
        self.assertNotIn("status", res.json())

    def test_html_is_stored_as_plain_text(self):
        payload = '<script>alert("x")</script><img src=x onerror=alert(1)>'
        res = self.post(full_name="Ali", message=payload)
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res["Content-Type"], "application/json")
        self.assertEqual(QuoteRequest.objects.get().message, payload)  # échappé à l'affichage, jamais exécuté

    def test_sql_injection_payload_is_stored_harmlessly(self):
        payload = "'; DROP TABLE quotes_quoterequest; --"
        self.assertEqual(self.post(full_name=payload, city=payload).status_code, 201)
        self.assertEqual(QuoteRequest.objects.get().full_name, payload)
        self.assertEqual(QuoteRequest.objects.count(), 1)  # la table existe toujours

    def test_malformed_json_returns_400(self):
        res = self.client.post(URL, data="{pas du json", content_type="application/json")
        self.assertEqual(res.status_code, 400)

    def test_only_post_is_allowed(self):
        self.assertIn(self.client.get(URL).status_code, (401, 403, 405))
        self.assertIn(self.client.put(URL, VALID, format="json").status_code, (401, 403, 405))
        self.assertIn(self.client.delete(URL).status_code, (401, 403, 405))


class QuoteCsrfTests(APITestCase):
    def test_logged_in_session_requires_csrf_token(self):
        """Un utilisateur connecté (cookie de session) ne peut pas être piégé par un formulaire tiers."""
        from apps.accounts.models import User

        cache.clear()
        user = User.objects.create_user("u", "u@example.ma", "Motdepasse-Solide-42")
        client = APIClient(enforce_csrf_checks=True)
        client.force_login(user)
        self.assertEqual(client.post(URL, VALID, format="json").status_code, 403)
        # Un visiteur anonyme (cas du site public, sans cookie) peut envoyer sa demande.
        self.assertEqual(APIClient(enforce_csrf_checks=True).post(URL, VALID, format="json").status_code, 201)
