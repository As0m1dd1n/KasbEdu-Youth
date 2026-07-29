from rest_framework import serializers

from apps.students.models import ImportBatch, StudentProfile


class ImportBatchSerializer(serializers.ModelSerializer):
    class Meta:
        model = ImportBatch
        fields = [
            "id",
            "source",
            "started_at",
            "finished_at",
            "rows_total",
            "rows_created",
            "rows_updated",
            "rows_failed",
            "error_report",
        ]


class StudentProfileSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(read_only=True)
    texnikum_name = serializers.CharField(source="texnikum.name", read_only=True)

    class Meta:
        model = StudentProfile
        fields = [
            "id",
            "external_id",
            "full_name",
            "last_name",
            "first_name",
            "middle_name",
            "texnikum",
            "texnikum_name",
            "course",
            "specialty",
            "phone",
            "is_studying",
        ]
