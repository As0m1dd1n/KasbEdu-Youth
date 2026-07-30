from django.contrib import admin

from apps.accounts.models import User


@admin.register(User)
class UserAdmin(admin.ModelAdmin):
    """Dev-convenience only — the real admin UI is the SUPERADMIN dashboard."""

    list_display = ("login", "role", "texnikum", "region", "is_active", "must_change_password")
    list_filter = ("role", "is_active")
    search_fields = ("login",)
    exclude = ("password",)
