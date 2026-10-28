from django.contrib import admin

from .models import QuoteRequest


@admin.register(QuoteRequest)
class QuoteRequestAdmin(admin.ModelAdmin):
    list_display = ("created_at", "full_name", "company_name", "city", "business_type", "product", "status")
    list_filter = ("status", "business_type", "city")
    list_editable = ("status",)
    search_fields = ("full_name", "company_name", "email", "phone", "message")
    readonly_fields = ("created_at",)
    autocomplete_fields = ["product"]
