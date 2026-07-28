import pytest

from apps.directories.models import Field, Level, Result
from apps.registry.models import GiftedRecord
from apps.reports import services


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

    GiftedRecord.objects.create(
        student=profile, application=application, academic_year=2026,
        direction=directories["direction"], field=directories["field"],
        level=directories["level"], result=directories["result"],
        snapshot_fio=profile.full_name, snapshot_texnikum=profile.texnikum.name, snapshot_course=profile.course,
    )
    GiftedRecord.objects.create(
        student=profile, application=application, academic_year=2025,  # different year — must not count
        direction=directories["direction"], field=direction2_field,
        level=level2, result=result2,
        snapshot_fio=profile.full_name, snapshot_texnikum=profile.texnikum.name, snapshot_course=profile.course,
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
    GiftedRecord.objects.create(
        student=profile, application=application, academic_year=2026,
        direction=directories["direction"], field=directories["field"],
        level=directories["level"], result=directories["result"],
        snapshot_fio=profile.full_name, snapshot_texnikum=profile.texnikum.name, snapshot_course=profile.course,
    )

    own = services.summary("texnikum", geo["texnikum"].id, 2026)
    assert own["total"] == 1

    other = services.summary("texnikum", geo["texnikum2"].id, 2026)
    assert other["total"] == 0
