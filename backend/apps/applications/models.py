from django.conf import settings
from django.db import models

from apps.common.models import SoftDeleteModel


class Application(SoftDeleteModel):
    """The student's yearly anketa. Contains many Achievements."""

    class Status(models.TextChoices):
        DRAFT = "DRAFT", "Qoralama"
        SUBMITTED = "SUBMITTED", "Yuborilgan"
        IN_REVIEW = "IN_REVIEW", "Ko'rib chiqilmoqda"
        APPROVED = "APPROVED", "Tasdiqlangan"
        RETURNED = "RETURNED", "Qaytarilgan"
        REJECTED = "REJECTED", "Rad etilgan"

    student = models.ForeignKey("students.StudentProfile", on_delete=models.PROTECT, related_name="applications")
    academic_year = models.PositiveSmallIntegerField()
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.DRAFT)

    submitted_at = models.DateTimeField(null=True, blank=True)
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="reviewed_applications"
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    review_comment = models.TextField(blank=True)

    version = models.PositiveIntegerField(default=1)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-academic_year", "-created_at"]
        # No (student, academic_year) uniqueness — a student may submit any
        # number of anketas in a year (rule 3); services.get_or_create_draft
        # is what keeps at most one DRAFT/RETURNED "open" at a time.

    def __str__(self) -> str:
        return f"{self.student} — {self.academic_year}"


class Achievement(models.Model):
    application = models.ForeignKey(Application, on_delete=models.CASCADE, related_name="achievements")
    direction = models.ForeignKey("directories.Direction", on_delete=models.PROTECT, related_name="achievements")
    field = models.ForeignKey("directories.Field", on_delete=models.PROTECT, related_name="achievements")
    level = models.ForeignKey("directories.Level", on_delete=models.PROTECT, related_name="achievements")
    result = models.ForeignKey("directories.Result", on_delete=models.PROTECT, related_name="achievements")
    certificate = models.ForeignKey(
        "directories.Certificate", null=True, blank=True, on_delete=models.PROTECT, related_name="achievements"
    )

    title = models.CharField(max_length=255, blank=True)
    event_year = models.PositiveSmallIntegerField(null=True, blank=True)
    is_primary = models.BooleanField(default=False)
    note = models.TextField(blank=True)

    # Set only by a reviewer (never the student) while the application is
    # IN_REVIEW — flags exactly which achievement needs correction, shown
    # back to the student alongside the whole-application review_comment.
    review_note = models.TextField(blank=True, default="")

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-is_primary", "-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["application"],
                condition=models.Q(is_primary=True),
                name="achievement_one_primary_per_application",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.direction} / {self.field} — {self.result}"

    def clean(self):
        from django.core.exceptions import ValidationError

        if self.field_id and self.direction_id and self.field.direction_id != self.direction_id:
            raise ValidationError("Soha tanlangan yo'nalishga tegishli emas.")
        if self.certificate_id and self.field_id and self.certificate.field_id != self.field_id:
            raise ValidationError("Sertifikat tanlangan sohaga tegishli emas.")


def achievement_document_path(instance: "AchievementDocument", filename: str) -> str:
    return f"achievements/{instance.achievement.application.student_id}/{instance.achievement_id}/{filename}"


class AchievementDocument(models.Model):
    achievement = models.ForeignKey(Achievement, on_delete=models.CASCADE, related_name="documents")
    file = models.FileField(upload_to=achievement_document_path)
    original_name = models.CharField(max_length=255)
    size_bytes = models.PositiveIntegerField()
    sha256 = models.CharField(max_length=64)
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["uploaded_at"]

    def __str__(self) -> str:
        return self.original_name
