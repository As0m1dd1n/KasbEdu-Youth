from django.conf import settings
from django.db import models


class ReportExport(models.Model):
    class ReportType(models.TextChoices):
        SUMMARY = "SUMMARY", "Umumiy ro'yxat"
        MATRIX = "MATRIX", "Yo'nalish x hudud"
        LEVELS = "LEVELS", "Daraja va natija taqsimoti"

    class Status(models.TextChoices):
        PENDING = "PENDING", "Jarayonda"
        DONE = "DONE", "Tayyor"
        FAILED = "FAILED", "Xatolik"

    requested_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="report_exports")
    report_type = models.CharField(max_length=16, choices=ReportType.choices)
    level = models.CharField(max_length=16, default="republic")
    scope_id = models.IntegerField(null=True, blank=True)
    academic_year = models.PositiveSmallIntegerField()
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.PENDING)
    file = models.FileField(upload_to="report_exports/", null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    finished_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.report_type} {self.academic_year} ({self.status})"
