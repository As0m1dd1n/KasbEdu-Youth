"""Extends the SPEC.md §8 seed with a 3rd directory tier — Certificate,
FK'd to Field — for sohalar that have real named exams, ranks or
qualification tiers (rule 1: directories are DB rows, not enums; rule 2:
never hard-delete, only deactivate).

Not every soha gets this tier — only the ones with a genuine, real-world
credential (language exams, IT certifications, sport ranks, trade
qualification tiers, a couple of design tools). The rest stay leaves, graded
only by Level/Result as before. See SPEC.md §4.3/§8 for the write-up.

"Xorijiy tillar" (the single umbrella soha for all foreign languages) is
deactivated rather than deleted — it may already be referenced by an
Achievement row — and replaced by one Field per language, each carrying its
own certificates, matching the depth the Agency asked for
(Fan-ta'lim -> Ingliz tili -> IELTS/CEFR/TOEFL...).
"""

from django.db import migrations
from django.db.models import Max
from django.utils.text import slugify

LANGUAGE_FIELDS = [
    ("Ingliz tili", [
        "IELTS", "TOEFL iBT", "Cambridge English: A2 Key (KET)", "Cambridge English: B1 Preliminary (PET)",
        "Cambridge English: B2 First (FCE)", "Cambridge English: C1 Advanced (CAE)",
        "Cambridge English: C2 Proficiency (CPE)", "Duolingo English Test", "Linguaskill",
    ]),
    ("Rus tili", [
        "Elementar daraja (A1)", "Bazaviy daraja (A2)", "TRKI-1 (B1)", "TRKI-2 (B2)", "TRKI-3 (C1)", "TRKI-4 (C2)",
    ]),
    ("Nemis tili", [
        "Goethe-Zertifikat A1", "Goethe-Zertifikat A2", "Goethe-Zertifikat B1", "Goethe-Zertifikat B2",
        "Goethe-Zertifikat C1", "Goethe-Zertifikat C2 (GDS)", "TestDaF", "ÖSD sertifikati",
    ]),
    ("Fransuz tili", ["DELF A1", "DELF A2", "DELF B1", "DELF B2", "DALF C1", "DALF C2", "TCF", "TEF"]),
    ("Xitoy tili", ["HSK 1", "HSK 2", "HSK 3", "HSK 4", "HSK 5", "HSK 6", "HSKK (og'zaki)"]),
    ("Arab tili", ["Arab tili — A1", "Arab tili — A2", "Arab tili — B1", "Arab tili — B2", "Arab tili — C1", "Arab tili — C2"]),
    ("Turk tili", ["TÖMER A1", "TÖMER A2", "TÖMER B1", "TÖMER B2", "TÖMER C1", "TÖMER C2"]),
    ("Koreys tili", [
        "TOPIK I — 1-daraja", "TOPIK I — 2-daraja", "TOPIK II — 3-daraja",
        "TOPIK II — 4-daraja", "TOPIK II — 5-daraja", "TOPIK II — 6-daraja",
    ]),
    ("Yapon tili", ["JLPT N5", "JLPT N4", "JLPT N3", "JLPT N2", "JLPT N1"]),
    ("Ispan tili", ["DELE A1", "DELE A2", "DELE B1", "DELE B2", "DELE C1", "DELE C2"]),
]

# direction_code -> {field_code: [certificate names]}
FIELD_CERTIFICATES = {
    "ay-ti-va-innovatsiya": {
        "veb-texnologiyalar": [
            "freeCodeCamp — Responsive Web Design",
            "freeCodeCamp — JavaScript Algorithms and Data Structures",
            "Meta Front-End Developer Certificate",
        ],
        "dasturiy-yechimlar-software-applications": [
            "Oracle Certified Associate — Java", "Python Institute PCEP", "Python Institute PCAP",
        ],
        "mobil-ilovalar-yaratish": ["Meta Android Developer Certificate", "Google Associate Android Developer"],
        "kiberxavfsizlik": ["CompTIA Security+", "Certified Ethical Hacker (CEH)", "Google Cybersecurity Certificate"],
        "it-network-systems-administration": ["Cisco CCNA", "CompTIA Network+", "CompTIA A+"],
        "bulutli-texnologiyalar": [
            "AWS Certified Cloud Practitioner", "Microsoft Certified: Azure Fundamentals (AZ-900)",
            "Google Cloud Digital Leader",
        ],
        "bir-million-dasturchi": [
            "Bir million dasturchi — bazaviy kurs sertifikati", "Bir million dasturchi — ilg'or kurs sertifikati",
        ],
    },
    "dizayn-va-arxitektura": {
        "grafik-va-libos-dizaynerlari": [
            "Adobe Certified Professional — Photoshop", "Adobe Certified Professional — Illustrator",
            "Autodesk Certified User — AutoCAD",
        ],
        "yosh-arxitektorlar": ["Autodesk Certified User — AutoCAD", "Autodesk Certified Professional — Revit"],
    },
}

# Applied to every Field under these directions (rule: same real-world
# ranking system regardless of which sport/trade it is).
SPORT_RANKS = [
    "III toifa", "II toifa", "I toifa", "Sport ustaligiga nomzod", "Sport ustasi", "Xalqaro toifadagi sport ustasi",
]
TRADE_TIERS = ["2-toifali mutaxassis", "3-toifali mutaxassis", "4-toifali mutaxassis", "5-toifali mutaxassis", "6-toifali mutaxassis"]
DIRECTIONS_WITH_UNIFORM_CERTS = {
    "sport": SPORT_RANKS,
    "kasbiy-tanlovlar": TRADE_TIERS,
}


def seed(apps, schema_editor):
    Direction = apps.get_model("directories", "Direction")
    Field = apps.get_model("directories", "Field")
    Certificate = apps.get_model("directories", "Certificate")

    def add_certs(field, names):
        for order, name in enumerate(names):
            Certificate.objects.create(field=field, code=slugify(name), name_uz=name, sort_order=order)

    fan_talim = Direction.objects.get(code="fan-talim")
    fan_talim.fields.filter(code="xorijiy-tillar").update(is_active=False)
    base_order = fan_talim.fields.aggregate(models_max=Max("sort_order"))["models_max"] or 0
    for order, (name, certs) in enumerate(LANGUAGE_FIELDS, start=base_order + 1):
        field = Field.objects.create(direction=fan_talim, code=slugify(name), name_uz=name, sort_order=order)
        add_certs(field, certs)

    for direction_code, fields in FIELD_CERTIFICATES.items():
        direction = Direction.objects.get(code=direction_code)
        for field_code, certs in fields.items():
            field = direction.fields.get(code=field_code)
            add_certs(field, certs)

    for direction_code, ranks in DIRECTIONS_WITH_UNIFORM_CERTS.items():
        direction = Direction.objects.get(code=direction_code)
        for field in direction.fields.all():
            add_certs(field, ranks)


def unseed(apps, schema_editor):
    Direction = apps.get_model("directories", "Direction")
    Certificate = apps.get_model("directories", "Certificate")
    Field = apps.get_model("directories", "Field")

    Certificate.objects.all().delete()
    fan_talim = Direction.objects.get(code="fan-talim")
    language_codes = [slugify(name) for name, _ in LANGUAGE_FIELDS]
    Field.objects.filter(direction=fan_talim, code__in=language_codes).delete()
    fan_talim.fields.filter(code="xorijiy-tillar").update(is_active=True)


class Migration(migrations.Migration):
    dependencies = [("directories", "0003_certificate")]
    operations = [migrations.RunPython(seed, unseed)]
