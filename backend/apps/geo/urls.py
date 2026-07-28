from django.urls import path

from apps.geo import views

urlpatterns = [
    path("geo/regions/", views.RegionListView.as_view()),
    path("geo/districts/", views.DistrictListView.as_view()),
    path("geo/mahallas/", views.MahallaListView.as_view()),
    path("texnikums/", views.TexnikumListView.as_view()),
]
