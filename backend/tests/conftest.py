import pytest
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.directories.models import Direction, Field, Level, Result
from apps.geo.models import District, Region, Texnikum
from apps.students.models import StudentProfile


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def geo(db):
    region = Region.objects.create(name="Test viloyati", soato_code="TST1")
    district = District.objects.create(region=region, name="Test tumani", soato_code="TST101")
    texnikum = Texnikum.objects.create(district=district, name="Test texnikumi", code="TST-TX-1")

    region2 = Region.objects.create(name="Boshqa viloyat", soato_code="TST2")
    district2 = District.objects.create(region=region2, name="Boshqa tumani", soato_code="TST201")
    texnikum2 = Texnikum.objects.create(district=district2, name="Boshqa texnikum", code="TST-TX-2")

    return {
        "region": region,
        "district": district,
        "texnikum": texnikum,
        "region2": region2,
        "district2": district2,
        "texnikum2": texnikum2,
    }


@pytest.fixture
def directories(db):
    direction = Direction.objects.create(code="test-sport", name_uz="Sport", sort_order=100)
    field = Field.objects.create(direction=direction, code="test-boks", name_uz="Boks", sort_order=0)
    level = Level.objects.create(code="test-respublika", name_uz="Respublika", sort_order=102)
    result = Result.objects.create(code="test-1-orin", name_uz="1-o'rin", sort_order=101)
    return {"direction": direction, "field": field, "level": level, "result": result}


@pytest.fixture
def student_user(db, geo):
    user = User.objects.create_user(
        login="STU-TEST-1",
        password="InitialPass1",
        role=User.Role.STUDENT,
        texnikum=geo["texnikum"],
        must_change_password=False,
    )
    StudentProfile.objects.create(
        user=user,
        external_id="STU-TEST-1",
        last_name="Testov",
        first_name="Ali",
        texnikum=geo["texnikum"],
        course=1,
        region=geo["region"],
        district=geo["district"],
        phone="+998900000001",
    )
    return user


@pytest.fixture
def operator_user(db, geo):
    return User.objects.create_user(
        login="op-test-1",
        password="OperPass1",
        role=User.Role.TEXNIKUM_OPERATOR,
        texnikum=geo["texnikum"],
        must_change_password=False,
    )


@pytest.fixture
def other_texnikum_operator(db, geo):
    return User.objects.create_user(
        login="op-test-2",
        password="OperPass1",
        role=User.Role.TEXNIKUM_OPERATOR,
        texnikum=geo["texnikum2"],
        must_change_password=False,
    )


@pytest.fixture
def superadmin_user(db):
    return User.objects.create_user(
        login="super-test-1",
        password="SuperPass1",
        role=User.Role.SUPERADMIN,
        must_change_password=False,
    )


def auth(api_client: APIClient, user: User) -> APIClient:
    api_client.force_authenticate(user=user)
    return api_client
