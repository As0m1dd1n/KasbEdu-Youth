import csv
import io
from datetime import datetime

from django.core.files.base import ContentFile
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import User
from apps.accounts.services import generate_one_time_password
from apps.geo.models import District, Mahalla, Region, Texnikum
from apps.students.models import ImportBatch, StudentProfile
from apps.students.sources import StudentRecord, StudentSource


@transaction.atomic
def _upsert_student(record: StudentRecord) -> tuple[str, str | None]:
    """Returns ("created" | "updated", one_time_password_or_None)."""
    region = Region.objects.get(soato_code=record.region_soato)
    district = District.objects.get(soato_code=record.district_soato)
    texnikum = Texnikum.objects.get(code=record.texnikum_code)
    mahalla = None
    if record.mahalla_name:
        mahalla = Mahalla.objects.filter(district=district, name__iexact=record.mahalla_name).first()

    try:
        profile = StudentProfile.objects.select_related("user").get(external_id=record.external_id)
        created = False
    except StudentProfile.DoesNotExist:
        profile = None
        created = True

    if created:
        one_time_password = generate_one_time_password()
        user = User.objects.create_user(
            login=record.external_id,
            password=one_time_password,
            role=User.Role.STUDENT,
            texnikum=texnikum,
            must_change_password=True,
        )
        profile = StudentProfile(user=user, external_id=record.external_id)
    else:
        one_time_password = None
        profile.user.texnikum = texnikum
        profile.user.save(update_fields=["texnikum"])

    profile.last_name = record.last_name
    profile.first_name = record.first_name
    profile.middle_name = record.middle_name
    profile.birth_date = record.birth_date
    profile.gender = record.gender
    profile.texnikum = texnikum
    profile.course = record.course
    profile.specialty = record.specialty
    profile.region = region
    profile.district = district
    profile.mahalla = mahalla
    profile.address_line = record.address_line
    profile.phone = record.phone
    profile.is_studying = record.is_studying
    profile.synced_at = timezone.now()
    profile.save()

    return ("created" if created else "updated"), one_time_password


def run_import(
    source: StudentSource, triggered_by=None, batch_source: str = ImportBatch.Source.XLSX
) -> tuple[ImportBatch, list[dict]]:
    """Returns the batch plus the one-time passwords generated for newly
    created students — shown once in the response, never persisted."""
    batch = ImportBatch.objects.create(source=batch_source, triggered_by=triggered_by)

    errors: list[dict] = []
    credentials: list[dict] = []
    total = created = updated = failed = 0

    for record in source.fetch():
        total += 1
        try:
            outcome, one_time_password = _upsert_student(record)
        except Exception as exc:  # noqa: BLE001 — any row-level failure must not abort the batch
            failed += 1
            errors.append({"external_id": record.external_id, "error": str(exc)})
            continue

        if outcome == "created":
            created += 1
            credentials.append({"external_id": record.external_id, "login": record.external_id, "password": one_time_password})
        else:
            updated += 1

    batch.rows_total = total
    batch.rows_created = created
    batch.rows_updated = updated
    batch.rows_failed = failed
    batch.finished_at = timezone.now()

    if errors:
        buf = io.StringIO()
        writer = csv.DictWriter(buf, fieldnames=["external_id", "error"])
        writer.writeheader()
        writer.writerows(errors)
        batch.error_report.save(
            f"import-errors-{batch.pk}-{datetime.now():%Y%m%d%H%M%S}.csv",
            ContentFile(buf.getvalue().encode("utf-8")),
            save=False,
        )

    batch.save()
    return batch, credentials
