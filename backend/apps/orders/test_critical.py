"""Tests e-commerce critiques : prix en MAD, stock, transactions, concurrence.

Les tests de concurrence utilisent TransactionTestCase : chaque thread ouvre sa
propre connexion PostgreSQL et les verrous SELECT ... FOR UPDATE sont réels.
"""

import threading
from decimal import Decimal
from unittest import mock

from django.db import IntegrityError, connection, transaction
from django.test import TestCase, TransactionTestCase

from apps.cart.models import Cart, CartItem
from apps.catalog.models import Category, Product
from apps.inventory.models import StockMovement
from apps.inventory.services import InsufficientStock, adjust_stock

from . import services
from .models import Order, OrderItem
from .services import EmptyCart, ProductUnavailable, create_order_from_cart

CUSTOMER = {
    "email": "client@example.ma",
    "full_name": "Client Test",
    "phone": "+212 600000000",
    "shipping_line1": "1 rue Exemple",
    "shipping_city": "Casablanca",
}


def make_product(category, sku, price, stock, **extra):
    return Product.objects.create(category=category, name=f"Produit {sku}", sku=sku, price=Decimal(price), stock=stock, **extra)


class PricingTests(TestCase):
    def setUp(self):
        self.category = Category.objects.create(name="POS")
        self.cart = Cart.objects.create(session_key="pricing")

    def order_for(self, *lines):
        for product, quantity in lines:
            CartItem.objects.create(cart=self.cart, product=product, quantity=quantity)
        return create_order_from_cart(self.cart, **CUSTOMER)

    def test_decimal_amounts_have_no_float_rounding_error(self):
        product = make_product(self.category, "D1", "33.33", 10)
        order = self.order_for((product, 3))
        self.assertEqual(order.subtotal, Decimal("99.99"))
        self.assertEqual(order.total, Decimal("149.99"))  # + 50 MAD de livraison

    def test_free_shipping_exactly_at_threshold(self):
        product = make_product(self.category, "S1", "2000.00", 5)
        order = self.order_for((product, 1))
        self.assertEqual(order.shipping_cost, Decimal("0.00"))
        self.assertEqual(order.total, Decimal("2000.00"))

    def test_shipping_charged_just_below_threshold(self):
        product = make_product(self.category, "S2", "1999.99", 5)
        order = self.order_for((product, 1))
        self.assertEqual(order.shipping_cost, Decimal("50.00"))
        self.assertEqual(order.total, Decimal("2049.99"))

    def test_line_totals_match_order_subtotal(self):
        a = make_product(self.category, "L1", "1490.00", 5)
        b = make_product(self.category, "L2", "89.90", 50)
        order = self.order_for((a, 2), (b, 7))
        self.assertEqual(sum(i.line_total for i in order.items.all()), order.subtotal)
        self.assertEqual(order.subtotal, Decimal("3609.30"))

    def test_price_is_always_read_from_database(self):
        """Le panier ne stocke aucun prix : un prix modifié côté client ne peut pas entrer en commande."""
        self.assertNotIn("price", [f.name for f in CartItem._meta.get_fields()])
        product = make_product(self.category, "P1", "1000.00", 5)
        CartItem.objects.create(cart=self.cart, product=product, quantity=1)
        Product.objects.filter(pk=product.pk).update(price=Decimal("1200.00"))  # hausse entre panier et commande
        order = create_order_from_cart(self.cart, **CUSTOMER)
        self.assertEqual(order.items.get().unit_price, Decimal("1200.00"))

    def test_historical_price_survives_later_price_change(self):
        product = make_product(self.category, "H1", "500.00", 5)
        order = self.order_for((product, 2))
        Product.objects.filter(pk=product.pk).update(price=Decimal("750.00"), name="Nouveau nom")
        item = OrderItem.objects.get(order=order)
        self.assertEqual(item.unit_price, Decimal("500.00"))
        self.assertEqual(item.product_name, "Produit H1")
        order.refresh_from_db()
        self.assertEqual(order.subtotal, Decimal("1000.00"))


class StockAndTransactionTests(TestCase):
    def setUp(self):
        self.category = Category.objects.create(name="POS")
        self.cart = Cart.objects.create(session_key="stock")

    def test_out_of_stock_product_cannot_be_ordered(self):
        product = make_product(self.category, "O1", "100.00", 0)
        CartItem.objects.create(cart=self.cart, product=product, quantity=1)
        with self.assertRaises(InsufficientStock):
            create_order_from_cart(self.cart, **CUSTOMER)
        self.assertEqual(Order.objects.count(), 0)
        self.assertEqual(self.cart.items.count(), 1)  # le panier est conservé

    def test_unpublished_product_cannot_be_ordered(self):
        product = make_product(self.category, "U1", "100.00", 10, is_active=False)
        CartItem.objects.create(cart=self.cart, product=product, quantity=1)
        with self.assertRaises(ProductUnavailable):
            create_order_from_cart(self.cart, **CUSTOMER)
        self.assertEqual(Order.objects.count(), 0)
        product.refresh_from_db()
        self.assertEqual(product.stock, 10)

    def test_product_in_hidden_category_cannot_be_ordered(self):
        hidden = Category.objects.create(name="Masquée", is_active=False)
        product = make_product(hidden, "U2", "100.00", 10)
        CartItem.objects.create(cart=self.cart, product=product, quantity=1)
        with self.assertRaises(ProductUnavailable):
            create_order_from_cart(self.cart, **CUSTOMER)
        self.assertEqual(Order.objects.count(), 0)

    def test_empty_cart_is_rejected(self):
        with self.assertRaises(EmptyCart):
            create_order_from_cart(self.cart, **CUSTOMER)

    def test_same_cart_cannot_be_ordered_twice(self):
        product = make_product(self.category, "R1", "100.00", 10)
        CartItem.objects.create(cart=self.cart, product=product, quantity=2)
        create_order_from_cart(self.cart, **CUSTOMER)
        with self.assertRaises(EmptyCart):
            create_order_from_cart(self.cart, **CUSTOMER)
        self.assertEqual(Order.objects.count(), 1)
        product.refresh_from_db()
        self.assertEqual(product.stock, 8)

    def test_stock_movement_is_logged_with_order_number(self):
        product = make_product(self.category, "M1", "100.00", 10)
        CartItem.objects.create(cart=self.cart, product=product, quantity=3)
        order = create_order_from_cart(self.cart, **CUSTOMER)
        movement = StockMovement.objects.get(product=product, reason=StockMovement.Reason.SALE)
        self.assertEqual((movement.quantity, movement.stock_after, movement.reference), (-3, 7, order.number))

    def test_adjust_stock_refuses_negative_result(self):
        product = make_product(self.category, "N1", "100.00", 2)
        with self.assertRaises(InsufficientStock):
            adjust_stock(product.pk, -3, StockMovement.Reason.SALE)
        product.refresh_from_db()
        self.assertEqual(product.stock, 2)
        self.assertFalse(StockMovement.objects.filter(product=product).exists())


class DatabaseConstraintTests(TestCase):
    """Les garde-fous existent aussi dans PostgreSQL, pas seulement en Python."""

    def setUp(self):
        self.category = Category.objects.create(name="POS")
        self.product = make_product(self.category, "C1", "100.00", 1)

    def assert_rejected(self, func):
        with self.assertRaises(IntegrityError), transaction.atomic():
            func()

    def test_stock_cannot_be_negative_in_database(self):
        self.assert_rejected(lambda: Product.objects.filter(pk=self.product.pk).update(stock=-1))

    def test_price_cannot_be_negative_in_database(self):
        self.assert_rejected(lambda: Product.objects.filter(pk=self.product.pk).update(price=Decimal("-1")))

    def test_cart_item_quantity_must_be_positive(self):
        cart = Cart.objects.create(session_key="c")
        self.assert_rejected(lambda: CartItem.objects.create(cart=cart, product=self.product, quantity=0))

    def test_product_appears_once_per_cart(self):
        cart = Cart.objects.create(session_key="c")
        CartItem.objects.create(cart=cart, product=self.product, quantity=1)
        self.assert_rejected(lambda: CartItem.objects.create(cart=cart, product=self.product, quantity=1))

    def test_cart_must_have_an_owner(self):
        self.assert_rejected(lambda: Cart.objects.create())

    def test_order_amounts_cannot_be_negative(self):
        self.assert_rejected(lambda: Order.objects.create(total=Decimal("-1"), **CUSTOMER))

    def test_order_item_quantity_must_be_positive(self):
        order = Order.objects.create(**CUSTOMER)
        self.assert_rejected(
            lambda: OrderItem.objects.create(order=order, product_name="x", product_sku="x", unit_price=1, quantity=0)
        )

    def test_order_numbers_are_unique(self):
        first = Order.objects.create(**CUSTOMER)
        self.assert_rejected(lambda: Order.objects.create(number=first.number, **CUSTOMER))


class ConcurrencyTests(TransactionTestCase):
    """Deux transactions PostgreSQL réellement simultanées."""

    def setUp(self):
        self.category = Category.objects.create(name="POS")

    def run_concurrently(self, *calls):
        """Lance les appels dans des threads ; une barrière force leur chevauchement
        juste avant la décrémentation du stock."""
        barrier = threading.Barrier(len(calls))
        real_adjust = services.adjust_stock

        def synced_adjust(*args, **kwargs):
            try:
                barrier.wait(timeout=2)
            except threading.BrokenBarrierError:
                pass  # l'autre thread est bloqué par un verrou : comportement attendu
            return real_adjust(*args, **kwargs)

        results = [None] * len(calls)

        def worker(i, call):
            try:
                results[i] = call()
            except Exception as exc:  # noqa: BLE001 - on veut observer l'exception
                results[i] = exc
            finally:
                connection.close()

        with mock.patch.object(services, "adjust_stock", synced_adjust):
            threads = [threading.Thread(target=worker, args=(i, c)) for i, c in enumerate(calls)]
            for t in threads:
                t.start()
            for t in threads:
                t.join(timeout=30)
        return results

    def test_last_unit_cannot_be_sold_twice(self):
        product = make_product(self.category, "LAST", "1000.00", 1)
        carts = [Cart.objects.create(session_key=f"k{i}") for i in range(2)]
        for cart in carts:
            CartItem.objects.create(cart=cart, product=product, quantity=1)

        results = self.run_concurrently(*[lambda c=c: create_order_from_cart(c, **CUSTOMER) for c in carts])

        orders = [r for r in results if isinstance(r, Order)]
        errors = [r for r in results if isinstance(r, InsufficientStock)]
        self.assertEqual((len(orders), len(errors)), (1, 1), results)
        product.refresh_from_db()
        self.assertEqual(product.stock, 0)
        self.assertEqual(Order.objects.count(), 1)

    def test_double_submission_of_same_cart_creates_one_order(self):
        product = make_product(self.category, "DUP", "1000.00", 10)
        cart = Cart.objects.create(session_key="dup")
        CartItem.objects.create(cart=cart, product=product, quantity=2)

        results = self.run_concurrently(
            lambda: create_order_from_cart(cart, **CUSTOMER),
            lambda: create_order_from_cart(cart, **CUSTOMER),
        )

        self.assertEqual(Order.objects.count(), 1, results)
        self.assertEqual(sum(isinstance(r, EmptyCart) for r in results), 1, results)
        product.refresh_from_db()
        self.assertEqual(product.stock, 8)
