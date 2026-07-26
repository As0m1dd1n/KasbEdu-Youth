from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

from .models import User


class MeSerializer(serializers.ModelSerializer):
    texnikum = serializers.IntegerField(source="texnikum_id", allow_null=True)
    region = serializers.IntegerField(source="region_id", allow_null=True)

    class Meta:
        model = User
        fields = ["id", "login", "role", "texnikum", "region", "must_change_password"]


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True)

    def validate_old_password(self, value: str) -> str:
        user = self.context["user"]
        if not user.check_password(value):
            raise serializers.ValidationError("wrong_password")
        return value

    def validate_new_password(self, value: str) -> str:
        validate_password(value)
        return value

    def validate(self, attrs: dict) -> dict:
        if attrs["old_password"] == attrs["new_password"]:
            raise serializers.ValidationError({"new_password": "must_differ_from_old"})
        return attrs
