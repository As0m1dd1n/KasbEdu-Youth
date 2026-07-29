import pytest
from openpyxl import Workbook

from apps.students.models import StudentProfile
from apps.students.services import run_import
from apps.students.sources import XlsxStudentSource


def _make_xlsx(rows, tmp_path):
    wb = Workbook()
    ws = wb.active
    headers = [
        "ID",
        "Familiya",
        "Ism",
        "Sharif",
        "Tug'ilgan sana",
        "Jinsi",
        "Texnikum kodi",
        "Kursi",
        "Mutaxassislik",
        "Viloyat SOATO",
        "Tuman SOATO",
        "Mahalla",
        "Manzil",
        "Telefon",
    ]
    ws.append(headers)
    for row in rows:
        ws.append(row)
    path = tmp_path / "students.xlsx"
    wb.save(path)
    return path


@pytest.mark.django_db
def test_import_creates_then_updates_idempotently(geo, tmp_path):
    row = [
        "EXT-1",
        "Familiyev",
        "Ism",
        "Sharif",
        "2006-01-01",
        "Erkak",
        geo["texnikum"].code,
        1,
        "Dasturlash",
        geo["region"].soato_code,
        geo["district"].soato_code,
        "",
        "Ko'cha 1",
        "901112233",
    ]
    path = _make_xlsx([row], tmp_path)

    with open(path, "rb") as f:
        batch1, creds1 = run_import(XlsxStudentSource(f))
    assert batch1.rows_created == 1
    assert batch1.rows_updated == 0
    assert len(creds1) == 1
    assert StudentProfile.objects.count() == 1

    # Re-running the exact same file must not create a duplicate student.
    row_updated = list(row)
    row_updated[7] = 2  # course bumped — simulates a real re-sync
    path2 = _make_xlsx([row_updated], tmp_path)
    with open(path2, "rb") as f:
        batch2, creds2 = run_import(XlsxStudentSource(f))

    assert batch2.rows_created == 0
    assert batch2.rows_updated == 1
    assert len(creds2) == 0  # no new one-time password for an update
    assert StudentProfile.objects.count() == 1
    assert StudentProfile.objects.get(external_id="EXT-1").course == 2


@pytest.mark.django_db
def test_import_row_failure_does_not_abort_batch(geo, tmp_path):
    good = [
        "EXT-2",
        "Familiyev",
        "Ism",
        "Sharif",
        "2006-01-01",
        "Erkak",
        geo["texnikum"].code,
        1,
        "Dasturlash",
        geo["region"].soato_code,
        geo["district"].soato_code,
        "",
        "Ko'cha 1",
        "901112233",
    ]
    bad = [
        "EXT-3",
        "Familiyev2",
        "Ism2",
        "Sharif2",
        "2006-01-01",
        "Erkak",
        "NONEXISTENT-CODE",
        1,
        "Dasturlash",
        geo["region"].soato_code,
        geo["district"].soato_code,
        "",
        "Ko'cha 1",
        "901112234",
    ]
    path = _make_xlsx([good, bad], tmp_path)

    with open(path, "rb") as f:
        batch, _creds = run_import(XlsxStudentSource(f))

    assert batch.rows_total == 2
    assert batch.rows_created == 1
    assert batch.rows_failed == 1
    assert batch.error_report.name
    assert StudentProfile.objects.filter(external_id="EXT-2").exists()
    assert not StudentProfile.objects.filter(external_id="EXT-3").exists()
