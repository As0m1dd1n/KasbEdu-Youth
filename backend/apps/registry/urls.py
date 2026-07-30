from django.urls import path

from apps.registry import views

urlpatterns = [
    path("registry/records/", views.RegistryListView.as_view()),
    path(
        "registry/records/<int:record_id>/achievements/<int:achievement_id>/",
        views.RegistryRowSaveView.as_view(),
    ),
    path("registry/lock/", views.RegistryLockView.as_view()),
    path("registry/unlock/", views.RegistryUnlockView.as_view()),
]
