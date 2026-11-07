from rest_framework import generics, permissions
from rest_framework.throttling import ScopedRateThrottle

from apps.orders.notifications import notify_quote_received

from .serializers import QuoteRequestSerializer


class QuoteRequestCreateView(generics.CreateAPIView):
    """POST /api/quotes/ — accessible sans compte, limité contre le spam.

    Pas d'authentification par session : la demande est toujours anonyme (voir
    apps.orders.views.PublicEndpoint), donc pas de CSRF ni de 403 pour un admin connecté.
    """

    serializer_class = QuoteRequestSerializer
    authentication_classes = []
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "quotes"

    def perform_create(self, serializer):
        notify_quote_received(serializer.save())
