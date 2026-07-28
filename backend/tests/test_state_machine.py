import pytest
from django.core.files.base import ContentFile

from apps.applications import services
from apps.applications.models import Achievement, AchievementDocument, Application
from apps.applications.services import TransitionError
from apps.registry.models import GiftedRecord
from apps.students.models import StudentProfile


def _student_profile(student_user) -> StudentProfile:
    return student_user.student_profile


def _achievement_with_proof(application, directories) -> Achievement:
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
        file=ContentFile(b"%PDF-1.4 fake", name="proof.pdf"),
        original_name="proof.pdf",
        size_bytes=13,
        sha256="deadbeef",
    )
    return achievement


@pytest.mark.django_db
def test_submit_requires_at_least_one_achievement(student_user):
    application = services.get_or_create_draft(_student_profile(student_user), 2026)
    with pytest.raises(TransitionError):
        services.submit(application, student_user)


@pytest.mark.django_db
def test_submit_requires_proof_document(student_user, directories):
    application = services.get_or_create_draft(_student_profile(student_user), 2026)
    Achievement.objects.create(
        application=application, direction=directories["direction"], field=directories["field"],
        level=directories["level"], result=directories["result"], is_primary=True,
    )
    with pytest.raises(TransitionError, match="hujjat"):
        services.submit(application, student_user)


@pytest.mark.django_db
def test_full_happy_path_creates_gifted_record(student_user, operator_user, directories):
    application = services.get_or_create_draft(_student_profile(student_user), 2026)
    _achievement_with_proof(application, directories)

    services.submit(application, student_user)
    application.refresh_from_db()
    assert application.status == Application.Status.SUBMITTED

    services.take(application, operator_user)
    assert application.status == Application.Status.IN_REVIEW

    application, record = services.approve(application, operator_user, "yaxshi")
    assert application.status == Application.Status.APPROVED
    assert record.direction_id == directories["direction"].id
    assert GiftedRecord.objects.filter(pk=record.pk).exists()


@pytest.mark.django_db
def test_cannot_approve_before_take(student_user, operator_user, directories):
    application = services.get_or_create_draft(_student_profile(student_user), 2026)
    _achievement_with_proof(application, directories)
    services.submit(application, student_user)

    with pytest.raises(TransitionError):
        services.approve(application, operator_user)


@pytest.mark.django_db
def test_returned_application_can_be_resubmitted(student_user, operator_user, directories):
    application = services.get_or_create_draft(_student_profile(student_user), 2026)
    _achievement_with_proof(application, directories)
    services.submit(application, student_user)
    services.take(application, operator_user)

    services.return_application(application, operator_user, "to'ldiring")
    assert application.status == Application.Status.RETURNED

    services.submit(application, student_user)
    assert application.status == Application.Status.SUBMITTED


@pytest.mark.django_db
def test_reject_is_terminal(student_user, operator_user, directories):
    application = services.get_or_create_draft(_student_profile(student_user), 2026)
    _achievement_with_proof(application, directories)
    services.submit(application, student_user)
    services.take(application, operator_user)
    services.reject(application, operator_user, "mos emas")
    assert application.status == Application.Status.REJECTED

    with pytest.raises(TransitionError):
        services.take(application, operator_user)
