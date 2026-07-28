import pytest
from django.core.files.base import ContentFile

from apps.applications import services
from apps.applications.models import Achievement, AchievementDocument
from tests.conftest import auth


@pytest.fixture
def gifted_record(student_user, operator_user, directories):
    application = services.get_or_create_draft(student_user.student_profile, 2026)
    achievement = Achievement.objects.create(
        application=application, direction=directories["direction"], field=directories["field"],
        level=directories["level"], result=directories["result"], is_primary=True,
    )
    AchievementDocument.objects.create(
        achievement=achievement, file=ContentFile(b"%PDF-1.4", name="p.pdf"),
        original_name="p.pdf", size_bytes=8, sha256="x",
    )
    services.submit(application, student_user)
    services.take(application, operator_user)
    _application, record = services.approve(application, operator_user)
    return record


@pytest.mark.django_db
def test_stale_version_returns_409_with_current_state(api_client, operator_user, gifted_record):
    client = auth(api_client, operator_user)

    first = client.patch(
        f"/api/v1/registry/records/{gifted_record.pk}/",
        {"version": gifted_record.version, "note": "client A"},
        format="json",
    )
    assert first.status_code == 200
    assert first.data["version"] == gifted_record.version + 1

    # Client B still has the OLD version and tries to save concurrently.
    second = client.patch(
        f"/api/v1/registry/records/{gifted_record.pk}/",
        {"version": gifted_record.version, "note": "client B"},
        format="json",
    )
    assert second.status_code == 409
    assert second.data["record"]["note"] == "client A"


@pytest.mark.django_db
def test_idempotency_key_replays_response_instead_of_reapplying(api_client, operator_user, gifted_record):
    client = auth(api_client, operator_user)
    headers = {"HTTP_IDEMPOTENCY_KEY": "retry-key-1"}

    first = client.patch(
        f"/api/v1/registry/records/{gifted_record.pk}/",
        {"version": gifted_record.version, "note": "saved once"},
        format="json",
        **headers,
    )
    assert first.status_code == 200
    assert first.data["version"] == gifted_record.version + 1

    # Simulated dropped-connection retry: same key, same (now stale) version.
    second = client.patch(
        f"/api/v1/registry/records/{gifted_record.pk}/",
        {"version": gifted_record.version, "note": "saved once"},
        format="json",
        **headers,
    )
    assert second.status_code == 200
    assert second.data["version"] == gifted_record.version + 1  # NOT incremented again


@pytest.mark.django_db
def test_locked_row_cannot_be_saved(api_client, operator_user, gifted_record):
    from apps.registry import services as registry_services

    registry_services.lock_records(
        gifted_record.__class__.objects.filter(pk=gifted_record.pk), operator_user
    )
    client = auth(api_client, operator_user)
    response = client.patch(
        f"/api/v1/registry/records/{gifted_record.pk}/",
        {"version": gifted_record.version, "note": "should fail"},
        format="json",
    )
    assert response.status_code == 400
