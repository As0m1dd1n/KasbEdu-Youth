import json

import pytest
from django.test import Client

from apps.accounts.models import User

pytestmark = pytest.mark.django_db


@pytest.fixture
def operator(db):
    return User.objects.create_user(
        login="operator1",
        password="InitialPass123",
        role=User.Role.TEXNIKUM_OPERATOR,
        must_change_password=False,
    )


def _post_json(client, path, payload, **extra):
    return client.post(path, data=json.dumps(payload), content_type="application/json", **extra)


def test_login_success_returns_access_and_sets_refresh_cookie(client, operator):
    response = _post_json(
        client, "/api/v1/auth/login/", {"login": "operator1", "password": "InitialPass123"}
    )
    assert response.status_code == 200
    assert "access" in response.json()
    assert response.json()["user"]["role"] == "TEXNIKUM_OPERATOR"
    assert response.cookies["refresh_token"]["httponly"]


def test_login_wrong_password_returns_401(client, operator):
    response = _post_json(
        client, "/api/v1/auth/login/", {"login": "operator1", "password": "wrong"}
    )
    assert response.status_code == 401


def test_login_unknown_user_returns_401(client):
    response = _post_json(client, "/api/v1/auth/login/", {"login": "ghost", "password": "whatever"})
    assert response.status_code == 401


def test_login_locks_out_after_five_failures(client, operator):
    for _ in range(5):
        _post_json(client, "/api/v1/auth/login/", {"login": "operator1", "password": "wrong"})

    response = _post_json(
        client, "/api/v1/auth/login/", {"login": "operator1", "password": "InitialPass123"}
    )
    assert response.status_code == 429


def test_refresh_rotates_and_blacklists_old_token(client, operator):
    login_response = _post_json(
        client, "/api/v1/auth/login/", {"login": "operator1", "password": "InitialPass123"}
    )
    old_refresh_value = login_response.cookies["refresh_token"].value

    refresh_response = client.post("/api/v1/auth/refresh/")
    assert refresh_response.status_code == 200
    assert refresh_response.json()["access"]

    client.cookies["refresh_token"] = old_refresh_value
    replay_response = client.post("/api/v1/auth/refresh/")
    assert replay_response.status_code == 401


def test_refresh_without_csrf_token_is_rejected(operator):
    strict_client = Client(enforce_csrf_checks=True)
    login_response = _post_json(
        strict_client, "/api/v1/auth/login/", {"login": "operator1", "password": "InitialPass123"}
    )
    assert login_response.status_code == 200

    response = strict_client.post("/api/v1/auth/refresh/")
    assert response.status_code == 403


def test_logout_blacklists_refresh_token(client, operator):
    login_response = _post_json(
        client, "/api/v1/auth/login/", {"login": "operator1", "password": "InitialPass123"}
    )
    refresh_value = login_response.cookies["refresh_token"].value

    logout_response = client.post("/api/v1/auth/logout/")
    assert logout_response.status_code == 204

    client.cookies["refresh_token"] = refresh_value
    replay_response = client.post("/api/v1/auth/refresh/")
    assert replay_response.status_code == 401


def test_me_requires_authentication(client):
    response = client.get("/api/v1/me/")
    assert response.status_code == 401


def test_me_returns_role_and_scope(client, operator):
    login_response = _post_json(
        client, "/api/v1/auth/login/", {"login": "operator1", "password": "InitialPass123"}
    )
    access = login_response.json()["access"]

    response = client.get("/api/v1/me/", HTTP_AUTHORIZATION=f"Bearer {access}")
    assert response.status_code == 200
    body = response.json()
    assert body["login"] == "operator1"
    assert body["role"] == "TEXNIKUM_OPERATOR"
    assert body["must_change_password"] is False


def test_change_password_flow(client, operator):
    login_response = _post_json(
        client, "/api/v1/auth/login/", {"login": "operator1", "password": "InitialPass123"}
    )
    access = login_response.json()["access"]
    auth_header = {"HTTP_AUTHORIZATION": f"Bearer {access}"}
    url = "/api/v1/auth/change-password/"

    wrong_old = _post_json(
        client,
        url,
        {"old_password": "WrongOld123", "new_password": "NewPass456!"},
        **auth_header,
    )
    assert wrong_old.status_code == 400

    same_as_old = _post_json(
        client,
        url,
        {"old_password": "InitialPass123", "new_password": "InitialPass123"},
        **auth_header,
    )
    assert same_as_old.status_code == 400

    success = _post_json(
        client,
        url,
        {"old_password": "InitialPass123", "new_password": "NewPass456!"},
        **auth_header,
    )
    assert success.status_code == 204

    operator.refresh_from_db()
    assert operator.must_change_password is False
    assert operator.check_password("NewPass456!")


def test_forced_password_change_does_not_block_me_or_change_password(client):
    User.objects.create_user(
        login="newbie",
        password="TempPass123",
        role=User.Role.STUDENT,
        must_change_password=True,
    )
    login_response = _post_json(
        client, "/api/v1/auth/login/", {"login": "newbie", "password": "TempPass123"}
    )
    access = login_response.json()["access"]
    auth_header = {"HTTP_AUTHORIZATION": f"Bearer {access}"}

    me_response = client.get("/api/v1/me/", **auth_header)
    assert me_response.status_code == 200
    assert me_response.json()["must_change_password"] is True
