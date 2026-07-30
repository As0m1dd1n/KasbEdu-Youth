from django.db.models import Count
from django.http import FileResponse
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.generics import ListAPIView
from rest_framework.parsers import MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import User
from apps.accounts.permissions import DOCUMENT_EDIT_ROLES, STAFF_ROLES, TEXNIKUM_STAFF_ROLES, HasRole
from apps.accounts.scoping import ScopeFilterMixin
from apps.applications import services
from apps.applications.documents import validate_upload
from apps.applications.models import Achievement, AchievementDocument, Application
from apps.applications.serializers import (
    AchievementDocumentSerializer,
    AchievementSerializer,
    ApplicationSerializer,
    ReviewActionSerializer,
    ReviewQueueSerializer,
)
from apps.applications.services import TransitionError
from apps.audit.services import log as audit_log


def _student_profile(user):
    profile = getattr(user, "student_profile", None)
    if profile is None:
        raise PermissionDenied("Bu amal faqat talabalar uchun.")
    return profile


class MyApplicationView(APIView):
    permission_classes = [HasRole(User.Role.STUDENT)]

    def get(self, request):
        application = services.get_or_create_draft(_student_profile(request.user))
        return Response(ApplicationSerializer(application).data)

    def patch(self, request):
        application = services.get_or_create_draft(_student_profile(request.user))
        if application.status not in (Application.Status.DRAFT, Application.Status.RETURNED):
            raise ValidationError("Yuborilgan anketa tahrirlanmaydi.")
        return Response(ApplicationSerializer(application).data)


class MyApplicationHistoryView(APIView):
    """All of a student's anketas, not just the current open one — a student
    can now submit more than one per year (rule 3), so an approved anketa's
    achievements must stay visible after a new draft is started."""

    permission_classes = [HasRole(User.Role.STUDENT)]

    def get(self, request):
        profile = _student_profile(request.user)
        applications = profile.applications.exclude(status=Application.Status.DRAFT).select_related("student")
        return Response(ApplicationSerializer(applications, many=True).data)


class SubmitApplicationView(APIView):
    permission_classes = [HasRole(User.Role.STUDENT)]

    def post(self, request):
        application = services.get_or_create_draft(_student_profile(request.user))
        try:
            services.submit(application, request.user)
        except TransitionError as exc:
            raise ValidationError(str(exc)) from exc
        return Response(ApplicationSerializer(application).data)


class AchievementListCreateView(APIView):
    permission_classes = [HasRole(User.Role.STUDENT)]

    def post(self, request):
        application = services.get_or_create_draft(_student_profile(request.user))
        if application.status not in (Application.Status.DRAFT, Application.Status.RETURNED):
            raise ValidationError("Yuborilgan anketa tahrirlanmaydi.")

        serializer = AchievementSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        is_primary_requested = request.data.get("is_primary", False)
        achievement = serializer.save(application=application, is_primary=False)

        if is_primary_requested or not application.achievements.exclude(pk=achievement.pk).exists():
            services.set_primary_achievement(application, achievement)
            achievement.refresh_from_db()

        return Response(AchievementSerializer(achievement).data, status=status.HTTP_201_CREATED)


class AchievementDetailView(APIView):
    permission_classes = [HasRole(User.Role.STUDENT)]

    def _get_achievement(self, request, achievement_id):
        profile = _student_profile(request.user)
        return get_object_or_404(Achievement, pk=achievement_id, application__student=profile)

    def patch(self, request, achievement_id):
        achievement = self._get_achievement(request, achievement_id)
        if achievement.application.status not in (Application.Status.DRAFT, Application.Status.RETURNED):
            raise ValidationError("Yuborilgan anketa tahrirlanmaydi.")
        serializer = AchievementSerializer(achievement, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        if request.data.get("is_primary"):
            services.set_primary_achievement(achievement.application, achievement)
        return Response(AchievementSerializer(achievement).data)

    def delete(self, request, achievement_id):
        achievement = self._get_achievement(request, achievement_id)
        if achievement.application.status not in (Application.Status.DRAFT, Application.Status.RETURNED):
            raise ValidationError("Yuborilgan anketa tahrirlanmaydi.")
        achievement.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class AchievementDocumentUploadView(APIView):
    permission_classes = [HasRole(User.Role.STUDENT)]
    parser_classes = [MultiPartParser]

    def post(self, request, achievement_id):
        profile = _student_profile(request.user)
        achievement = get_object_or_404(Achievement, pk=achievement_id, application__student=profile)
        if achievement.application.status not in (Application.Status.DRAFT, Application.Status.RETURNED):
            raise ValidationError("Yuborilgan anketa tahrirlanmaydi.")

        file = request.FILES.get("file")
        if not file:
            raise ValidationError("Fayl talab qilinadi.")

        size, sha256 = validate_upload(file, achievement.documents.count())
        document = AchievementDocument.objects.create(
            achievement=achievement, file=file, original_name=file.name, size_bytes=size, sha256=sha256
        )
        audit_log(request.user, "upload_document", "AchievementDocument", document.pk)
        return Response(
            {
                "id": document.pk,
                "original_name": document.original_name,
                "size_bytes": document.size_bytes,
                "uploaded_at": document.uploaded_at,
            },
            status=status.HTTP_201_CREATED,
        )


class DocumentAccessMixin:
    def _get_document_for(self, request, document_id) -> AchievementDocument:
        document = get_object_or_404(AchievementDocument, pk=document_id)
        student_profile = getattr(request.user, "student_profile", None)
        if student_profile and document.achievement.application.student_id == student_profile.id:
            return document
        if request.user.role in TEXNIKUM_STAFF_ROLES:
            if document.achievement.application.student.texnikum_id == request.user.texnikum_id:
                return document
        elif request.user.role == User.Role.REGION_VIEWER:
            if document.achievement.application.student.texnikum.district.region_id == request.user.region_id:
                return document
        elif request.user.role in (User.Role.AGENCY_ADMIN, User.Role.SUPERADMIN):
            return document
        raise PermissionDenied("Ushbu hujjatga ruxsatingiz yo'q.")


class DocumentDownloadView(DocumentAccessMixin, APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, document_id):
        document = self._get_document_for(request, document_id)
        audit_log(request.user, "download_document", "AchievementDocument", document.pk)
        return FileResponse(document.file.open("rb"), as_attachment=True, filename=document.original_name)


class DocumentDeleteView(DocumentAccessMixin, APIView):
    """Reachable by the owning student (own DRAFT/RETURNED application) or by
    a reviewer with DOCUMENT_EDIT_ROLES (only while IN_REVIEW) — the state
    guard differs by caller, so it's checked here rather than in a shared
    permission class."""

    permission_classes = [IsAuthenticated]

    def delete(self, request, document_id):
        document = self._get_document_for(request, document_id)
        application = document.achievement.application
        student_profile = getattr(request.user, "student_profile", None)

        if student_profile and application.student_id == student_profile.id:
            if application.status not in (Application.Status.DRAFT, Application.Status.RETURNED):
                raise ValidationError("Yuborilgan anketa tahrirlanmaydi.")
        elif request.user.role in DOCUMENT_EDIT_ROLES:
            if application.status != Application.Status.IN_REVIEW:
                raise ValidationError("Faqat ko'rib chiqilayotgan anketa hujjatlari o'chiriladi.")
        else:
            raise PermissionDenied("Ushbu amal uchun ruxsatingiz yo'q.")

        document.file.delete(save=False)
        document.delete()
        audit_log(request.user, "delete_document", "AchievementDocument", document.pk)
        return Response(status=status.HTTP_204_NO_CONTENT)


# --- Review (operator / admin) --------------------------------------------


class ReviewQueueView(ScopeFilterMixin, ListAPIView):
    serializer_class = ReviewQueueSerializer
    permission_classes = [HasRole(*STAFF_ROLES)]
    texnikum_field = "student__texnikum_id"

    def get_queryset(self):
        qs = self.get_scoped_queryset(
            Application.objects.exclude(status=Application.Status.DRAFT)
            .select_related("student", "student__texnikum")
            .annotate(documents_count=Count("achievements__documents", distinct=True))
        )
        status_param = self.request.query_params.get("status")
        if status_param:
            qs = qs.filter(status=status_param)
        q = self.request.query_params.get("q")
        if q:
            qs = qs.filter(student__last_name__icontains=q)
        return qs


class ReviewApplicationDetailView(ScopeFilterMixin, APIView):
    permission_classes = [HasRole(*STAFF_ROLES)]
    texnikum_field = "student__texnikum_id"

    def get(self, request, application_id):
        qs = self.get_scoped_queryset(Application.objects.select_related("student", "student__texnikum"))
        application = get_object_or_404(qs, pk=application_id)
        return Response(ApplicationSerializer(application).data)


class AchievementReviewNoteView(ScopeFilterMixin, APIView):
    """Reviewer-only per-achievement note (never the student's own note) —
    lets a reviewer flag exactly which achievement needs correction instead
    of one blob comment for the whole application."""

    permission_classes = [HasRole(*DOCUMENT_EDIT_ROLES)]
    texnikum_field = "application__student__texnikum_id"

    def patch(self, request, achievement_id):
        qs = self.get_scoped_queryset(Achievement.objects.select_related("application__student"))
        achievement = get_object_or_404(qs, pk=achievement_id)
        try:
            services.set_achievement_review_note(achievement, request.user, request.data.get("review_note", ""))
        except TransitionError as exc:
            raise ValidationError(str(exc)) from exc
        return Response(AchievementSerializer(achievement).data)


class StaffDocumentUploadView(ScopeFilterMixin, APIView):
    """Lets a reviewer add a replacement/extra proof PDF while an application
    is IN_REVIEW — the counterpart to DocumentDeleteView's staff branch."""

    permission_classes = [HasRole(*DOCUMENT_EDIT_ROLES)]
    parser_classes = [MultiPartParser]
    texnikum_field = "application__student__texnikum_id"

    def post(self, request, achievement_id):
        qs = self.get_scoped_queryset(Achievement.objects.select_related("application__student"))
        achievement = get_object_or_404(qs, pk=achievement_id)
        if achievement.application.status != Application.Status.IN_REVIEW:
            raise ValidationError("Faqat ko'rib chiqilayotgan anketaga hujjat qo'shish mumkin.")

        file = request.FILES.get("file")
        if not file:
            raise ValidationError("Fayl talab qilinadi.")

        size, sha256 = validate_upload(file, achievement.documents.count())
        document = AchievementDocument.objects.create(
            achievement=achievement, file=file, original_name=file.name, size_bytes=size, sha256=sha256
        )
        audit_log(request.user, "staff_upload_document", "AchievementDocument", document.pk)
        return Response(AchievementDocumentSerializer(document).data, status=status.HTTP_201_CREATED)


class BaseReviewActionView(ScopeFilterMixin, APIView):
    permission_classes = [HasRole(*TEXNIKUM_STAFF_ROLES)]
    texnikum_field = "student__texnikum_id"

    def get_application(self, request, application_id) -> Application:
        qs = self.get_scoped_queryset(Application.objects.all())
        return get_object_or_404(qs, pk=application_id)


class TakeView(BaseReviewActionView):
    def post(self, request, application_id):
        application = self.get_application(request, application_id)
        try:
            services.take(application, request.user)
        except TransitionError as exc:
            raise ValidationError(str(exc)) from exc
        return Response(ApplicationSerializer(application).data)


class ApproveView(BaseReviewActionView):
    def post(self, request, application_id):
        application = self.get_application(request, application_id)
        serializer = ReviewActionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            application, record = services.approve(application, request.user, serializer.validated_data["comment"])
        except TransitionError as exc:
            raise ValidationError(str(exc)) from exc
        data = ApplicationSerializer(application).data
        data["gifted_record_id"] = record.pk
        return Response(data)


class RejectView(BaseReviewActionView):
    def post(self, request, application_id):
        application = self.get_application(request, application_id)
        serializer = ReviewActionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            services.reject(application, request.user, serializer.validated_data["comment"])
        except TransitionError as exc:
            raise ValidationError(str(exc)) from exc
        return Response(ApplicationSerializer(application).data)


class ReturnView(BaseReviewActionView):
    def post(self, request, application_id):
        application = self.get_application(request, application_id)
        serializer = ReviewActionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            services.return_application(application, request.user, serializer.validated_data["comment"])
        except TransitionError as exc:
            raise ValidationError(str(exc)) from exc
        return Response(ApplicationSerializer(application).data)


class ReverseApprovalView(BaseReviewActionView):
    permission_classes = [HasRole(User.Role.TEXNIKUM_ADMIN, User.Role.AGENCY_ADMIN, User.Role.SUPERADMIN)]

    def post(self, request, application_id):
        application = self.get_application(request, application_id)
        try:
            services.reverse_approval(application, request.user)
        except TransitionError as exc:
            raise ValidationError(str(exc)) from exc
        return Response(ApplicationSerializer(application).data)
