from rest_framework import serializers

from apps.registry.models import GiftedRecord, GiftedRecordAchievement


class GiftedRecordAchievementSerializer(serializers.ModelSerializer):
    direction_name = serializers.CharField(source="direction.name_uz", read_only=True)
    field_name = serializers.CharField(source="field.name_uz", read_only=True)
    level_name = serializers.CharField(source="level.name_uz", read_only=True)
    result_name = serializers.CharField(source="result.name_uz", read_only=True)

    class Meta:
        model = GiftedRecordAchievement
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
            "note",
            "is_primary",
        ]
        read_only_fields = fields


class GiftedRecordSerializer(serializers.ModelSerializer):
    achievements = GiftedRecordAchievementSerializer(many=True, read_only=True)
    row_state_display = serializers.CharField(source="get_row_state_display", read_only=True)

    class Meta:
        model = GiftedRecord
        fields = [
            "id",
            "academic_year",
            "achievements",
            "row_state",
            "row_state_display",
            "saved_at",
            "version",
            "snapshot_fio",
            "snapshot_texnikum",
            "snapshot_course",
            "snapshot_mahalla",
            "snapshot_phone",
        ]
        read_only_fields = fields


class GiftedRecordAchievementSaveSerializer(serializers.Serializer):
    version = serializers.IntegerField()
    direction = serializers.IntegerField(required=False)
    field = serializers.IntegerField(required=False)
    level = serializers.IntegerField(required=False)
    result = serializers.IntegerField(required=False)
    note = serializers.CharField(required=False, allow_blank=True)
