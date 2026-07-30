from rest_framework import serializers

from apps.geo.models import District, Mahalla, Region, Texnikum


class RegionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Region
        fields = ["id", "name", "soato_code"]


class DistrictSerializer(serializers.ModelSerializer):
    class Meta:
        model = District
        fields = ["id", "name", "soato_code", "region"]


class MahallaSerializer(serializers.ModelSerializer):
    class Meta:
        model = Mahalla
        fields = ["id", "name", "district"]


class TexnikumSerializer(serializers.ModelSerializer):
    class Meta:
        model = Texnikum
        fields = ["id", "name", "short_name", "code", "district"]
