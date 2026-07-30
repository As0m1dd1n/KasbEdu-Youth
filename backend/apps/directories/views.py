from rest_framework import viewsets
from rest_framework.generics import ListAPIView
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import AllowAny

from apps.accounts.models import User
from apps.accounts.permissions import HasRole
from apps.audit.services import log as audit_log
from apps.directories.models import Certificate, Direction, Field, Level, Result
from apps.directories.serializers import (
    CertificateWriteSerializer,
    DirectionSerializer,
    DirectionWriteSerializer,
    FieldWriteSerializer,
    LevelSerializer,
    LevelWriteSerializer,
    ResultSerializer,
    ResultWriteSerializer,
)


class NoPagination(PageNumberPagination):
    page_size = None


class DirectionListView(ListAPIView):
    """Public read (the landing page lists directions to signed-out visitors
    too): active directions, optionally with nested active fields."""

    serializer_class = DirectionSerializer
    pagination_class = NoPagination
    permission_classes = [AllowAny]
    authentication_classes = []

    def get_queryset(self):
        return Direction.objects.filter(is_active=True).prefetch_related("fields__certificates")


class LevelListView(ListAPIView):
    queryset = Level.objects.filter(is_active=True)
    serializer_class = LevelSerializer
    pagination_class = NoPagination
    permission_classes = [AllowAny]
    authentication_classes = []


class ResultListView(ListAPIView):
    queryset = Result.objects.filter(is_active=True)
    serializer_class = ResultSerializer
    pagination_class = NoPagination
    permission_classes = [AllowAny]
    authentication_classes = []


class AuditedModelViewSet(viewsets.ModelViewSet):
    permission_classes = [HasRole(User.Role.SUPERADMIN)]
    pagination_class = NoPagination
    object_type = "DirectoryEntry"

    def perform_create(self, serializer):
        instance = serializer.save()
        audit_log(self.request.user, "directory_create", self.object_type, instance.pk, serializer.validated_data)

    def perform_update(self, serializer):
        instance = serializer.save()
        audit_log(self.request.user, "directory_update", self.object_type, instance.pk, serializer.validated_data)

    def perform_destroy(self, instance):
        # Directories are never hard-deleted (rule 2) — deactivate instead.
        instance.is_active = False
        instance.save(update_fields=["is_active"])
        audit_log(self.request.user, "directory_deactivate", self.object_type, instance.pk)


class AdminDirectionViewSet(AuditedModelViewSet):
    queryset = Direction.objects.all().prefetch_related("fields__certificates")
    object_type = "Direction"

    def get_serializer_class(self):
        # list/retrieve return nested fields (the tree editor needs them);
        # write actions accept the flat shape.
        if self.action in ("list", "retrieve"):
            return DirectionSerializer
        return DirectionWriteSerializer


class AdminFieldViewSet(AuditedModelViewSet):
    queryset = Field.objects.all()
    serializer_class = FieldWriteSerializer
    object_type = "Field"

    def get_queryset(self):
        qs = super().get_queryset()
        direction_id = self.request.query_params.get("direction")
        if direction_id:
            qs = qs.filter(direction_id=direction_id)
        return qs


class AdminCertificateViewSet(AuditedModelViewSet):
    queryset = Certificate.objects.all()
    serializer_class = CertificateWriteSerializer
    object_type = "Certificate"

    def get_queryset(self):
        qs = super().get_queryset()
        field_id = self.request.query_params.get("field")
        if field_id:
            qs = qs.filter(field_id=field_id)
        return qs


class AdminLevelViewSet(AuditedModelViewSet):
    queryset = Level.objects.all()
    object_type = "Level"

    def get_serializer_class(self):
        return LevelSerializer if self.action in ("list", "retrieve") else LevelWriteSerializer


class AdminResultViewSet(AuditedModelViewSet):
    queryset = Result.objects.all()
    object_type = "Result"

    def get_serializer_class(self):
        return ResultSerializer if self.action in ("list", "retrieve") else ResultWriteSerializer
