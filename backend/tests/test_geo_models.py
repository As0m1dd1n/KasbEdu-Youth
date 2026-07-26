import pytest
from django.db import IntegrityError

from tests.factories import RegionFactory, TexnikumFactory

pytestmark = pytest.mark.django_db


def test_texnikum_str_prefers_short_name():
    texnikum = TexnikumFactory(name="Long Official Name", short_name="Short")
    assert str(texnikum) == "Short"


def test_texnikum_str_falls_back_to_name():
    texnikum = TexnikumFactory(name="Long Official Name", short_name="")
    assert str(texnikum) == "Long Official Name"


def test_region_soato_code_unique():
    RegionFactory(soato_code="170001")
    with pytest.raises(IntegrityError):
        RegionFactory(soato_code="170001")
