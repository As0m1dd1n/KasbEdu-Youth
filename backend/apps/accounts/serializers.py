from django.contrib.auth import password_validation
from rest_framework import serializers


class LoginSerializer(serializers.Serializer):
    login = serializers.CharField()
    password = serializers.CharField(trim_whitespace=False)


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(trim_whitespace=False)
    new_password = serializers.CharField(trim_whitespace=False)

    def validate_old_password(self, value):
        user = self.context["request"].user
        if not user.check_password(value):
            raise serializers.ValidationError("Joriy parol noto'g'ri.")
        return value

    def validate(self, attrs):
        if attrs["old_password"] == attrs["new_password"]:
            raise serializers.ValidationError(
                {"new_password": "Yangi parol eskisidan farq qilishi kerak."}
            )
        user = self.context["request"].user
        password_validation.validate_password(attrs["new_password"], user=user)
        return attrs


class MeSerializer(serializers.Serializer):
    login = serializers.CharField()
    role = serializers.CharField()
    role_display = serializers.SerializerMethodField()
    must_change_password = serializers.BooleanField()
    texnikum = serializers.SerializerMethodField()
    region = serializers.SerializerMethodField()
    full_name = serializers.SerializerMethodField()
    student_profile = serializers.SerializerMethodField()

    def get_role_display(self, user):
        return user.get_role_display()

    def get_texnikum(self, user):
        if user.texnikum_id:
            return {"id": user.texnikum_id, "name": user.texnikum.name}
        return None

    def get_region(self, user):
        if user.region_id:
            return {"id": user.region_id, "name": user.region.name}
        return None

    def get_full_name(self, user):
        profile = getattr(user, "student_profile", None)
        return profile.full_name if profile else user.login

    def get_student_profile(self, user):
        profile = getattr(user, "student_profile", None)
        if not profile:
            return None
        return {
            "external_id": profile.external_id,
            "region": profile.region.name,
            "district": profile.district.name,
            "mahalla": profile.mahalla.name if profile.mahalla else "",
            "texnikum": profile.texnikum.name,
            "course": profile.course,
            "specialty": profile.specialty,
            "phone": profile.phone,
        }
