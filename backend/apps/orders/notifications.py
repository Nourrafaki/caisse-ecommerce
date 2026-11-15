"""Notifications internes (boutique) envoyées après validation de la transaction.

Aucun e-mail n'est envoyé au client : la boutique le rappelle par téléphone pour confirmer
la commande. Les notifications internes ne partent que si SHOP_NOTIFICATION_EMAILS est
renseigné ; sinon tout reste consultable dans l'admin. Un échec d'envoi (SMTP indisponible)
est journalisé mais n'annule jamais la commande.
"""

import logging

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.db import transaction
from django.template.loader import render_to_string

logger = logging.getLogger(__name__)


def _send(subject, template, context, to):
    if not to:
        return
    context = {**context, "shop_name": settings.SHOP_NAME, "site_url": settings.SITE_URL}
    message = EmailMultiAlternatives(
        subject=subject,
        body=render_to_string(f"emails/{template}.txt", context),
        from_email=settings.DEFAULT_FROM_EMAIL,
        to=to,
    )
    try:
        message.attach_alternative(render_to_string(f"emails/{template}.html", context), "text/html")
    except Exception:  # noqa: BLE001 - version HTML facultative
        pass
    try:
        message.send()
    except Exception:  # noqa: BLE001 - ne jamais faire échouer la commande pour un e-mail
        logger.exception("Échec d'envoi de l'e-mail « %s » à %s", subject, ", ".join(to))


def notify_order_placed(order):
    def send():
        if not settings.SHOP_NOTIFICATION_EMAILS:
            logger.info("SHOP_NOTIFICATION_EMAILS vide : commande %s consultable dans l'admin", order.number)
            return
        context = {"order": order, "items": list(order.items.all())}
        _send(
            f"Nouvelle commande {order.number} — {order.total} MAD", "order_admin", context,
            settings.SHOP_NOTIFICATION_EMAILS,
        )

    transaction.on_commit(send)


def notify_quote_received(quote):
    def send():
        if not settings.SHOP_NOTIFICATION_EMAILS:
            logger.warning("SHOP_NOTIFICATION_EMAILS vide : pas de notification pour la demande de devis %s", quote.pk)
            return
        _send(f"Nouvelle demande de devis — {quote.full_name} ({quote.city})", "quote_admin", {"quote": quote},
              settings.SHOP_NOTIFICATION_EMAILS)

    transaction.on_commit(send)


def notify_low_stock(product):
    def send():
        if not settings.SHOP_NOTIFICATION_EMAILS:
            logger.warning("SHOP_NOTIFICATION_EMAILS vide : pas d'alerte de stock pour %s", product.sku)
            return
        state = "en rupture" if product.stock == 0 else f"plus que {product.stock} en stock"
        _send(f"Alerte stock — {product.name} : {state}", "low_stock_admin", {"product": product, "state": state},
              settings.SHOP_NOTIFICATION_EMAILS)

    transaction.on_commit(send)
