"""Gestion du stock : seuils d'alerte, ajustements depuis l'admin, inventaire, export, tableau de bord."""

from decimal import Decimal

from django.core import mail
from django.test import TestCase, override_settings

from apps.accounts.models import User
from apps.catalog.models import Category, Product
from apps.orders.models import Order, OrderItem

from .models import StockMovement
from .services import adjust_stock, count_stock

PASSWORD = "Motdepasse-Solide-42"


class StockFixtures(TestCase):
    def setUp(self):
        self.category = Category.objects.create(name="POS")
        self.product = Product.objects.create(
            category=self.category, name="Caisse Atlas", sku="ATL-1", price=Decimal("100.00"), stock=10,
            low_stock_threshold=3,
        )
        self.admin = User.objects.create_superuser("chef", "chef@example.ma", PASSWORD)
        self.client.force_login(self.admin)

    def refresh(self):
        self.product.refresh_from_db()
        return self.product


class StockLevelTests(StockFixtures):
    def test_levels(self):
        for stock, level in [(0, "out"), (1, "low"), (3, "low"), (4, "ok")]:
            with self.subTest(stock=stock):
                self.product.stock = stock
                self.assertEqual(self.product.stock_level, level)


@override_settings(SHOP_NOTIFICATION_EMAILS=["stock@exemple.ma"])
class LowStockAlertTests(StockFixtures):
    def test_alert_sent_once_when_crossing_threshold(self):
        with self.captureOnCommitCallbacks(execute=True):
            adjust_stock(self.product.pk, -6, StockMovement.Reason.SALE)  # 10 → 4 : au-dessus du seuil
        self.assertEqual(len(mail.outbox), 0)
        with self.captureOnCommitCallbacks(execute=True):
            adjust_stock(self.product.pk, -1, StockMovement.Reason.SALE)  # 4 → 3 : seuil atteint
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn("Caisse Atlas", mail.outbox[0].subject)
        self.assertEqual(mail.outbox[0].to, ["stock@exemple.ma"])
        with self.captureOnCommitCallbacks(execute=True):
            adjust_stock(self.product.pk, -1, StockMovement.Reason.SALE)  # 3 → 2 : déjà sous le seuil
        self.assertEqual(len(mail.outbox), 1)

    def test_no_alert_on_restock(self):
        self.product.stock = 1
        self.product.save()
        with self.captureOnCommitCallbacks(execute=True):
            adjust_stock(self.product.pk, 5, StockMovement.Reason.RESTOCK)
        self.assertEqual(len(mail.outbox), 0)

    @override_settings(SHOP_NOTIFICATION_EMAILS=[])
    def test_no_address_no_email(self):
        with self.captureOnCommitCallbacks(execute=True):
            adjust_stock(self.product.pk, -10, StockMovement.Reason.SALE)
        self.assertEqual(len(mail.outbox), 0)


class CountStockTests(StockFixtures):
    def test_count_applies_difference(self):
        self.assertEqual(count_stock(self.product.pk, 7, "Inventaire", self.admin), -3)
        self.assertEqual(self.refresh().stock, 7)
        movement = StockMovement.objects.get(product=self.product)
        self.assertEqual((movement.quantity, movement.reason, movement.stock_after), (-3, "adjustment", 7))

    def test_count_without_difference_creates_nothing(self):
        self.assertEqual(count_stock(self.product.pk, 10), 0)
        self.assertFalse(StockMovement.objects.exists())


class StockAdminTests(StockFixtures):
    def url(self):
        return f"/admin/catalog/product/{self.product.pk}/stock/"

    def post(self, **data):
        return self.client.post(self.url(), {"note": "", **data}, follow=True)

    def test_page_renders(self):
        page = self.client.get(self.url())
        self.assertContains(page, "Ajuster le stock : Caisse Atlas")
        self.assertContains(page, "En stock · 10")

    def test_restock_return_and_loss_are_traced(self):
        self.post(operation="restock", quantity=5, note="BL 1234")
        self.post(operation="return", quantity=1)
        res = self.post(operation="loss", quantity=2)
        self.assertContains(res, "nouveau stock = 14")
        self.assertEqual(self.refresh().stock, 14)
        movements = list(StockMovement.objects.order_by("pk").values_list("quantity", "reason", "reference", "created_by"))
        self.assertEqual(movements, [
            (5, "restock", "BL 1234", self.admin.pk), (1, "return", "", self.admin.pk), (-2, "adjustment", "", self.admin.pk),
        ])

    def test_inventory_count(self):
        res = self.post(operation="count", quantity=6)
        self.assertContains(res, "écart de -4")
        self.assertEqual(self.refresh().stock, 6)

    def test_loss_above_stock_is_refused(self):
        res = self.post(operation="loss", quantity=11)
        self.assertContains(res, "il n&#x27;y a que 10 unité(s)")
        self.assertEqual(self.refresh().stock, 10)
        self.assertFalse(StockMovement.objects.exists())

    def test_zero_quantity_refused_except_for_count(self):
        self.assertContains(self.post(operation="restock", quantity=0), "supérieure à 0")
        self.assertContains(self.post(operation="count", quantity=0), "stock = 0")
        self.assertEqual(self.refresh().stock, 0)

    def test_negative_quantity_refused(self):
        self.post(operation="restock", quantity=-5)
        self.assertEqual(self.refresh().stock, 10)

    def test_staff_without_change_permission_gets_403(self):
        from django.contrib.auth.models import Permission

        staff = User.objects.create_user("vendeur", "v@example.ma", PASSWORD, is_staff=True)
        staff.user_permissions.add(Permission.objects.get(codename="view_product"))
        self.client.force_login(staff)
        self.assertEqual(self.client.post(self.url(), {"operation": "restock", "quantity": 5}).status_code, 403)
        self.assertEqual(self.refresh().stock, 10)

    def test_creation_logs_initial_stock(self):
        res = self.client.post("/admin/catalog/product/add/", {
            "name": "Tiroir caisse", "slug": "", "sku": "TIR-1", "category": self.category.pk, "price": "450.00",
            "stock": "8", "low_stock_threshold": "2", "is_active": "on", "specifications": "{}",
            "warranty_months": "12",
            "images-TOTAL_FORMS": "0", "images-INITIAL_FORMS": "0", "images-MIN_NUM_FORMS": "0", "images-MAX_NUM_FORMS": "1000",
        })
        self.assertEqual(res.status_code, 302, getattr(res, "context", None) and res.context["adminform"].form.errors)
        product = Product.objects.get(sku="TIR-1")
        self.assertEqual(product.stock, 8)
        movement = StockMovement.objects.get(product=product)
        self.assertEqual((movement.quantity, movement.reference, movement.stock_after), (8, "Stock initial", 8))

    def test_stock_level_filter(self):
        Product.objects.create(category=self.category, name="Lecteur", sku="LEC", price=1, stock=0)
        Product.objects.create(category=self.category, name="Imprimante", sku="IMP", price=1, stock=2)
        for level, expected, absent in [("out", "Lecteur", "Imprimante"), ("low", "Imprimante", "Lecteur"),
                                        ("ok", "Caisse Atlas", "Lecteur")]:
            with self.subTest(level=level):
                page = self.client.get(f"/admin/catalog/product/?stock_level={level}")
                self.assertContains(page, expected)
                self.assertNotContains(page, f">{absent}<")

    def test_product_page_shows_history(self):
        adjust_stock(self.product.pk, 2, StockMovement.Reason.RESTOCK, "BL 77", self.admin)
        page = self.client.get(f"/admin/catalog/product/{self.product.pk}/change/")
        self.assertContains(page, "BL 77")
        self.assertContains(page, "Ajuster le stock / faire l'inventaire")
        history = self.client.get(f"/admin/inventory/stockmovement/?product__id__exact={self.product.pk}")
        self.assertContains(history, "BL 77")

    def test_csv_export(self):
        res = self.client.post("/admin/catalog/product/", {"action": "export_inventory", "_selected_action": [self.product.pk]})
        self.assertEqual(res["Content-Type"], "text/csv; charset=utf-8")
        content = res.content.decode("utf-8-sig")
        self.assertIn("Référence;Produit;Catégorie", content)
        self.assertIn("ATL-1;Caisse Atlas;POS;100,00;10;3;En stock;1000,00;oui", content)


class DashboardTests(StockFixtures):
    def test_dashboard_counts_and_links(self):
        Product.objects.create(category=self.category, name="Lecteur vide", sku="LEC", price=1, stock=0)
        Order.objects.create(full_name="Salma B", email="s@example.ma", phone="+212612345678", shipping_line1="1 rue",
                             shipping_city="Fès", total=Decimal("120"))
        page = self.client.get("/admin/")
        html = page.content.decode()
        self.assertIn("Commandes à confirmer", html)
        self.assertIn("Produits en rupture", html)
        self.assertIn("?stock_level=out", html)
        self.assertIn("Lecteur vide", html)  # liste « À réapprovisionner »
        self.assertIn("Salma B", html)  # dernières commandes
        self.assertIn("Encaissé ce mois-ci", html)

    def test_dashboard_links_work(self):
        for url in ["/admin/orders/order/?status__exact=pending",
                    "/admin/orders/order/?status__in=confirmed,preparing",
                    "/admin/orders/order/?status__in=shipped,delivered&payment_status__exact=unpaid",
                    "/admin/quotes/quoterequest/?status__exact=new",
                    "/admin/catalog/product/?stock_level=low"]:
            with self.subTest(url=url):
                # Un filtre refusé par l'admin redirigerait (302) vers ?e=1.
                self.assertEqual(self.client.get(url).status_code, 200)

    def test_staff_without_permissions_sees_no_figures(self):
        staff = User.objects.create_user("employe", "e@example.ma", PASSWORD, is_staff=True)
        self.client.force_login(staff)
        html = self.client.get("/admin/").content.decode()
        self.assertNotIn("Commandes à confirmer", html)
        self.assertNotIn("Produits en rupture", html)


class OrderButtonsTests(StockFixtures):
    def setUp(self):
        super().setUp()
        self.order = Order.objects.create(full_name="Salma B", email="s@example.ma", phone="+212612345678",
                                          shipping_line1="1 rue", shipping_city="Fès", total=Decimal("200"))
        OrderItem.objects.create(order=self.order, product=self.product, product_name="Caisse Atlas",
                                 product_sku="ATL-1", unit_price=Decimal("100"), quantity=2)

    def page(self):
        return self.client.get(f"/admin/orders/order/{self.order.pk}/change/").content.decode()

    def test_only_allowed_buttons_are_shown(self):
        html = self.page()
        self.assertIn("Confirmer la commande", html)
        self.assertIn("Annuler la commande", html)
        self.assertNotIn("Marquer expédiée", html)
        self.assertNotIn("Paiement encaissé", html)
        self.assertIn("https://wa.me/212612345678", html)

    def test_full_cycle_with_buttons(self):
        for status in ["confirmed", "preparing", "shipped"]:
            self.client.post(f"/admin/orders/order/{self.order.pk}/statut/{status}/")
        self.order.refresh_from_db()
        self.assertEqual(self.order.status, "shipped")
        self.assertIn("Paiement encaissé", self.page())
        self.client.post(f"/admin/orders/order/{self.order.pk}/encaisser/")
        self.order.refresh_from_db()
        self.assertEqual(self.order.payment_status, "paid")
        self.assertEqual(self.order.events.count(), 4)

    def test_forbidden_transition_shows_error(self):
        res = self.client.post(f"/admin/orders/order/{self.order.pk}/statut/delivered/", follow=True)
        self.assertContains(res, "non autorisé")
        self.order.refresh_from_db()
        self.assertEqual(self.order.status, "pending")

    def test_cancel_button_restores_stock(self):
        self.client.post(f"/admin/orders/order/{self.order.pk}/statut/cancelled/")
        self.assertEqual(self.refresh().stock, 12)

    def test_get_and_unknown_status_refused(self):
        self.assertEqual(self.client.get(f"/admin/orders/order/{self.order.pk}/statut/confirmed/").status_code, 405)
        self.assertEqual(self.client.post(f"/admin/orders/order/{self.order.pk}/statut/pending/").status_code, 404)
        self.order.refresh_from_db()
        self.assertEqual(self.order.status, "pending")

    def test_view_only_staff_cannot_use_buttons(self):
        from django.contrib.auth.models import Permission

        staff = User.objects.create_user("vendeur", "v@example.ma", PASSWORD, is_staff=True)
        staff.user_permissions.add(Permission.objects.get(codename="view_order"))
        self.client.force_login(staff)
        self.assertNotIn("Confirmer la commande", self.page())
        self.assertEqual(self.client.post(f"/admin/orders/order/{self.order.pk}/statut/confirmed/").status_code, 403)
        self.order.refresh_from_db()
        self.assertEqual(self.order.status, "pending")



class ProductFormTests(StockFixtures):
    def test_empty_specifications_saves_instead_of_crashing(self):
        """Champ « caractéristiques techniques » vidé : enregistré comme {} (erreur 500 auparavant)."""
        self.product.specifications = {"Écran": "15 pouces"}
        self.product.save()
        res = self.client.post(f"/admin/catalog/product/{self.product.pk}/change/", {
            "name": "Caisse Atlas", "slug": self.product.slug, "sku": "ATL-1", "category": self.category.pk,
            "price": "120.00", "low_stock_threshold": "3", "is_active": "on", "specifications": "",
            "warranty_months": "12",
            "images-TOTAL_FORMS": "0", "images-INITIAL_FORMS": "0", "images-MIN_NUM_FORMS": "0", "images-MAX_NUM_FORMS": "1000",
        })
        self.assertEqual(res.status_code, 302)
        product = self.refresh()
        self.assertEqual((product.specifications, product.price), ({}, Decimal("120.00")))

    def test_product_with_missing_image_file_can_still_be_saved(self):
        """Photo enregistrée dont le fichier a disparu : le produit reste modifiable (erreur 500 auparavant)."""
        from apps.catalog.models import ProductImage

        image = ProductImage.objects.create(product=self.product, image="products/2026/11/disparue.png")
        res = self.client.post(f"/admin/catalog/product/{self.product.pk}/change/", {
            "name": "Caisse Atlas", "slug": self.product.slug, "sku": "ATL-1", "category": self.category.pk,
            "price": "130.00", "low_stock_threshold": "3", "is_active": "on", "specifications": "{}",
            "warranty_months": "12",
            "images-TOTAL_FORMS": "1", "images-INITIAL_FORMS": "1", "images-MIN_NUM_FORMS": "0",
            "images-MAX_NUM_FORMS": "1000", "images-0-id": str(image.pk), "images-0-product": str(self.product.pk),
            "images-0-alt_text": "", "images-0-position": "0",
        })
        self.assertEqual(res.status_code, 302)
        self.assertEqual(self.refresh().price, Decimal("130.00"))
