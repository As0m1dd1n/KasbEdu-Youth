from django.db import models


class DirectoryEntry(models.Model):
    """Shared shape for all admin-editable reference data (rule 1/2): a
    directory row is never hard-deleted, only deactivated, so historical
    records stay readable.
    """

    code = models.SlugField(max_length=64)
    name_uz = models.CharField(max_length=255)
    name_ru = models.CharField(max_length=255, blank=True)
    sort_order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        abstract = True
        ordering = ["sort_order", "name_uz"]

    def __str__(self) -> str:
        return self.name_uz


class Direction(DirectoryEntry):
    """Yo'nalish."""

    class Meta(DirectoryEntry.Meta):
        constraints = [
            models.UniqueConstraint(fields=["code"], name="direction_code_unique"),
        ]


class Field(DirectoryEntry):
    """Soha — belongs to exactly one Direction. Cascading select in the UI."""

    direction = models.ForeignKey(Direction, on_delete=models.PROTECT, related_name="fields")

    class Meta(DirectoryEntry.Meta):
        constraints = [
            models.UniqueConstraint(fields=["direction", "code"], name="field_direction_code_unique"),
        ]


class Certificate(DirectoryEntry):
    """Sertifikat/unvon — belongs to exactly one Field. Optional 3rd tier
    under yo'nalish -> soha, for sohalar that have real named exams, ranks
    or qualification tiers (e.g. Ingliz tili -> IELTS, Boks -> Sport ustasi).
    Not every Field has certificates — plenty of sohalar are graded purely
    by Level/Result and have no separate named credential.
    """

    field = models.ForeignKey(Field, on_delete=models.PROTECT, related_name="certificates")

    class Meta(DirectoryEntry.Meta):
        constraints = [
            models.UniqueConstraint(fields=["field", "code"], name="certificate_field_code_unique"),
        ]


class Level(DirectoryEntry):
    """Daraja."""

    class Meta(DirectoryEntry.Meta):
        constraints = [
            models.UniqueConstraint(fields=["code"], name="level_code_unique"),
        ]


class Result(DirectoryEntry):
    """Natija."""

    class Meta(DirectoryEntry.Meta):
        constraints = [
            models.UniqueConstraint(fields=["code"], name="result_code_unique"),
        ]
