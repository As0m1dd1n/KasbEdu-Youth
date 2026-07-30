from rest_framework.generics import ListAPIView
from rest_framework.parsers import MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import NATIONAL_ROLES, HasRole
from apps.audit.services import log as audit_log
from apps.students.models import ImportBatch
from apps.students.serializers import ImportBatchSerializer
from apps.students.services import run_import
from apps.students.sources import XlsxStudentSource


class ImportStudentsView(APIView):
    permission_classes = [HasRole(*NATIONAL_ROLES)]
    parser_classes = [MultiPartParser]

    def post(self, request):
        file = request.FILES.get("file")
        if not file:
            return Response({"detail": "Fayl talab qilinadi."}, status=400)

        source = XlsxStudentSource(file)
        batch, credentials = run_import(source, triggered_by=request.user)
        audit_log(
            request.user,
            "import_students",
            "ImportBatch",
            batch.pk,
            {"rows_total": batch.rows_total, "rows_created": batch.rows_created, "rows_failed": batch.rows_failed},
        )
        return Response(
            {"batch": ImportBatchSerializer(batch).data, "credentials": credentials},
            status=201,
        )


class ImportBatchListView(ListAPIView):
    queryset = ImportBatch.objects.all()
    serializer_class = ImportBatchSerializer
    permission_classes = [HasRole(*NATIONAL_ROLES)]
