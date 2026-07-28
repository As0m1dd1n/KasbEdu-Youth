"""Shared scope-filtering for every list/detail endpoint that exposes texnikum- or
region-scoped data (rule 14: a texnikum operator must never read another texnikum's
data by guessing an id — this is enforced once here, not per view ad hoc).
"""

from apps.accounts.models import User


class ScopeFilterMixin:
    """Set `texnikum_field` to the lookup path from the model to its Texnikum FK
    (e.g. "texnikum", "student__texnikum"). Region scope is derived through
    `<texnikum_field>__district__region_id`.
    """

    texnikum_field: str = "texnikum_id"

    def get_scoped_queryset(self, queryset):
        user = self.request.user
        role = user.role
        if role in (User.Role.TEXNIKUM_OPERATOR, User.Role.TEXNIKUM_ADMIN):
            return queryset.filter(**{self.texnikum_field: user.texnikum_id})
        if role == User.Role.REGION_VIEWER:
            path = self.texnikum_field.removesuffix("_id")
            return queryset.filter(**{f"{path}__district__region_id": user.region_id})
        if role in (User.Role.AGENCY_ADMIN, User.Role.SUPERADMIN):
            return queryset
        return queryset.none()

    def get_queryset(self):
        return self.get_scoped_queryset(super().get_queryset())
