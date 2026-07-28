from django.conf import settings
from django.db import models

from apps.common.models import SoftDeleteModel


class GiftedRecord(SoftDeleteModel):
    """One row per approved student, per academic year — the 'Dehqonobod tumani
    iqtidorli yoshlar ko'rsatkichlari' table. Snapshot fields are captured at
    save time so a past year's report reproduces what was true then (rule 4).
    """

    class RowState(models.TextChoices):
        DRAFT = "DRAFT", "Qoralama"
        SAVED = "SAVED", "Saqlangan"
        LOCKED = "LOCKED", "Yakunlangan"

    student = models.ForeignKey("students.StudentProfile", on_delete=models.PROTECT, related_name="gifted_records")
    application = models.ForeignKey(
        "applications.Application", on_delete=models.PROTECT, related_name="gifted_records"
    )
    academic_year = models.PositiveSmallIntegerField()

    direction = models.ForeignKey("directories.Direction", on_delete=models.PROTECT, related_name="gifted_records")
    field = models.ForeignKey("directories.Field", on_delete=models.PROTECT, related_name="gifted_records")
    level = models.ForeignKey("directories.Level", on_delete=models.PROTECT, related_name="gifted_records")
    result = models.ForeignKey("directories.Result", on_delete=models.PROTECT, related_name="gifted_records")
    note = models.TextField(blank=True)

    row_state = models.CharField(max_length=16, choices=RowState.choices, default=RowState.DRAFT)
    saved_at = models.DateTimeField(null=True, blank=True)
    saved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="saved_records"
    )
    version = models.PositiveIntegerField(default=1)

    # Snapshots — never re-derived from StudentProfile after the fact.
    snapshot_fio = models.CharField(max_length=255)
    snapshot_texnikum = models.CharField(max_length=255)
    snapshot_course = models.PositiveSmallIntegerField()
    snapshot_mahalla = models.CharField(max_length=128, blank=True)
    snapshot_phone = models.CharField(max_length=16, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["snapshot_fio"]
        constraints = [
            models.UniqueConstraint(fields=["student", "academic_year"], name="giftedrecord_student_year_unique"),
        ]

    def __str__(self) -> str:
        return f"{self.snapshot_fio} — {self.academic_year}"
