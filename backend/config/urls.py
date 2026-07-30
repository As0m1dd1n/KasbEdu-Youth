from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/", include("apps.accounts.urls")),
    path("api/v1/", include("apps.geo.urls")),
    path("api/v1/", include("apps.directories.urls")),
    path("api/v1/", include("apps.applications.urls")),
    path("api/v1/", include("apps.registry.urls")),
    path("api/v1/", include("apps.reports.urls")),
    path("api/v1/", include("apps.students.urls")),
    path("api/v1/", include("apps.audit.urls")),
]
