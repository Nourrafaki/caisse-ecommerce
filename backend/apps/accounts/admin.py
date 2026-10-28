from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from .models import Address, User


class AddressInline(admin.TabularInline):
    model = Address
    extra = 0


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ("email", "username", "company_name", "phone", "is_staff")
    search_fields = ("email", "username", "company_name", "ice")
    fieldsets = BaseUserAdmin.fieldsets + (
        ("Informations professionnelles", {"fields": ("phone", "company_name", "ice")}),
    )
    add_fieldsets = BaseUserAdmin.add_fieldsets + ((None, {"fields": ("email",)}),)
    inlines = [AddressInline]
