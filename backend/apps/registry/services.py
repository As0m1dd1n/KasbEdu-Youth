from django.utils import timezone

from apps.registry.models import GiftedRecord, GiftedRecordAchievement


class VersionConflict(Exception):
    def __init__(self, record: GiftedRecord):
        self.record = record


class RowLocked(Exception):
    pass


def create_gifted_record(application, actor) -> GiftedRecord:
    """Approval creates the year's row for this student if it doesn't exist
    yet, then adds one GiftedRecordAchievement per achievement in *this*
    application — idempotent per application (re-approving after a reverse
    replaces exactly what that application had contributed, nothing else).
    A student can have several approved anketas in one year; each just adds
    more achievements onto the same row (rule 3).
    """
    if not application.achievements.exists():
        raise ValueError("Tasdiqlash uchun kamida bitta yutuq talab qilinadi.")

    student = application.student
    snapshot = {
        "snapshot_fio": student.full_name,
        "snapshot_texnikum": student.texnikum.name,
        "snapshot_course": student.course,
        "snapshot_mahalla": student.mahalla.name if student.mahalla else "",
        "snapshot_phone": student.phone,
    }
    # Look up through `all_objects`: a prior reverse_approval that emptied
    # this row soft-deletes it (rule 11), but the (student, year) unique
    # constraint still sees it — get_or_create on the default manager would
    # try to INSERT a duplicate and crash. Reactivate it instead.
    record = GiftedRecord.all_objects.filter(student=student, academic_year=application.academic_year).first()
    if record is None:
        record = GiftedRecord.objects.create(student=student, academic_year=application.academic_year, **snapshot)
    else:
        record.deleted_at = None
        for attr, value in snapshot.items():
            setattr(record, attr, value)
        record.save()

    record.achievements.filter(application=application).delete()
    GiftedRecordAchievement.objects.bulk_create(
        GiftedRecordAchievement(
            gifted_record=record,
            application=application,
            direction=achievement.direction,
            field=achievement.field,
            level=achievement.level,
            result=achievement.result,
            certificate=achievement.certificate,
            note=achievement.note,
            is_primary=achievement.is_primary,
        )
        for achievement in application.achievements.all()
    )
    return record


def remove_application_contribution(application) -> None:
    """Counterpart to create_gifted_record, used when an application's
    approval is reversed — removes only what that application contributed,
    and cleans up the parent row if nothing is left on it."""
    achievements = GiftedRecordAchievement.objects.filter(application=application)
    record_ids = set(achievements.values_list("gifted_record_id", flat=True))
    achievements.delete()
    GiftedRecord.objects.filter(pk__in=record_ids, achievements__isnull=True).delete()


EDITABLE_FIELDS = ("direction_id", "field_id", "level_id", "result_id", "note")


def save_achievement_row(
    record: GiftedRecord, achievement: GiftedRecordAchievement, actor, expected_version: int, data: dict
) -> GiftedRecord:
    if record.row_state == GiftedRecord.RowState.LOCKED:
        raise RowLocked()
    if record.version != expected_version:
        raise VersionConflict(record)

    for field in EDITABLE_FIELDS:
        if field in data:
            setattr(achievement, field, data[field])
    achievement.save()

    record.row_state = GiftedRecord.RowState.SAVED
    record.saved_at = timezone.now()
    record.saved_by = actor
    record.version += 1
    record.save()

    from apps.audit.services import log as audit_log

    audit_log(actor, "registry_row_save", "GiftedRecordAchievement", achievement.pk, data)
    return record


def lock_records(queryset, actor) -> int:
    from apps.audit.services import log as audit_log

    count = queryset.exclude(row_state=GiftedRecord.RowState.LOCKED).update(row_state=GiftedRecord.RowState.LOCKED)
    audit_log(actor, "registry_lock", "GiftedRecord", "bulk", {"count": count})
    return count


def unlock_records(queryset, actor) -> int:
    from apps.audit.services import log as audit_log

    count = queryset.filter(row_state=GiftedRecord.RowState.LOCKED).update(row_state=GiftedRecord.RowState.SAVED)
    audit_log(actor, "registry_unlock", "GiftedRecord", "bulk", {"count": count})
    return count
