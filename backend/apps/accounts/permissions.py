from rest_framework.permissions import BasePermission

from apps.accounts.models import User


class PasswordNotExpired(BasePermission):
    """Global default. Blocks every view until must_change_password is False,
    unless the view opts out (see MeView / ChangePasswordView)."""

    message = "Parolni almashtirish talab qilinadi."

    def has_permission(self, request, view) -> bool:
        user = request.user
        if not user or not user.is_authenticated:
            return True  # let IsAuthenticated report the real reason
        return not user.must_change_password


def HasRole(*roles: str):
    """RBAC factory: permission_classes = [HasRole(User.Role.TEXNIKUM_ADMIN)]"""

    class _HasRole(BasePermission):
        message = "Ushbu amal uchun ruxsatingiz yo'q."

        def has_permission(self, request, view) -> bool:
            user = request.user
            return bool(user and user.is_authenticated and user.role in roles)

    return _HasRole


STAFF_ROLES = (
    User.Role.TEXNIKUM_OPERATOR,
    User.Role.TEXNIKUM_ADMIN,
    User.Role.REGION_VIEWER,
    User.Role.AGENCY_ADMIN,
    User.Role.SUPERADMIN,
)

TEXNIKUM_STAFF_ROLES = (User.Role.TEXNIKUM_OPERATOR, User.Role.TEXNIKUM_ADMIN)
NATIONAL_ROLES = (User.Role.AGENCY_ADMIN, User.Role.SUPERADMIN)

# Who may edit/annotate a submitted achievement's proof documents during
# review (add/remove PDFs, leave a per-achievement note) — texnikum-level
# reviewers plus Superadmin, per an explicit product decision that Superadmin
# gets this even though it can't itself take/approve/reject/return (that
# stays texnikum-level, unchanged).
DOCUMENT_EDIT_ROLES = (*TEXNIKUM_STAFF_ROLES, User.Role.SUPERADMIN)
