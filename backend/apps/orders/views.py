from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.inventory.services import InsufficientStock

from .notifications import notify_order_placed
from .serializers import CheckoutSerializer, OrderConfirmationSerializer, OrderPreviewSerializer, preview
from .services import ProductUnavailable, place_order


class PublicEndpoint(APIView):
    """Endpoint public du site : visiteur anonyme, sans session ni cookie.

    authentication_classes vide : la requête n'utilise aucune autorisation implicite
    (cookie de session admin), donc aucune protection CSRF n'est nécessaire et un
    administrateur connecté peut tester le site sans erreur 403.
    """

    authentication_classes = []
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]


class OrderPreviewView(PublicEndpoint):
    """POST /api/orders/preview/ — prix, livraison, total et disponibilité calculés par le serveur."""

    throttle_scope = "order_preview"

    def post(self, request):
        serializer = OrderPreviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return Response(preview(serializer.validated_data["items"]))


class OrderCreateView(PublicEndpoint):
    """POST /api/orders/ — commande avec paiement à la livraison.

    201 : commande créée · 200 : même clé anti-doublon déjà reçue (commande existante)
    400 : saisie invalide · 409 : stock insuffisant ou produit retiré (rien n'est enregistré).
    """

    throttle_scope = "orders"

    def post(self, request):
        serializer = CheckoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            order, created = place_order(**serializer.to_order_kwargs())
        except InsufficientStock as exc:
            return Response(
                {"code": "insufficient_stock", "product": exc.product.slug, "available": exc.product.stock, "detail": str(exc)},
                status=status.HTTP_409_CONFLICT,
            )
        except ProductUnavailable as exc:
            return Response(
                {"code": "unavailable", "product": getattr(exc.product, "slug", None), "detail": str(exc)},
                status=status.HTTP_409_CONFLICT,
            )
        if created:
            notify_order_placed(order)
        return Response(
            OrderConfirmationSerializer(order).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )
