from django.urls import path

from apps.reports import views

urlpatterns = [
    path("reports/summary/", views.SummaryView.as_view()),
    path("reports/matrix/", views.MatrixView.as_view()),
    path("reports/levels/", views.LevelsView.as_view()),
    path("reports/dynamics/", views.DynamicsView.as_view()),
    path("reports/directory-stats/", views.DirectoryStatsView.as_view()),
    path("reports/export/", views.ExportCreateView.as_view()),
    path("reports/export/<int:export_id>/", views.ExportStatusView.as_view()),
    path("reports/export/<int:export_id>/download/", views.ExportDownloadView.as_view()),
]
