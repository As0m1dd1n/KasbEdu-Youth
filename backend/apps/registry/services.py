from django.utils import timezone

from apps.registry.models import GiftedRecord


class VersionConflict(Exception):
    def __init__(self, record: GiftedRecord):
        self.record = record


class RowLocked(Exception):
    pass


def create_gifted_record(application, actor) -> GiftedRecord:
    """Approval creates (or refreshes) the row, pre-filled from the primary
    achievement — SPEC.md §4.5's reconciliation of the concept doc. The
    operator may then correct direction/field/level/result and save.
    """
    primary = application.achievements.filter(is_primary=True).first() or application.achievements.first()
    if primary is None:
        raise ValueError("Tasdiqlash uchun kamida bitta yutuq talab qilinadi.")

    student = application.student
    record, _created = GiftedRecord.objects.update_or_create(
        student=student,
        academic_year=application.academic_year,
        defaults={
            "application": application,
            "direction": primary.direction,
            "field": primary.field,
            "level": primary.level,
            "result": primary.result,
            "note": primary.note,
            "snapshot_fio": student.full_name,
            "snapshot_texnikum": student.texnikum.name,
            "snapshot_course": student.course,
            "snapshot_mahalla": student.mahalla.name if student.mahalla else "",
            "snapshot_phone": student.phone,
        },
    )
    return record


EDITABLE_FIELDS = ("direction_id", "field_id", "level_id", "result_id", "note")


def save_row(record: GiftedRecord, actor, expected_version: int, data: dict) -> GiftedRecord:
    if record.row_state == GiftedRecord.RowState.LOCKED:
        raise RowLocked()
    if record.version != expected_version:
        raise VersionConflict(record)

    for field in EDITABLE_FIELDS:
        if field in data:
            setattr(record, field, data[field])

    record.row_state = GiftedRecord.RowState.SAVED
    record.saved_at = timezone.now()
    record.saved_by = actor
    record.version += 1
    record.save()

    from apps.audit.services import log as audit_log

    audit_log(actor, "registry_row_save", "GiftedRecord", record.pk, data)
    return record


def lock_records(queryset, actor) -> int:
    from apps.audit.services import log as audit_log

    count = queryset.exclude(row_state=GiftedRecord.RowState.LOCKED).update(
        row_state=GiftedRecord.RowState.LOCKED
    )
    audit_log(actor, "registry_lock", "GiftedRecord", "bulk", {"count": count})
    return count


def unlock_records(queryset, actor) -> int:
    from apps.audit.services import log as audit_log

    count = queryset.filter(row_state=GiftedRecord.RowState.LOCKED).update(
        row_state=GiftedRecord.RowState.SAVED
    )
    audit_log(actor, "registry_unlock", "GiftedRecord", "bulk", {"count": count})
    return count
