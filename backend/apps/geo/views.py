from rest_framework.generics import ListAPIView
from rest_framework.pagination import PageNumberPagination

from apps.geo.models import District, Mahalla, Region, Texnikum
from apps.geo.serializers import (
    DistrictSerializer,
    MahallaSerializer,
    RegionSerializer,
    TexnikumSerializer,
)


class NoPagination(PageNumberPagination):
    page_size = None


class RegionListView(ListAPIView):
    queryset = Region.objects.filter(is_active=True)
    serializer_class = RegionSerializer
    pagination_class = NoPagination


class DistrictListView(ListAPIView):
    serializer_class = DistrictSerializer
    pagination_class = NoPagination

    def get_queryset(self):
        qs = District.objects.filter(is_active=True)
        region_id = self.request.query_params.get("region")
        if region_id:
            qs = qs.filter(region_id=region_id)
        return qs


class MahallaListView(ListAPIView):
    serializer_class = MahallaSerializer
    pagination_class = NoPagination

    def get_queryset(self):
        qs = Mahalla.objects.filter(is_active=True)
        district_id = self.request.query_params.get("district")
        if district_id:
            qs = qs.filter(district_id=district_id)
        return qs


class TexnikumListView(ListAPIView):
    serializer_class = TexnikumSerializer
    pagination_class = NoPagination

    def get_queryset(self):
        qs = Texnikum.objects.filter(is_active=True)
        district_id = self.request.query_params.get("district")
        if district_id:
            qs = qs.filter(district_id=district_id)
        return qs
