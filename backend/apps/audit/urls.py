from django.urls import path

from apps.audit import views

urlpatterns = [
    path("admin/audit/", views.AuditLogListView.as_view()),
]
