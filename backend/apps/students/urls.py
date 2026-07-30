from django.urls import path

from apps.students import views

urlpatterns = [
    path("admin/import/students/", views.ImportStudentsView.as_view()),
    path("admin/import/batches/", views.ImportBatchListView.as_view()),
]
