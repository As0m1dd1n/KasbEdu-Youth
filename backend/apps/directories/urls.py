from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.directories import views

router = DefaultRouter()
router.register("admin/directories/directions", views.AdminDirectionViewSet, basename="admin-direction")
router.register("admin/directories/fields", views.AdminFieldViewSet, basename="admin-field")
router.register("admin/directories/certificates", views.AdminCertificateViewSet, basename="admin-certificate")
router.register("admin/directories/levels", views.AdminLevelViewSet, basename="admin-level")
router.register("admin/directories/results", views.AdminResultViewSet, basename="admin-result")

urlpatterns = [
    path("directories/directions/", views.DirectionListView.as_view()),
    path("directories/levels/", views.LevelListView.as_view()),
    path("directories/results/", views.ResultListView.as_view()),
    path("", include(router.urls)),
]
