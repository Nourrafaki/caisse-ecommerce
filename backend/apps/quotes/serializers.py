from rest_framework import serializers

from apps.catalog.models import Product

from .models import QuoteRequest


class QuoteRequestSerializer(serializers.ModelSerializer):
    product = serializers.SlugRelatedField(
        slug_field="slug",
        queryset=Product.objects.published(),
        required=False,
        allow_null=True,
    )
    # Champ piège anti-spam : invisible pour les humains, doit rester vide.
    website = serializers.CharField(required=False, allow_blank=True, write_only=True)

    class Meta:
        model = QuoteRequest
        fields = [
            "id", "full_name", "company_name", "email", "phone", "city",
            "business_type", "product", "quantity", "message", "website", "created_at",
        ]
        read_only_fields = ["id", "created_at"]

    def validate_website(self, value):
        if value:
            raise serializers.ValidationError("Requête refusée.")
        return value

    def create(self, validated_data):
        validated_data.pop("website", None)
        return super().create(validated_data)
