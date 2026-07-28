from django.db import models


class Region(models.Model):
    name = models.CharField(max_length=128)
    soato_code = models.CharField(max_length=16, unique=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["name"]

    def __str__(self) -> str:
        return self.name


class District(models.Model):
    region = models.ForeignKey(Region, on_delete=models.PROTECT, related_name="districts")
    name = models.CharField(max_length=128)
    soato_code = models.CharField(max_length=16, unique=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["name"]

    def __str__(self) -> str:
        return self.name


class Mahalla(models.Model):
    district = models.ForeignKey(District, on_delete=models.PROTECT, related_name="mahallas")
    name = models.CharField(max_length=128)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["name"]
        verbose_name_plural = "Mahallas"

    def __str__(self) -> str:
        return self.name


class Texnikum(models.Model):
    district = models.ForeignKey(District, on_delete=models.PROTECT, related_name="texnikums")
    name = models.CharField(max_length=255)
    short_name = models.CharField(max_length=64, blank=True)
    code = models.CharField(max_length=32, unique=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["name"]

    def __str__(self) -> str:
        return self.short_name or self.name
