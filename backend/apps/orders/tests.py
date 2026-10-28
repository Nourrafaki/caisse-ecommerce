from decimal import Decimal

from django.test import TestCase

from apps.cart.models import Cart, CartItem
from apps.catalog.models import Category, Product
from apps.inventory.models import StockMovement
from apps.inventory.services import InsufficientStock

from .models import Order
from .services import create_order_from_cart

CUSTOMER = {
    "email": "client@example.ma",
    "full_name": "Client Test",
    "phone": "+212 600000000",
    "shipping_line1": "1 rue Exemple",
    "shipping_city": "Casablanca",
}


class CreateOrderTests(TestCase):
    def setUp(self):
        category = Category.objects.create(name="POS")
        self.terminal = Product.objects.create(
            category=category, name="Terminal", sku="T1", price=Decimal("1500.00"), stock=5
        )
        self.paper = Product.objects.create(
            category=category, name="Papier", sku="P1", price=Decimal("25.50"), stock=2
        )
        self.cart = Cart.objects.create(session_key="abc")

    def test_order_snapshots_prices_and_decrements_stock(self):
        CartItem.objects.create(cart=self.cart, product=self.terminal, quantity=2)
        CartItem.objects.create(cart=self.cart, product=self.paper, quantity=1)

        order = create_order_from_cart(self.cart, **CUSTOMER)

        self.assertEqual(order.subtotal, Decimal("3025.50"))
        self.assertEqual(order.shipping_cost, Decimal("0.00"))  # au-dessus du seuil
        self.assertEqual(order.total, Decimal("3025.50"))
        self.terminal.refresh_from_db()
        self.assertEqual(self.terminal.stock, 3)
        self.assertEqual(StockMovement.objects.filter(reference=order.number).count(), 2)
        self.assertFalse(self.cart.items.exists())

        # Changer le prix catalogue ne modifie pas la commande passée.
        self.terminal.price = Decimal("1999.00")
        self.terminal.save()
        item = order.items.get(product_sku="T1")
        self.assertEqual(item.unit_price, Decimal("1500.00"))
        self.assertEqual(item.line_total, Decimal("3000.00"))

    def test_shipping_cost_below_threshold(self):
        CartItem.objects.create(cart=self.cart, product=self.paper, quantity=1)
        order = create_order_from_cart(self.cart, **CUSTOMER)
        self.assertEqual(order.shipping_cost, Decimal("50.00"))
        self.assertEqual(order.total, Decimal("75.50"))

    def test_insufficient_stock_rolls_back_everything(self):
        CartItem.objects.create(cart=self.cart, product=self.terminal, quantity=1)
        CartItem.objects.create(cart=self.cart, product=self.paper, quantity=3)  # stock = 2

        with self.assertRaises(InsufficientStock):
            create_order_from_cart(self.cart, **CUSTOMER)

        self.terminal.refresh_from_db()
        self.assertEqual(self.terminal.stock, 5)  # pas de décrément partiel
        self.assertEqual(Order.objects.count(), 0)
        self.assertEqual(StockMovement.objects.count(), 0)
        self.assertEqual(self.cart.items.count(), 2)

    def test_order_item_survives_product_deletion(self):
        CartItem.objects.create(cart=self.cart, product=self.paper, quantity=1)
        order = create_order_from_cart(self.cart, **CUSTOMER)
        self.paper.stock_movements.all().delete()
        self.paper.delete()
        item = order.items.get()
        self.assertIsNone(item.product)
        self.assertEqual(item.product_name, "Papier")
