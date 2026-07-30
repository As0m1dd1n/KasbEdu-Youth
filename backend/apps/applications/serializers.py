from rest_framework import serializers

from apps.applications.models import Achievement, AchievementDocument, Application


class AchievementDocumentSerializer(serializers.ModelSerializer):
    class Meta:
        model = AchievementDocument
        fields = ["id", "original_name", "size_bytes", "uploaded_at"]


class AchievementSerializer(serializers.ModelSerializer):
    documents = AchievementDocumentSerializer(many=True, read_only=True)
    direction_name = serializers.CharField(source="direction.name_uz", read_only=True)
    field_name = serializers.CharField(source="field.name_uz", read_only=True)
    level_name = serializers.CharField(source="level.name_uz", read_only=True)
    result_name = serializers.CharField(source="result.name_uz", read_only=True)
    certificate_name = serializers.CharField(source="certificate.name_uz", read_only=True, default="")

    class Meta:
        model = Achievement
        fields = [
            "id",
            "direction",
            "direction_name",
            "field",
            "field_name",
            "level",
            "level_name",
            "result",
            "result_name",
            "certificate",
            "certificate_name",
            "title",
            "event_year",
            "is_primary",
            "note",
            "review_note",
            "documents",
        ]
        # review_note is only ever set by a reviewer, through the dedicated
        # AchievementReviewNoteView — never via the student's own create/edit.
        read_only_fields = ["review_note"]

    def validate(self, attrs):
        direction = attrs.get("direction") or getattr(self.instance, "direction", None)
        field = attrs.get("field") or getattr(self.instance, "field", None)
        certificate = attrs.get("certificate") or getattr(self.instance, "certificate", None)
        if direction and field and field.direction_id != direction.id:
            raise serializers.ValidationError({"field": "Soha tanlangan yo'nalishga tegishli emas."})
        if certificate and field and certificate.field_id != field.id:
            raise serializers.ValidationError({"certificate": "Sertifikat tanlangan sohaga tegishli emas."})
        return attrs


class ApplicationSerializer(serializers.ModelSerializer):
    achievements = AchievementSerializer(many=True, read_only=True)
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    student_name = serializers.CharField(source="student.full_name", read_only=True)
    texnikum_name = serializers.CharField(source="student.texnikum.name", read_only=True)

    class Meta:
        model = Application
        fields = [
            "id",
            "academic_year",
            "status",
            "status_display",
            "submitted_at",
            "reviewed_at",
            "review_comment",
            "version",
            "achievements",
            "student_name",
            "texnikum_name",
            "student",
        ]
        read_only_fields = fields


class ReviewQueueSerializer(serializers.ModelSerializer):
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    student_name = serializers.CharField(source="student.full_name", read_only=True)
    texnikum_name = serializers.CharField(source="student.texnikum.name", read_only=True)
    course = serializers.IntegerField(source="student.course", read_only=True)
    documents_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Application
        fields = [
            "id",
            "academic_year",
            "status",
            "status_display",
            "submitted_at",
            "student_name",
            "texnikum_name",
            "course",
            "version",
            "documents_count",
        ]


class ReviewActionSerializer(serializers.Serializer):
    comment = serializers.CharField(required=False, allow_blank=True, default="")
