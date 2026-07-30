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
        application=application,
        direction=directories["direction"],
        field=directories["field"],
        level=directories["level"],
        result=directories["result"],
        is_primary=True,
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
    assert record.achievements.count() == 1
    assert record.achievements.first().direction_id == directories["direction"].id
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


@pytest.mark.django_db
def test_student_can_start_a_new_anketa_after_approval_same_year(student_user, operator_user, directories):
    """A student isn't locked to one anketa per year — once #1 is approved,
    asking for a draft again opens a brand-new #2, not the approved one."""
    profile = _student_profile(student_user)
    application = services.get_or_create_draft(profile, 2026)
    _achievement_with_proof(application, directories)
    services.submit(application, student_user)
    services.take(application, operator_user)
    services.approve(application, operator_user, "yaxshi")

    second = services.get_or_create_draft(profile, 2026)
    assert second.pk != application.pk
    assert second.status == Application.Status.DRAFT

    _achievement_with_proof(second, directories)
    services.submit(second, student_user)
    services.take(second, operator_user)
    _second, record = services.approve(second, operator_user, "yana ham yaxshi")

    # Both anketas' achievements land on the SAME year's registry row.
    assert record.achievements.count() == 2
    assert GiftedRecord.objects.filter(student=profile, academic_year=2026).count() == 1


@pytest.mark.django_db
def test_reverse_approval_only_removes_that_applications_contribution(student_user, operator_user, directories):
    profile = _student_profile(student_user)
    first = services.get_or_create_draft(profile, 2026)
    _achievement_with_proof(first, directories)
    services.submit(first, student_user)
    services.take(first, operator_user)
    _first, record = services.approve(first, operator_user)

    second = services.get_or_create_draft(profile, 2026)
    _achievement_with_proof(second, directories)
    services.submit(second, student_user)
    services.take(second, operator_user)
    services.approve(second, operator_user)

    record.refresh_from_db()
    assert record.achievements.count() == 2

    services.reverse_approval(second, operator_user)
    record.refresh_from_db()
    assert record.achievements.count() == 1
    assert record.achievements.first().application_id == first.pk
