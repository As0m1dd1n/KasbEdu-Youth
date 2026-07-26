from __future__ import annotations

from typing import TYPE_CHECKING

from rest_framework.permissions import BasePermission

if TYPE_CHECKING:
    from rest_framework.request import Request
    from rest_framework.views import APIView


class PasswordNotExpired(BasePermission):
    """Blocks every endpoint until a forced password change is completed.

    Views that must remain reachable during a forced change (Me, ChangePassword)
    override permission_classes to skip this check.
    """

    def has_permission(self, request: Request, view: APIView) -> bool:
        return not getattr(request.user, "must_change_password", False)


class HasRole(BasePermission):
    """Factory-style permission: HasRole("TEXNIKUM_OPERATOR", "TEXNIKUM_ADMIN")."""

    def __init__(self, *roles: str) -> None:
        self.roles = roles

    def __call__(self) -> HasRole:
        return self

    def has_permission(self, request: Request, view: APIView) -> bool:
        user = request.user
        return bool(user.is_authenticated) and getattr(user, "role", None) in self.roles
