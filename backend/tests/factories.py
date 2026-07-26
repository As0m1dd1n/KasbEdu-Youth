import factory
import factory.django

from apps.accounts.models import User
from apps.geo.models import District, Region, Texnikum


class RegionFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = Region

    name = factory.Sequence(lambda n: f"Region {n}")
    soato_code = factory.Sequence(lambda n: f"17{n:05d}")


class DistrictFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = District

    region = factory.SubFactory(RegionFactory)
    name = factory.Sequence(lambda n: f"District {n}")
    soato_code = factory.Sequence(lambda n: f"18{n:05d}")


class TexnikumFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = Texnikum

    district = factory.SubFactory(DistrictFactory)
    name = factory.Sequence(lambda n: f"Texnikum {n}")
    code = factory.Sequence(lambda n: f"TXN{n:04d}")


class UserFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = User

    login = factory.Sequence(lambda n: f"user{n}")
    role = User.Role.STUDENT
    must_change_password = False

    @factory.post_generation
    def password(self, create, extracted, **kwargs):
        self.set_password(extracted or "InitialPass123")
        if create:
            self.save()
