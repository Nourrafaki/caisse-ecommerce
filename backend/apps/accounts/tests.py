"""Administration Django, permissions, comptes et réglages de sécurité."""

from decimal import Decimal

from django.contrib.auth.models import Permission
from django.test import TestCase, override_settings

from apps.catalog.models import Category, Product
from apps.inventory.models import StockMovement
from apps.quotes.models import QuoteRequest

from .models import User

PASSWORD = "Motdepasse-Solide-42"


class AdminAccessTests(TestCase):
    def setUp(self):
        self.superuser = User.objects.create_superuser("chef", "chef@example.ma", PASSWORD)
        self.customer = User.objects.create_user("client", "client@example.ma", PASSWORD)
        self.staff = User.objects.create_user("employe", "employe@example.ma", PASSWORD, is_staff=True)
        category = Category.objects.create(name="POS")
        self.product = Product.objects.create(category=category, name="Caisse", sku="C1", price=Decimal("10"), stock=4)

    def test_anonymous_is_redirected_to_login(self):
        res = self.client.get("/admin/catalog/product/")
        self.assertEqual(res.status_code, 302)
        self.assertIn("/admin/login/", res["Location"])

    def test_customer_cannot_enter_admin(self):
        self.client.force_login(self.customer)
        res = self.client.get("/admin/")
        self.assertEqual(res.status_code, 302)
        self.assertIn("/admin/login/", res["Location"])

    def test_staff_without_permission_gets_403(self):
        self.client.force_login(self.staff)
        self.assertEqual(self.client.get("/admin/catalog/product/").status_code, 403)
        self.assertEqual(self.client.get("/admin/quotes/quoterequest/").status_code, 403)

    def test_staff_with_view_permission_cannot_edit(self):
        self.staff.user_permissions.add(Permission.objects.get(codename="view_product"))
        self.client.force_login(self.staff)
        self.assertEqual(self.client.get("/admin/catalog/product/").status_code, 200)
        res = self.client.post(f"/admin/catalog/product/{self.product.pk}/change/", {"price": "1"})
        self.assertEqual(res.status_code, 403)
        self.product.refresh_from_db()
        self.assertEqual(self.product.price, Decimal("10"))

    def test_superuser_pages_render(self):
        self.client.force_login(self.superuser)
        for url in [
            "/admin/",
            "/admin/catalog/product/",
            f"/admin/catalog/product/{self.product.pk}/change/",
            "/admin/catalog/product/add/",
            "/admin/quotes/quoterequest/",
            "/admin/orders/order/",
            "/admin/inventory/stockmovement/",
            "/admin/accounts/user/",
        ]:
            with self.subTest(url=url):
                self.assertEqual(self.client.get(url).status_code, 200)

    def test_stock_is_read_only_after_creation(self):
        from django.contrib import admin

        model_admin = admin.site._registry[Product]
        self.assertIn("stock", model_admin.get_readonly_fields(None, self.product))
        self.assertNotIn("stock", model_admin.get_readonly_fields(None, None))

    def test_restock_action_is_traced(self):
        self.client.force_login(self.superuser)
        res = self.client.post(
            "/admin/catalog/product/",
            {"action": "restock_10", "_selected_action": [self.product.pk]},
            follow=True,
        )
        self.assertEqual(res.status_code, 200)
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock, 14)
        movement = StockMovement.objects.get(product=self.product)
        self.assertEqual((movement.quantity, movement.created_by), (10, self.superuser))

    def test_quote_with_html_is_escaped_in_admin(self):
        QuoteRequest.objects.create(
            full_name='<script>alert("x")</script>', email="a@example.ma", phone="+212600000000",
            city="Fès", message="test",
        )
        self.client.force_login(self.superuser)
        html = self.client.get("/admin/quotes/quoterequest/").content.decode()
        self.assertNotIn('<script>alert("x")</script>', html)
        self.assertIn("&lt;script&gt;", html)

    def test_admin_login_page_sets_anti_clickjacking_header(self):
        self.assertEqual(self.client.get("/admin/login/")["X-Frame-Options"], "DENY")


class AccountModelTests(TestCase):
    def test_email_is_unique(self):
        from django.db import IntegrityError, transaction

        User.objects.create_user("a", "meme@example.ma", PASSWORD)
        with self.assertRaises(IntegrityError), transaction.atomic():
            User.objects.create_user("b", "meme@example.ma", PASSWORD)

    def test_passwords_are_hashed(self):
        user = User.objects.create_user("h", "h@example.ma", PASSWORD)
        self.assertNotIn(PASSWORD, user.password)
        self.assertTrue(user.password.startswith(("pbkdf2_", "argon2", "scrypt")))

    def test_weak_password_is_rejected_by_validators(self):
        from django.contrib.auth.password_validation import validate_password
        from django.core.exceptions import ValidationError

        for weak in ["admin123", "12345678", "motdepasse"]:
            with self.subTest(password=weak), self.assertRaises(ValidationError):
                validate_password(weak)


class ApiAuthenticationSettingsTests(TestCase):
    def test_http_basic_auth_is_disabled(self):
        """Basic Auth permettrait de deviner des mots de passe par l'API sans limitation."""
        from rest_framework.settings import api_settings

        names = [cls.__name__ for cls in api_settings.DEFAULT_AUTHENTICATION_CLASSES]
        self.assertNotIn("BasicAuthentication", names)

    @override_settings(DEBUG=False)
    def test_error_pages_do_not_leak_debug_information(self):
        res = self.client.get("/page-inexistante-qa/")
        self.assertEqual(res.status_code, 404)
        self.assertNotIn(b"Traceback", res.content)
        self.assertNotIn(b"DJANGO_SECRET_KEY", res.content)


class LoginLockoutTests(TestCase):
    """django-axes : 5 échecs depuis une même IP bloquent la connexion admin pendant 1 heure."""

    def setUp(self):
        from axes.utils import reset

        reset()
        User.objects.create_superuser("chef", "chef@example.ma", PASSWORD)

    def login(self, password, ip="198.51.100.20"):
        return self.client.post(
            "/admin/login/?next=/admin/", {"username": "chef", "password": password}, REMOTE_ADDR=ip
        )

    def test_lockout_after_five_failures(self):
        for _ in range(4):
            self.assertEqual(self.login("mauvais").status_code, 200)  # formulaire réaffiché
        self.assertEqual(self.login("mauvais").status_code, 429)
        # Bloqué, même avec le bon mot de passe.
        self.assertEqual(self.login(PASSWORD).status_code, 429)
        # Une autre IP n'est pas concernée.
        self.assertEqual(self.login(PASSWORD, ip="198.51.100.21").status_code, 302)

    def test_success_resets_counter(self):
        for _ in range(4):
            self.login("mauvais")
        self.assertEqual(self.login(PASSWORD).status_code, 302)
        self.client.logout()
        for _ in range(4):
            self.assertEqual(self.login("mauvais").status_code, 200)

    def test_forged_forwarded_for_does_not_escape_lockout(self):
        for i in range(5):
            self.client.post(
                "/admin/login/?next=/admin/", {"username": "chef", "password": "mauvais"},
                REMOTE_ADDR="198.51.100.30", HTTP_X_FORWARDED_FOR=f"203.0.113.{i}",
            )
        res = self.client.post(
            "/admin/login/?next=/admin/", {"username": "chef", "password": PASSWORD},
            REMOTE_ADDR="198.51.100.30", HTTP_X_FORWARDED_FOR="203.0.113.99",
        )
        self.assertEqual(res.status_code, 429)


class HealthAndUploadTests(TestCase):
    def test_health_endpoint(self):
        res = self.client.get("/api/health/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json(), {"status": "ok", "database": "ok"})

    def test_image_upload_validation(self):
        from django.core.exceptions import ValidationError
        from django.core.files.uploadedfile import SimpleUploadedFile

        from apps.catalog.models import ProductImage

        field = ProductImage._meta.get_field("image")
        with self.assertRaises(ValidationError):
            field.run_validators(SimpleUploadedFile("script.svg", b"<svg onload=alert(1)>"))
        with self.assertRaises(ValidationError):
            field.run_validators(SimpleUploadedFile("lourde.jpg", b"x" * (5 * 1024 * 1024 + 1)))
        field.run_validators(SimpleUploadedFile("photo.webp", b"x" * 1024))

    def test_admin_rejects_non_image_file(self):
        from django.core.files.uploadedfile import SimpleUploadedFile

        from apps.catalog.models import ProductImage

        category = Category.objects.create(name="Up")
        product = Product.objects.create(category=category, name="Up", sku="UP", price=Decimal("1"))
        self.client.force_login(User.objects.create_superuser("up", "up@example.ma", PASSWORD))
        fake = SimpleUploadedFile("faux.png", b"ceci n'est pas une image", content_type="image/png")
        form = {
            "category": category.pk, "name": "Up", "slug": "up", "sku": "UP", "price": "1", "warranty_months": 12,
            "specifications": "{}", "is_active": "on",
            "images-TOTAL_FORMS": 1, "images-INITIAL_FORMS": 0, "images-MIN_NUM_FORMS": 0, "images-MAX_NUM_FORMS": 1000,
            "images-0-image": fake, "images-0-position": 0,
        }
        res = self.client.post(f"/admin/catalog/product/{product.pk}/change/", form)
        self.assertEqual(res.status_code, 200)  # formulaire réaffiché avec erreur
        self.assertFalse(ProductImage.objects.filter(product=product).exists())
