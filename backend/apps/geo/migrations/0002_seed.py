"""Minimal seed: all 14 regions, one representative district (+ a second in a
few regions for scope-isolation testing) and one or two texnikums each.

This is NOT the official SOATO import (SPEC.md §9 calls that out as a separate,
larger piece of future work) — just enough real, correctly-named geography for
the cascading selects and role-scope tests to mean something.
"""

from django.db import migrations

# name, soato_code
REGIONS = [
    ("Toshkent shahri", "1700000"),
    ("Toshkent viloyati", "1600000"),
    ("Andijon viloyati", "3000000"),
    ("Farg'ona viloyati", "3300000"),
    ("Namangan viloyati", "3500000"),
    ("Sirdaryo viloyati", "2200000"),
    ("Jizzax viloyati", "2500000"),
    ("Samarqand viloyati", "3600000"),
    ("Buxoro viloyati", "0600000"),
    ("Navoiy viloyati", "1200000"),
    ("Qashqadaryo viloyati", "1000000"),
    ("Surxondaryo viloyati", "2600000"),
    ("Xorazm viloyati", "1400000"),
    ("Qoraqalpog'iston Respublikasi", "9100000"),
]

# region_soato -> extra (district_name, [texnikum names])
EXTRA_DISTRICTS = {
    "1700000": [("Yunusobod tumani", ["Yunusobod kasb-hunar texnikumi", "IT texnikumi"])],
    "3600000": [("Registon tumani", ["Registon kasb-hunar texnikumi"])],
}


def seed(apps, schema_editor):
    Region = apps.get_model("geo", "Region")
    District = apps.get_model("geo", "District")
    Texnikum = apps.get_model("geo", "Texnikum")

    for name, soato in REGIONS:
        region = Region.objects.create(name=name, soato_code=soato)

        district = District.objects.create(
            region=region, name=f"{name} markaziy tumani", soato_code=f"{soato}01"
        )
        Texnikum.objects.create(
            district=district, name=f"{name} kasb-hunar texnikumi",
            short_name="KHT-1", code=f"TX-{soato}-01",
        )

        for i, (dname, texnikums) in enumerate(EXTRA_DISTRICTS.get(soato, []), start=2):
            extra_district = District.objects.create(
                region=region, name=dname, soato_code=f"{soato}{i:02d}"
            )
            for j, tname in enumerate(texnikums, start=1):
                Texnikum.objects.create(
                    district=extra_district, name=tname,
                    short_name=f"KHT-{i}{j}", code=f"TX-{soato}-{i}{j}",
                )


def unseed(apps, schema_editor):
    apps.get_model("geo", "Texnikum").objects.all().delete()
    apps.get_model("geo", "District").objects.all().delete()
    apps.get_model("geo", "Region").objects.all().delete()


class Migration(migrations.Migration):
    dependencies = [("geo", "0001_initial")]
    operations = [migrations.RunPython(seed, unseed)]
