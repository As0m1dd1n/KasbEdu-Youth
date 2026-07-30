from rest_framework import serializers

from apps.directories.models import Certificate, Direction, Field, Level, Result


class CertificateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Certificate
        fields = ["id", "code", "name_uz", "name_ru", "sort_order", "is_active", "field"]
        read_only_fields = ["code"]


class CertificateWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Certificate
        fields = ["id", "code", "name_uz", "name_ru", "sort_order", "is_active", "field"]
        read_only_fields = ["code"]

    def create(self, validated_data):
        validated_data["code"] = slugify_unique(Certificate, validated_data["name_uz"])
        return super().create(validated_data)


class FieldSerializer(serializers.ModelSerializer):
    certificates = CertificateSerializer(many=True, read_only=True)

    class Meta:
        model = Field
        fields = ["id", "code", "name_uz", "name_ru", "sort_order", "is_active", "direction", "certificates"]
        read_only_fields = ["code"]


class DirectionSerializer(serializers.ModelSerializer):
    fields = FieldSerializer(many=True, read_only=True)

    class Meta:
        model = Direction
        fields = ["id", "code", "name_uz", "name_ru", "sort_order", "is_active", "fields"]
        read_only_fields = ["code"]


class DirectionWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Direction
        fields = ["id", "code", "name_uz", "name_ru", "sort_order", "is_active"]
        read_only_fields = ["code"]

    def create(self, validated_data):
        validated_data["code"] = slugify_unique(Direction, validated_data["name_uz"])
        return super().create(validated_data)


class FieldWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Field
        fields = ["id", "code", "name_uz", "name_ru", "sort_order", "is_active", "direction"]
        read_only_fields = ["code"]

    def create(self, validated_data):
        validated_data["code"] = slugify_unique(Field, validated_data["name_uz"])
        return super().create(validated_data)


class LevelSerializer(serializers.ModelSerializer):
    class Meta:
        model = Level
        fields = ["id", "code", "name_uz", "name_ru", "sort_order", "is_active"]
        read_only_fields = ["code"]


class LevelWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Level
        fields = ["id", "code", "name_uz", "name_ru", "sort_order", "is_active"]
        read_only_fields = ["code"]

    def create(self, validated_data):
        validated_data["code"] = slugify_unique(Level, validated_data["name_uz"])
        return super().create(validated_data)


class ResultSerializer(serializers.ModelSerializer):
    class Meta:
        model = Result
        fields = ["id", "code", "name_uz", "name_ru", "sort_order", "is_active"]
        read_only_fields = ["code"]


class ResultWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Result
        fields = ["id", "code", "name_uz", "name_ru", "sort_order", "is_active"]
        read_only_fields = ["code"]

    def create(self, validated_data):
        validated_data["code"] = slugify_unique(Result, validated_data["name_uz"])
        return super().create(validated_data)


def slugify_unique(model, name: str) -> str:
    from django.utils.text import slugify

    base = slugify(name)
    code = base
    i = 2
    while model.objects.filter(code=code).exists():
        code = f"{base}-{i}"
        i += 1
    return code
