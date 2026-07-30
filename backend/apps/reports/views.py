from datetime import datetime

from django.http import FileResponse
from django.shortcuts import get_object_or_404
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import STAFF_ROLES, HasRole
from apps.reports import services
from apps.reports.models import ReportExport
from apps.reports.scope import resolve_scope
from apps.reports.tasks import export_report_task

CURRENT_YEAR = datetime.now().year


class SummaryView(APIView):
    permission_classes = [HasRole(*STAFF_ROLES)]

    def get(self, request):
        level, scope_id = resolve_scope(request.user, request.query_params.get("level"), request.query_params.get("scope_id"))
        year = int(request.query_params.get("year", CURRENT_YEAR))
        return Response(services.summary(level, scope_id, year))


class MatrixView(APIView):
    permission_classes = [HasRole(*STAFF_ROLES)]

    def get(self, request):
        level, scope_id = resolve_scope(request.user, request.query_params.get("level"), request.query_params.get("scope_id"))
        year = int(request.query_params.get("year", CURRENT_YEAR))
        return Response(services.matrix(level, scope_id, year))


class LevelsView(APIView):
    permission_classes = [HasRole(*STAFF_ROLES)]

    def get(self, request):
        level, scope_id = resolve_scope(request.user, request.query_params.get("level"), request.query_params.get("scope_id"))
        year = int(request.query_params.get("year", CURRENT_YEAR))
        return Response(services.levels_report(level, scope_id, year))


class DynamicsView(APIView):
    permission_classes = [HasRole(*STAFF_ROLES)]

    def get(self, request):
        level, scope_id = resolve_scope(request.user, request.query_params.get("level"), request.query_params.get("scope_id"))
        years_param = request.query_params.get("years")
        if years_param:
            years = [int(y) for y in years_param.split(",")]
        else:
            years = [CURRENT_YEAR - 1, CURRENT_YEAR]
        return Response(services.dynamics(level, scope_id, years))


class DirectoryStatsView(APIView):
    permission_classes = [HasRole(*STAFF_ROLES)]

    def get(self, request):
        level, scope_id = resolve_scope(request.user, request.query_params.get("level"), request.query_params.get("scope_id"))
        return Response(services.directory_stats(level, scope_id))


class ExportCreateView(APIView):
    permission_classes = [HasRole(*STAFF_ROLES)]

    def post(self, request):
        report_type = request.data.get("type", "").upper()
        if report_type not in ReportExport.ReportType.values:
            raise ValidationError({"type": "SUMMARY, MATRIX yoki LEVELS bo'lishi kerak."})

        level, scope_id = resolve_scope(request.user, request.data.get("level"), request.data.get("scope_id"))
        year = int(request.data.get("year", CURRENT_YEAR))

        export = ReportExport.objects.create(
            requested_by=request.user, report_type=report_type, level=level, scope_id=scope_id, academic_year=year
        )
        export_report_task.delay(export.pk)
        return Response({"id": export.pk, "status": export.status}, status=202)


class ExportStatusView(APIView):
    permission_classes = [HasRole(*STAFF_ROLES)]

    def get(self, request, export_id):
        export = get_object_or_404(ReportExport, pk=export_id, requested_by=request.user)
        data = {"id": export.pk, "status": export.status}
        return Response(data)


class ExportDownloadView(APIView):
    permission_classes = [HasRole(*STAFF_ROLES)]

    def get(self, request, export_id):
        export = get_object_or_404(ReportExport, pk=export_id, requested_by=request.user, status=ReportExport.Status.DONE)
        return FileResponse(export.file.open("rb"), as_attachment=True, filename=export.file.name.split("/")[-1])
