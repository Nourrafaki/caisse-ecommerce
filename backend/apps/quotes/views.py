from rest_framework import generics, permissions
from rest_framework.throttling import ScopedRateThrottle

from .serializers import QuoteRequestSerializer


class QuoteRequestCreateView(generics.CreateAPIView):
    """POST /api/quotes/ — accessible sans compte, limité contre le spam."""

    serializer_class = QuoteRequestSerializer
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "quotes"
