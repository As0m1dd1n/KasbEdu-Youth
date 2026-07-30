import pytest

from apps.directories.models import Field, Level, Result
from apps.registry.models import GiftedRecord, GiftedRecordAchievement
from apps.reports import services


def _record_with_achievement(profile, application, academic_year, **achievement_kwargs):
    record = GiftedRecord.objects.create(
        student=profile,
        academic_year=academic_year,
        snapshot_fio=profile.full_name,
        snapshot_texnikum=profile.texnikum.name,
        snapshot_course=profile.course,
    )
    GiftedRecordAchievement.objects.create(gifted_record=record, application=application, **achievement_kwargs)
    return record


@pytest.mark.django_db
def test_summary_totals_match_hand_count(geo, directories, student_user):
    """Two records in one direction, one in another — the report must report
    exactly those hand-counted totals, not a re-derived guess.
    """
    direction2_field = Field.objects.create(
        direction=directories["direction"], code="test-shaxmat", name_uz="Shaxmat", sort_order=1
    )
    level2 = Level.objects.create(code="test-xalqaro", name_uz="Xalqaro", sort_order=103)
    result2 = Result.objects.create(code="test-2-orin", name_uz="2-o'rin", sort_order=102)

    profile = student_user.student_profile
    application = student_user.student_profile.applications.model.objects.create(student=profile, academic_year=2026)

    _record_with_achievement(
        profile,
        application,
        2026,
        direction=directories["direction"],
        field=directories["field"],
        level=directories["level"],
        result=directories["result"],
    )
    _record_with_achievement(
        profile,
        application,
        2025,  # different year — must not count
        direction=directories["direction"],
        field=direction2_field,
        level=level2,
        result=result2,
    )

    data = services.summary("republic", None, 2026)
    assert data["total"] == 1
    assert data["by_direction"] == [{"direction": "Sport", "count": 1}]

    data_2025 = services.summary("republic", None, 2025)
    assert data_2025["total"] == 1


@pytest.mark.django_db
def test_summary_scoped_to_texnikum_excludes_other_texnikums(geo, directories, student_user):
    profile = student_user.student_profile
    application = profile.applications.model.objects.create(student=profile, academic_year=2026)
    _record_with_achievement(
        profile,
        application,
        2026,
        direction=directories["direction"],
        field=directories["field"],
        level=directories["level"],
        result=directories["result"],
    )

    own = services.summary("texnikum", geo["texnikum"].id, 2026)
    assert own["total"] == 1

    other = services.summary("texnikum", geo["texnikum2"].id, 2026)
    assert other["total"] == 0


@pytest.mark.django_db
def test_summary_counts_distinct_students_not_achievements(geo, directories, student_user):
    """A student with two approved achievements in the same year is still
    ONE gifted-youth for the headline total — only by_direction breaks out
    per-achievement."""
    field2 = Field.objects.create(direction=directories["direction"], code="test-shaxmat2", name_uz="Shaxmat", sort_order=1)
    profile = student_user.student_profile
    application = profile.applications.model.objects.create(student=profile, academic_year=2026)

    record = GiftedRecord.objects.create(
        student=profile,
        academic_year=2026,
        snapshot_fio=profile.full_name,
        snapshot_texnikum=profile.texnikum.name,
        snapshot_course=profile.course,
    )
    GiftedRecordAchievement.objects.create(
        gifted_record=record,
        application=application,
        direction=directories["direction"],
        field=directories["field"],
        level=directories["level"],
        result=directories["result"],
    )
    GiftedRecordAchievement.objects.create(
        gifted_record=record,
        application=application,
        direction=directories["direction"],
        field=field2,
        level=directories["level"],
        result=directories["result"],
    )

    data = services.summary("republic", None, 2026)
    assert data["total"] == 1
    assert sum(row["count"] for row in data["by_direction"]) == 2
