from typing import ClassVar

from django.contrib.auth.base_user import AbstractBaseUser, BaseUserManager
from django.db import models


class UserManager(BaseUserManager["User"]):
    use_in_migrations = True

    def _create_user(self, login: str, password: str | None, **extra_fields):
        if not login:
            raise ValueError("Login is required")
        if not extra_fields.get("role"):
            raise ValueError("Role is required")
        user = self.model(login=login, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_user(self, login: str, password: str | None = None, **extra_fields):
        return self._create_user(login, password, **extra_fields)

    def create_superuser(self, login: str, password: str | None = None, **extra_fields):
        extra_fields.setdefault("role", User.Role.SUPERADMIN)
        return self._create_user(login, password, **extra_fields)


class User(AbstractBaseUser):
    class Role(models.TextChoices):
        STUDENT = "STUDENT", "Student"
        TEXNIKUM_OPERATOR = "TEXNIKUM_OPERATOR", "Texnikum operator"
        TEXNIKUM_ADMIN = "TEXNIKUM_ADMIN", "Texnikum admin"
        REGION_VIEWER = "REGION_VIEWER", "Region viewer"
        AGENCY_ADMIN = "AGENCY_ADMIN", "Agency admin"
        SUPERADMIN = "SUPERADMIN", "Superadmin"

    STAFF_ROLES = (
        Role.TEXNIKUM_OPERATOR,
        Role.TEXNIKUM_ADMIN,
        Role.REGION_VIEWER,
        Role.AGENCY_ADMIN,
        Role.SUPERADMIN,
    )

    login = models.CharField(max_length=64, unique=True)
    role = models.CharField(max_length=32, choices=Role.choices)
    texnikum = models.ForeignKey(
        "geo.Texnikum",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="users",
    )
    region = models.ForeignKey(
        "geo.Region",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="users",
    )
    is_active = models.BooleanField(default=True)
    must_change_password = models.BooleanField(default=True)
    last_login_ip = models.GenericIPAddressField(null=True, blank=True)
    external_auth_provider = models.CharField(max_length=32, null=True, blank=True)
    external_auth_id = models.CharField(max_length=128, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    objects = UserManager()

    USERNAME_FIELD = "login"
    REQUIRED_FIELDS: ClassVar[list[str]] = []

    class Meta:
        ordering = ["login"]

    def __str__(self) -> str:
        return self.login

    @property
    def is_staff(self) -> bool:
        return self.role == self.Role.SUPERADMIN

    @property
    def is_superuser(self) -> bool:
        return self.role == self.Role.SUPERADMIN

    def has_perm(self, perm: str, obj: object | None = None) -> bool:
        return self.is_superuser

    def has_module_perms(self, app_label: str) -> bool:
        return self.is_superuser
