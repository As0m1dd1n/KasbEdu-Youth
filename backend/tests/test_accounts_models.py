import pytest

from apps.accounts.models import User
from tests.factories import TexnikumFactory

pytestmark = pytest.mark.django_db


def test_create_user_requires_role():
    with pytest.raises(ValueError):
        User.objects.create_user(login="someone", password="x")


def test_create_user_hashes_password_and_defaults_to_forced_change():
    user = User.objects.create_user(
        login="op1", password="Secret123!", role=User.Role.TEXNIKUM_OPERATOR
    )
    assert user.check_password("Secret123!")
    assert user.password != "Secret123!"
    assert user.must_change_password is True


def test_create_superuser_defaults_role_and_derived_flags():
    user = User.objects.create_superuser(login="root", password="Secret123!")
    assert user.role == User.Role.SUPERADMIN
    assert user.is_staff is True
    assert user.is_superuser is True


def test_non_superadmin_is_not_staff_or_superuser():
    user = User.objects.create_user(login="student1", password="Secret123!", role=User.Role.STUDENT)
    assert user.is_staff is False
    assert user.is_superuser is False


def test_user_can_be_scoped_to_a_texnikum():
    texnikum = TexnikumFactory()
    user = User.objects.create_user(
        login="op2",
        password="Secret123!",
        role=User.Role.TEXNIKUM_OPERATOR,
        texnikum=texnikum,
    )
    assert user.texnikum_id == texnikum.id
