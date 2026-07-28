import io

from celery import shared_task
from django.core.files.base import ContentFile
from django.utils import timezone


@shared_task
def export_report_task(export_id: int) -> None:
    from apps.reports import services, xlsx
    from apps.reports.models import ReportExport

    export = ReportExport.objects.get(pk=export_id)
    try:
        if export.report_type == ReportExport.ReportType.SUMMARY:
            data = services.summary(export.level, export.scope_id, export.academic_year)
            workbook = xlsx.build_summary_workbook(data)
        elif export.report_type == ReportExport.ReportType.MATRIX:
            data = services.matrix(export.level, export.scope_id, export.academic_year)
            workbook = xlsx.build_matrix_workbook(data)
        else:
            data = services.levels_report(export.level, export.scope_id, export.academic_year)
            workbook = xlsx.build_levels_workbook(data)

        buf = io.BytesIO()
        workbook.save(buf)
        export.file.save(
            f"{export.report_type.lower()}-{export.academic_year}.xlsx",
            ContentFile(buf.getvalue()),
            save=False,
        )
        export.status = ReportExport.Status.DONE
        export.finished_at = timezone.now()
        export.save()
    except Exception:
        export.status = ReportExport.Status.FAILED
        export.finished_at = timezone.now()
        export.save()
        raise
