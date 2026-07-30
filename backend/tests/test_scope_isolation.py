import pytest
from django.core.files.base import ContentFile

from apps.applications import services
from apps.applications.models import Achievement, AchievementDocument
from apps.registry.models import GiftedRecord
from tests.conftest import auth


def _approved_application(student_user, operator_user, directories):
    application = services.get_or_create_draft(student_user.student_profile, 2026)
    achievement = Achievement.objects.create(
        application=application,
        direction=directories["direction"],
        field=directories["field"],
        level=directories["level"],
        result=directories["result"],
        is_primary=True,
    )
    AchievementDocument.objects.create(
        achievement=achievement,
        file=ContentFile(b"%PDF-1.4", name="p.pdf"),
        original_name="p.pdf",
        size_bytes=8,
        sha256="x",
    )
    services.submit(application, student_user)
    services.take(application, operator_user)
    application, record = services.approve(application, operator_user)
    return application, record


@pytest.mark.django_db
def test_operator_cannot_see_other_texnikum_queue(api_client, student_user, operator_user, other_texnikum_operator, directories):
    _approved_application(student_user, operator_user, directories)

    client = auth(api_client, other_texnikum_operator)
    response = client.get("/api/v1/review/applications/")
    assert response.status_code == 200
    assert response.data["count"] == 0


@pytest.mark.django_db
def test_operator_cannot_fetch_other_texnikum_application_by_id(
    api_client, student_user, operator_user, other_texnikum_operator, directories
):
    application, _record = _approved_application(student_user, operator_user, directories)

    client = auth(api_client, other_texnikum_operator)
    response = client.get(f"/api/v1/review/applications/{application.pk}/")
    assert response.status_code == 404  # not 403 — must not confirm existence


@pytest.mark.django_db
def test_operator_cannot_see_other_texnikum_registry_records(
    api_client, student_user, operator_user, other_texnikum_operator, directories
):
    _approved_application(student_user, operator_user, directories)

    client = auth(api_client, other_texnikum_operator)
    response = client.get("/api/v1/registry/records/")
    assert response.status_code == 200
    assert response.data["count"] == 0


@pytest.mark.django_db
def test_operator_cannot_patch_other_texnikum_registry_record(
    api_client, student_user, operator_user, other_texnikum_operator, directories
):
    _application, record = _approved_application(student_user, operator_user, directories)
    achievement_id = record.achievements.first().id

    client = auth(api_client, other_texnikum_operator)
    response = client.patch(
        f"/api/v1/registry/records/{record.pk}/achievements/{achievement_id}/",
        {"version": record.version, "note": "hack"},
        format="json",
    )
    assert response.status_code == 404
    record.refresh_from_db()
    assert record.achievements.first().note != "hack"


@pytest.mark.django_db
def test_own_texnikum_operator_can_see_and_save(api_client, student_user, operator_user, directories):
    _application, record = _approved_application(student_user, operator_user, directories)
    achievement_id = record.achievements.first().id

    client = auth(api_client, operator_user)
    response = client.get("/api/v1/registry/records/")
    assert response.data["count"] == 1

    response = client.patch(
        f"/api/v1/registry/records/{record.pk}/achievements/{achievement_id}/",
        {"version": record.version, "note": "ok"},
        format="json",
    )
    assert response.status_code == 200
    assert GiftedRecord.objects.get(pk=record.pk).achievements.first().note == "ok"
