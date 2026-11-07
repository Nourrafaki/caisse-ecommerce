"""Checkout : API de commande (paiement à la livraison), statuts, annulation, e-mails."""

import threading
import uuid
from decimal import Decimal

from django.core import mail
from django.core.cache import cache
from django.db import connection
from django.test import TestCase, TransactionTestCase, override_settings
from rest_framework.test import APIClient, APITestCase

from apps.accounts.models import User
from apps.catalog.models import Category, Product
from apps.inventory.models import StockMovement

from .models import Order, OrderEvent
from .serializers import normalize_moroccan_phone
from .services import InvalidTransition, change_order_status, mark_order_paid

URL = "/api/orders/"
PREVIEW = "/api/orders/preview/"


def payload(**changes):
    data = {
        "first_name": "Salma",
        "last_name": "Benani",
        "email": "salma@example.ma",
        "phone": "06 12 34 56 78",
        "shipping_line1": "12 rue des Orangers",
        "shipping_city": "Casablanca",
        "payment_method": "cod",
        "idempotency_key": str(uuid.uuid4()),
        "items": [{"product": "caisse", "quantity": 1}],
    }
    data.update(changes)
    return data


class CatalogMixin:
    def make_catalog(self):
        cache.clear()
        self.category = Category.objects.create(name="POS")
        self.caisse = Product.objects.create(category=self.category, name="Caisse", slug="caisse", sku="C1", price=Decimal("1490.00"), stock=5)
        self.papier = Product.objects.create(category=self.category, name="Papier", slug="papier", sku="P1", price=Decimal("33.33"), stock=50)


class CheckoutApiTests(CatalogMixin, APITestCase):
    def setUp(self):
        self.make_catalog()

    def test_cod_order_is_created_unpaid_and_pending(self):
        res = self.client.post(URL, payload(items=[{"product": "caisse", "quantity": 2}]), format="json")
        self.assertEqual(res.status_code, 201, res.json())
        body = res.json()
        self.assertRegex(body["number"], r"^CMD-[0-9A-F]{8}$")
        self.assertEqual((body["status"], body["payment_status"], body["payment_method"]), ("pending", "unpaid", "cod"))
        self.assertEqual((body["subtotal"], body["shipping_cost"], body["total"]), ("2980.00", "0.00", "2980.00"))
        order = Order.objects.get(number=body["number"])
        self.assertEqual(order.full_name, "Salma Benani")
        self.assertEqual(order.phone, "+212612345678")
        self.assertEqual(order.payment_status, Order.PaymentStatus.UNPAID)
        self.assertIsNone(order.paid_at)
        self.caisse.refresh_from_db()
        self.assertEqual(self.caisse.stock, 3)
        self.assertTrue(OrderEvent.objects.filter(order=order, to_status="pending").exists())

    def test_prices_and_shipping_sent_by_browser_are_ignored(self):
        data = payload(items=[{"product": "papier", "quantity": 3, "price": "0.01", "unit_price": "0.01"}])
        data.update(subtotal="0.01", shipping_cost="0", total="0.01", payment_status="paid", status="delivered")
        res = self.client.post(URL, data, format="json")
        self.assertEqual(res.status_code, 201)
        order = Order.objects.get(number=res.json()["number"])
        self.assertEqual((order.subtotal, order.shipping_cost, order.total), (Decimal("99.99"), Decimal("0.00"), Decimal("99.99")))
        self.assertEqual((order.status, order.payment_status), ("pending", "unpaid"))

    def test_duplicate_lines_are_merged(self):
        res = self.client.post(URL, payload(items=[{"product": "papier", "quantity": 2}, {"product": "papier", "quantity": 3}]), format="json")
        self.assertEqual(res.status_code, 201)
        self.assertEqual([(i["product_sku"], i["quantity"]) for i in res.json()["items"]], [("P1", 5)])

    def test_same_idempotency_key_returns_existing_order(self):
        data = payload()
        first = self.client.post(URL, data, format="json")
        second = self.client.post(URL, data, format="json")
        self.assertEqual((first.status_code, second.status_code), (201, 200))
        self.assertEqual(first.json()["number"], second.json()["number"])
        self.assertEqual(Order.objects.count(), 1)
        self.caisse.refresh_from_db()
        self.assertEqual(self.caisse.stock, 4)

    def test_insufficient_stock_returns_409_and_saves_nothing(self):
        res = self.client.post(URL, payload(items=[{"product": "papier", "quantity": 1}, {"product": "caisse", "quantity": 6}]), format="json")
        self.assertEqual(res.status_code, 409)
        self.assertEqual((res.json()["code"], res.json()["product"], res.json()["available"]), ("insufficient_stock", "caisse", 5))
        self.assertEqual(Order.objects.count(), 0)
        self.papier.refresh_from_db()
        self.assertEqual(self.papier.stock, 50)  # rien de décrémenté (transaction annulée)

    def test_unpublished_or_unknown_product_rejected(self):
        Product.objects.filter(pk=self.caisse.pk).update(is_active=False)
        for slug in ["caisse", "inexistant"]:
            with self.subTest(slug=slug):
                res = self.client.post(URL, payload(items=[{"product": slug, "quantity": 1}]), format="json")
                self.assertEqual(res.status_code, 400)
                self.assertIn("items", res.json())
        self.assertEqual(Order.objects.count(), 0)

    def test_validation_errors(self):
        cases = {
            "phone": ["12345", "+33612345678", "0812345678", "06123456"],
            "email": ["pas-un-email"],
            "shipping_postal_code": ["2000", "ABCDE"],
            "payment_method": ["card", "transfer"],
            "idempotency_key": ["pas-un-uuid"],
            "first_name": [""],
            "shipping_city": [""],
        }
        for field, values in cases.items():
            for value in values:
                with self.subTest(field=field, value=value):
                    res = self.client.post(URL, payload(**{field: value}), format="json")
                    self.assertEqual(res.status_code, 400)
                    self.assertIn(field, res.json())
        for items in [[], [{"product": "caisse", "quantity": 0}], [{"product": "caisse", "quantity": 100}], [{"product": "caisse"}]]:
            with self.subTest(items=items):
                self.assertEqual(self.client.post(URL, payload(items=items), format="json").status_code, 400)
        self.assertEqual(Order.objects.count(), 0)

    def test_quantity_above_99_after_merge_rejected(self):
        res = self.client.post(URL, payload(items=[{"product": "papier", "quantity": 60}, {"product": "papier", "quantity": 40}]), format="json")
        self.assertEqual(res.status_code, 400)

    def test_order_endpoint_is_create_only(self):
        self.client.post(URL, payload(), format="json")
        self.assertEqual(self.client.get(URL).status_code, 405)
        number = Order.objects.get().number
        self.assertEqual(self.client.get(f"{URL}{number}/").status_code, 404)

    def test_admin_session_does_not_block_checkout(self):
        admin = User.objects.create_superuser("chef", "chef@example.ma", "Motdepasse-Solide-42")
        client = APIClient(enforce_csrf_checks=True)
        client.force_login(admin)
        res = client.post(URL, payload(), format="json")
        self.assertEqual(res.status_code, 201)
        self.assertIsNone(Order.objects.get().user)  # commande anonyme, jamais rattachée à la session

    @override_settings(SHOP_NOTIFICATION_EMAILS=["ventes@exemple.ma"])
    def test_confirmation_and_admin_emails(self):
        with self.captureOnCommitCallbacks(execute=True):
            res = self.client.post(URL, payload(items=[{"product": "papier", "quantity": 3}]), format="json")
        number = res.json()["number"]
        self.assertEqual(len(mail.outbox), 2)
        customer, internal = mail.outbox
        self.assertEqual(customer.to, ["salma@example.ma"])
        self.assertIn(number, customer.subject)
        self.assertIn("99,99 MAD", customer.body)  # format français
        self.assertIn("Livraison : offerte", customer.body)
        self.assertIn("à régler en espèces au livreur", customer.body)
        self.assertEqual(customer.alternatives[0][1], "text/html")
        self.assertEqual(internal.to, ["ventes@exemple.ma"])
        self.assertIn("+212612345678", internal.body)

    @override_settings(SHOP_NOTIFICATION_EMAILS=[])
    def test_no_internal_email_without_configured_address(self):
        with self.captureOnCommitCallbacks(execute=True):
            self.client.post(URL, payload(), format="json")
        self.assertEqual([m.to for m in mail.outbox], [["salma@example.ma"]])

    @override_settings(EMAIL_BACKEND="apps.orders.test_checkout.FailingBackend")
    def test_email_failure_does_not_cancel_order(self):
        with self.assertLogs("apps.orders.notifications", "ERROR"), self.captureOnCommitCallbacks(execute=True):
            res = self.client.post(URL, payload(), format="json")
        self.assertEqual(res.status_code, 201)
        self.assertEqual(Order.objects.count(), 1)

    def test_no_email_when_order_fails(self):
        with self.captureOnCommitCallbacks(execute=True):
            self.client.post(URL, payload(items=[{"product": "caisse", "quantity": 9}]), format="json")
        self.assertEqual(mail.outbox, [])


class FailingBackend:
    def __init__(self, *args, **kwargs):
        pass

    def send_messages(self, messages):
        raise ConnectionRefusedError("SMTP indisponible")


class PreviewApiTests(CatalogMixin, APITestCase):
    def setUp(self):
        self.make_catalog()

    def test_preview_computes_server_side_totals_without_writing(self):
        res = self.client.post(PREVIEW, {"items": [{"product": "papier", "quantity": 3, "price": "0.01"}]}, format="json")
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertEqual((body["subtotal"], body["shipping_cost"], body["total"]), ("99.99", "0.00", "99.99"))
        self.assertEqual(body["items"][0]["unit_price"], "33.33")
        self.assertEqual(body["problems"], [])
        self.assertEqual(Order.objects.count(), 0)

    def test_preview_reports_insufficient_stock(self):
        body = self.client.post(PREVIEW, {"items": [{"product": "caisse", "quantity": 7}]}, format="json").json()
        self.assertFalse(body["items"][0]["available"])
        self.assertEqual(body["problems"][0]["available"], 5)


class ThrottleTests(CatalogMixin, APITestCase):
    def setUp(self):
        self.make_catalog()

    def test_order_rate_limit_cannot_be_bypassed_with_forged_forwarded_for(self):
        from rest_framework.settings import api_settings
        from rest_framework.throttling import ScopedRateThrottle

        limited = {"NUM_PROXIES": 0, "DEFAULT_THROTTLE_RATES": {"orders": "2/hour", "order_preview": "100/hour", "quotes": "10/hour"}}
        try:
            with override_settings(REST_FRAMEWORK=limited):
                api_settings.reload()
                ScopedRateThrottle.THROTTLE_RATES = api_settings.DEFAULT_THROTTLE_RATES
                codes = [
                    self.client.post(URL, payload(), format="json", HTTP_X_FORWARDED_FOR=f"203.0.113.{i}").status_code
                    for i in range(3)
                ]
        finally:
            # Hors du bloc override_settings : on recharge les vraies limites.
            api_settings.reload()
            ScopedRateThrottle.THROTTLE_RATES = api_settings.DEFAULT_THROTTLE_RATES
            cache.clear()
        self.assertEqual(codes, [201, 201, 429])


class TrustedProxyTests(TestCase):
    """L'IP réelle n'est lue dans X-Forwarded-For que si la requête vient d'un proxy de confiance."""

    def resolve(self, remote, forwarded):
        from django.http import HttpResponse
        from django.test import RequestFactory

        from config.middleware import TrustedProxyMiddleware

        seen = {}

        def view(request):
            seen["ip"] = request.META["REMOTE_ADDR"]
            return HttpResponse()

        request = RequestFactory().get("/", REMOTE_ADDR=remote, HTTP_X_FORWARDED_FOR=forwarded)
        TrustedProxyMiddleware(view)(request)
        return seen["ip"]

    @override_settings(TRUSTED_PROXIES=["172.16.0.0/12"])
    def test_client_ip_from_trusted_proxy(self):
        self.assertEqual(self.resolve("172.18.0.5", "198.51.100.7"), "198.51.100.7")
        # Valeurs forgées par le client à gauche : seule l'adresse ajoutée par notre proxy compte.
        self.assertEqual(self.resolve("172.18.0.5", "1.2.3.4, 198.51.100.7"), "198.51.100.7")

    @override_settings(TRUSTED_PROXIES=["172.16.0.0/12"])
    def test_forwarded_header_ignored_from_untrusted_source(self):
        self.assertEqual(self.resolve("198.51.100.9", "1.2.3.4"), "198.51.100.9")

    @override_settings(TRUSTED_PROXIES=[])
    def test_no_proxy_configured(self):
        self.assertEqual(self.resolve("198.51.100.9", "1.2.3.4"), "198.51.100.9")

    @override_settings(TRUSTED_PROXIES=["172.16.0.0/12"])
    def test_invalid_header_keeps_proxy_address(self):
        self.assertEqual(self.resolve("172.18.0.5", "pas-une-ip"), "172.18.0.5")


class PhoneTests(TestCase):
    def test_moroccan_numbers_are_normalized(self):
        for raw in ["0612345678", "06 12 34 56 78", "06.12.34.56.78", "+212 6 12 34 56 78", "00212612345678", "(0)612345678"[3:] and "0612-345-678"]:
            with self.subTest(raw=raw):
                self.assertEqual(normalize_moroccan_phone(raw), "+212612345678")
        self.assertEqual(normalize_moroccan_phone("0522123456"), "+212522123456")
        self.assertEqual(normalize_moroccan_phone("0712345678"), "+212712345678")


class StatusWorkflowTests(CatalogMixin, TestCase):
    def setUp(self):
        self.make_catalog()
        self.admin = User.objects.create_superuser("chef", "chef@example.ma", "Motdepasse-Solide-42")
        client = APIClient()
        res = client.post(URL, payload(items=[{"product": "caisse", "quantity": 2}, {"product": "papier", "quantity": 10}]), format="json")
        self.order = Order.objects.get(number=res.json()["number"])

    def stocks(self):
        return tuple(Product.objects.filter(pk__in=[self.caisse.pk, self.papier.pk]).order_by("pk").values_list("stock", flat=True))

    def test_full_lifecycle(self):
        for status in ["confirmed", "preparing", "shipped", "delivered"]:
            change_order_status(self.order.pk, status, self.admin)
        self.order.refresh_from_db()
        self.assertEqual(self.order.status, "delivered")
        self.assertEqual(self.order.payment_status, "unpaid")  # livrée ≠ payée tant que l'encaissement n'est pas saisi
        mark_order_paid(self.order.pk, self.admin)
        self.order.refresh_from_db()
        self.assertEqual(self.order.payment_status, "paid")
        self.assertIsNotNone(self.order.paid_at)
        self.assertEqual(self.order.events.count(), 6)

    def test_forbidden_transitions(self):
        for status in ["shipped", "delivered", "preparing", "pending"]:
            with self.subTest(status=status), self.assertRaises(InvalidTransition):
                change_order_status(self.order.pk, status)
        change_order_status(self.order.pk, "confirmed")
        change_order_status(self.order.pk, "preparing")
        change_order_status(self.order.pk, "shipped")
        with self.assertRaises(InvalidTransition):
            change_order_status(self.order.pk, "cancelled")  # trop tard : déjà expédiée

    def test_cancel_restores_stock_exactly_once(self):
        self.assertEqual(self.stocks(), (3, 40))
        change_order_status(self.order.pk, "cancelled", self.admin)
        self.assertEqual(self.stocks(), (5, 50))
        with self.assertRaises(InvalidTransition):
            change_order_status(self.order.pk, "cancelled", self.admin)
        self.assertEqual(self.stocks(), (5, 50))
        movements = StockMovement.objects.filter(reason=StockMovement.Reason.CANCELLATION, reference=self.order.number)
        self.assertEqual(sorted(movements.values_list("quantity", flat=True)), [2, 10])

    def test_cancel_after_product_deletion_skips_missing_product(self):
        self.order.items.filter(product=self.papier).update(product=None)
        change_order_status(self.order.pk, "cancelled")
        self.assertEqual(self.stocks(), (5, 40))

    def test_cancelled_or_pending_order_cannot_be_paid(self):
        with self.assertRaises(InvalidTransition):
            mark_order_paid(self.order.pk)
        change_order_status(self.order.pk, "cancelled")
        with self.assertRaises(InvalidTransition):
            mark_order_paid(self.order.pk)

    def test_cannot_pay_twice(self):
        for status in ["confirmed", "preparing", "shipped"]:
            change_order_status(self.order.pk, status)
        mark_order_paid(self.order.pk)
        with self.assertRaises(InvalidTransition):
            mark_order_paid(self.order.pk)


class OrderAdminTests(CatalogMixin, TestCase):
    def setUp(self):
        self.make_catalog()
        self.admin = User.objects.create_superuser("chef", "chef@example.ma", "Motdepasse-Solide-42")
        res = APIClient().post(URL, payload(items=[{"product": "caisse", "quantity": 1}]), format="json")
        self.order = Order.objects.get(number=res.json()["number"])
        self.client.force_login(self.admin)

    def act(self, action):
        return self.client.post("/admin/orders/order/", {"action": action, "_selected_action": [self.order.pk]}, follow=True)

    def test_list_search_and_detail(self):
        self.assertContains(self.client.get(f"/admin/orders/order/?q={self.order.number}"), self.order.number)
        page = self.client.get(f"/admin/orders/order/{self.order.pk}/change/")
        self.assertContains(page, "Salma Benani")
        self.assertContains(page, "+212612345678")
        self.assertContains(page, "Caisse")

    def test_status_is_not_freely_editable(self):
        self.client.post(f"/admin/orders/order/{self.order.pk}/change/", {"status": "delivered", "admin_note": "x"})
        self.order.refresh_from_db()
        self.assertEqual(self.order.status, "pending")

    def test_actions_follow_workflow(self):
        self.assertContains(self.act("mark_shipped"), "non autorisé")
        self.order.refresh_from_db()
        self.assertEqual(self.order.status, "pending")
        self.act("mark_confirmed")
        self.act("mark_cancelled")
        self.order.refresh_from_db()
        self.caisse.refresh_from_db()
        self.assertEqual((self.order.status, self.order.stock_restored, self.caisse.stock), ("cancelled", True, 5))
        self.act("mark_cancelled")
        self.caisse.refresh_from_db()
        self.assertEqual(self.caisse.stock, 5)

    def test_orders_cannot_be_added_or_deleted(self):
        self.assertEqual(self.client.get("/admin/orders/order/add/").status_code, 403)
        self.assertEqual(self.client.get(f"/admin/orders/order/{self.order.pk}/delete/").status_code, 403)

    def test_view_only_staff_cannot_change_status(self):
        from django.contrib.auth.models import Permission

        staff = User.objects.create_user("vue", "vue@example.ma", "Motdepasse-Solide-42", is_staff=True)
        staff.user_permissions.add(Permission.objects.get(codename="view_order"))
        self.client.force_login(staff)
        self.assertEqual(self.client.get("/admin/orders/order/").status_code, 200)
        self.act("mark_confirmed")
        self.order.refresh_from_db()
        self.assertEqual(self.order.status, "pending")


class ConcurrentCheckoutTests(CatalogMixin, TransactionTestCase):
    def setUp(self):
        self.make_catalog()

    def run_parallel(self, bodies):
        results = [None] * len(bodies)
        barrier = threading.Barrier(len(bodies))

        def worker(i, body):
            try:
                barrier.wait(timeout=5)
                results[i] = APIClient().post(URL, body, format="json").status_code
            finally:
                connection.close()

        threads = [threading.Thread(target=worker, args=(i, b)) for i, b in enumerate(bodies)]
        for t in threads:
            t.start()
        for t in threads:
            t.join(timeout=30)
        return results

    def test_double_click_creates_a_single_order(self):
        body = payload(items=[{"product": "caisse", "quantity": 2}])
        codes = self.run_parallel([body, body, body])
        self.assertEqual(sorted(codes), [200, 200, 201])
        self.assertEqual(Order.objects.count(), 1)
        self.caisse.refresh_from_db()
        self.assertEqual(self.caisse.stock, 3)

    def test_last_units_are_never_oversold(self):
        bodies = [payload(items=[{"product": "caisse", "quantity": 2}]) for _ in range(4)]
        codes = self.run_parallel(bodies)
        self.assertEqual(sorted(codes), [201, 201, 409, 409])
        self.caisse.refresh_from_db()
        self.assertEqual(self.caisse.stock, 1)
