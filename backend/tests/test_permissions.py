import pytest
from django.contrib.auth.models import AnonymousUser

from apps.accounts.models import User
from apps.accounts.permissions import HasRole, PasswordNotExpired

pytestmark = pytest.mark.django_db


class DummyRequest:
    def __init__(self, user):
        self.user = user


def test_password_not_expired_blocks_when_change_pending():
    user = User.objects.create_user(
        login="p1", password="x", role=User.Role.STUDENT, must_change_password=True
    )
    assert PasswordNotExpired().has_permission(DummyRequest(user), None) is False


def test_password_not_expired_allows_when_up_to_date():
    user = User.objects.create_user(
        login="p2", password="x", role=User.Role.STUDENT, must_change_password=False
    )
    assert PasswordNotExpired().has_permission(DummyRequest(user), None) is True


def test_has_role_allows_matching_role():
    user = User.objects.create_user(login="op", password="x", role=User.Role.TEXNIKUM_OPERATOR)
    perm = HasRole(User.Role.TEXNIKUM_OPERATOR, User.Role.TEXNIKUM_ADMIN)()
    assert perm.has_permission(DummyRequest(user), None) is True


def test_has_role_blocks_other_role():
    user = User.objects.create_user(login="st", password="x", role=User.Role.STUDENT)
    perm = HasRole(User.Role.TEXNIKUM_OPERATOR)()
    assert perm.has_permission(DummyRequest(user), None) is False


def test_has_role_blocks_anonymous():
    perm = HasRole(User.Role.STUDENT)()
    assert perm.has_permission(DummyRequest(AnonymousUser()), None) is False
