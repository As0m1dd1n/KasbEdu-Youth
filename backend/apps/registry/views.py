from django.shortcuts import get_object_or_404
from rest_framework.exceptions import ValidationError
from rest_framework.generics import ListAPIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import User
from apps.accounts.permissions import HasRole
from apps.accounts.scoping import ScopeFilterMixin
from apps.common.idempotency import get_cached_response, store_response
from apps.registry import services
from apps.registry.models import GiftedRecord, GiftedRecordAchievement
from apps.registry.serializers import GiftedRecordAchievementSaveSerializer, GiftedRecordSerializer


class RegistryListView(ScopeFilterMixin, ListAPIView):
    serializer_class = GiftedRecordSerializer
    permission_classes = [IsAuthenticated]
    texnikum_field = "student__texnikum_id"

    def get_queryset(self):
        qs = self.get_scoped_queryset(
            GiftedRecord.objects.prefetch_related(
                "achievements__direction", "achievements__field", "achievements__level", "achievements__result"
            )
        )
        year = self.request.query_params.get("year")
        if year:
            qs = qs.filter(academic_year=year)
        return qs


class RegistryRowSaveView(ScopeFilterMixin, APIView):
    """Saves one achievement line within a registry row. `record_id` is the
    GiftedRecord (the visible row, and where the optimistic-lock version
    lives); `achievement_id` picks which of its achievement lines to correct.
    """

    permission_classes = [IsAuthenticated]
    texnikum_field = "student__texnikum_id"

    def patch(self, request, record_id, achievement_id):
        cached = get_cached_response(request, "registry_save")
        if cached is not None:
            return cached

        qs = self.get_scoped_queryset(GiftedRecord.objects.all())
        record = get_object_or_404(qs, pk=record_id)
        achievement = get_object_or_404(GiftedRecordAchievement, pk=achievement_id, gifted_record=record)

        serializer = GiftedRecordAchievementSaveSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        expected_version = data.pop("version")

        payload = {}
        if "direction" in data:
            payload["direction_id"] = data["direction"]
        if "field" in data:
            payload["field_id"] = data["field"]
        if "level" in data:
            payload["level_id"] = data["level"]
        if "result" in data:
            payload["result_id"] = data["result"]
        if "note" in data:
            payload["note"] = data["note"]

        try:
            record = services.save_achievement_row(record, achievement, request.user, expected_version, payload)
        except services.RowLocked:
            raise ValidationError("Ro'yxat yakunlangan, tahrirlash mumkin emas.") from None
        except services.VersionConflict as exc:
            response = Response(
                {
                    "detail": "Ushbu qatorni boshqa foydalanuvchi allaqachon saqlagan.",
                    "record": GiftedRecordSerializer(exc.record).data,
                },
                status=409,
            )
            return response

        response = Response(GiftedRecordSerializer(record).data)
        store_response(request, "registry_save", response)
        return response


class RegistryLockView(APIView):
    permission_classes = [HasRole(User.Role.TEXNIKUM_ADMIN, User.Role.AGENCY_ADMIN, User.Role.SUPERADMIN)]

    def post(self, request):
        user = request.user
        qs = GiftedRecord.objects.all()
        if user.role == User.Role.TEXNIKUM_ADMIN:
            qs = qs.filter(student__texnikum_id=user.texnikum_id)
        year = request.data.get("year")
        if year:
            qs = qs.filter(academic_year=year)
        count = services.lock_records(qs, user)
        return Response({"locked": count})


class RegistryUnlockView(APIView):
    permission_classes = [HasRole(User.Role.TEXNIKUM_ADMIN, User.Role.AGENCY_ADMIN, User.Role.SUPERADMIN)]

    def post(self, request):
        user = request.user
        qs = GiftedRecord.objects.all()
        if user.role == User.Role.TEXNIKUM_ADMIN:
            qs = qs.filter(student__texnikum_id=user.texnikum_id)
        year = request.data.get("year")
        if year:
            qs = qs.filter(academic_year=year)
        count = services.unlock_records(qs, user)
        return Response({"unlocked": count})
