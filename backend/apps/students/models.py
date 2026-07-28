from django.conf import settings
from django.db import models


class StudentProfile(models.Model):
    class Gender(models.TextChoices):
        MALE = "MALE", "Erkak"
        FEMALE = "FEMALE", "Ayol"

    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="student_profile")

    # The key from the source base — re-running an import is idempotent on this.
    external_id = models.CharField(max_length=64, unique=True)

    last_name = models.CharField(max_length=128)
    first_name = models.CharField(max_length=128)
    middle_name = models.CharField(max_length=128, blank=True)
    birth_date = models.DateField(null=True, blank=True)
    gender = models.CharField(max_length=16, choices=Gender.choices, blank=True)

    texnikum = models.ForeignKey("geo.Texnikum", on_delete=models.PROTECT, related_name="students")
    course = models.PositiveSmallIntegerField()
    specialty = models.CharField(max_length=255, blank=True)

    region = models.ForeignKey("geo.Region", on_delete=models.PROTECT, related_name="students")
    district = models.ForeignKey("geo.District", on_delete=models.PROTECT, related_name="students")
    mahalla = models.ForeignKey("geo.Mahalla", null=True, blank=True, on_delete=models.SET_NULL, related_name="students")
    address_line = models.CharField(max_length=255, blank=True)

    phone = models.CharField(max_length=16, blank=True)  # normalised +998XXXXXXXXX
    is_studying = models.BooleanField(default=True)
    synced_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["last_name", "first_name"]

    def __str__(self) -> str:
        return self.full_name

    @property
    def full_name(self) -> str:
        parts = [self.last_name, self.first_name, self.middle_name]
        return " ".join(p for p in parts if p)


class ImportBatch(models.Model):
    class Source(models.TextChoices):
        XLSX = "XLSX", "XLSX fayl"
        HTTP = "HTTP", "Tashqi API"

    source = models.CharField(max_length=16, choices=Source.choices)
    started_at = models.DateTimeField(auto_now_add=True)
    finished_at = models.DateTimeField(null=True, blank=True)
    rows_total = models.PositiveIntegerField(default=0)
    rows_created = models.PositiveIntegerField(default=0)
    rows_updated = models.PositiveIntegerField(default=0)
    rows_failed = models.PositiveIntegerField(default=0)
    error_report = models.FileField(upload_to="import_errors/", null=True, blank=True)
    triggered_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="import_batches"
    )

    class Meta:
        ordering = ["-started_at"]

    def __str__(self) -> str:
        return f"{self.source} @ {self.started_at:%Y-%m-%d %H:%M}"
