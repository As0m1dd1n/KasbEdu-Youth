"""Seed data from SPEC.md §8. Two open questions (§12) are resolved with the
reversible defaults already used by the frontend: a 12th placeholder direction
("Boshqa yo'nalish") since the concept doc names only 11, and "Musiqa" (not
"Ashula va raqs") for San'at. Revisit if the Agency answers differently.
"""

from django.db import migrations
from django.utils.text import slugify

DIRECTIONS = [
    ("Kasbiy tanlovlar", [
        "G'isht terish (Bricklaying)", "Beton ishlari", "Duradgorlik (Carpentry)",
        "Elektr montaji", "Santexnika va isitish", "Plitka terish (Wall and Floor Tiling)",
        "Suvoqchilik va bezak ishlari", "Payvandlash (Welding)", "CNC frezalash va tokarlik",
        "Mexatronika", "Sanoat robototexnikasi", "Elektronika", "Avtomatlashtirish",
        "Sartaroshlik (Hairdressing)", "Go'zallik terapevti (Beauty Therapy)", "Oshpazlik (Cooking)",
        "Qandolatchilik (Pâtisserie and Confectionery)", "Mehmonxona xizmati",
        "Parvarish va ijtimoiy xizmatlar", "Avtomobil texnologiyasi (Car Technology)",
        "Aviatsiya texnik xizmatlari", "Logistika va yuk tashish",
    ]),
    ("Fan-ta'lim", ["Yosh tadqiqotchilar", "Yosh olimlar", "Xorijiy tillar", "Ilmiy unvon sohiblari"]),
    ("Startaplar", [
        "Xalqaro startap tanlovi g'oliblari",
        "Respublika/mahalliy startap tanlovi g'oliblari",
        "Kasbiy ta'lim agentligi startap tanlovi g'oliblari",
    ]),
    ("San'at", ["Musiqa", "Tasviriy va amaliy san'at", "Kinematografiya"]),
    ("Sport", [
        "Boks", "Kikboks", "Shaxmat", "Voleybol", "Yengil atletika", "Tennis", "Kurash",
        "Karate", "Kibersport", "Taekwondo", "Suzish", "Ot sporti", "Gimnastika",
        "Og'ir atletika", "Dzyudo", "Sambo", "Muaytay", "MMA", "O'zbek jang san'ati",
    ]),
    ("Ay-Ti va innovatsiya", [
        "Bir million dasturchi", "Innovatsion ixtirolar mualliflari", "Veb-texnologiyalar",
        "Dasturiy yechimlar (Software Applications)", "Mobil ilovalar yaratish",
        "Kiberxavfsizlik", "IT Network Systems Administration", "Bulutli texnologiyalar",
    ]),
    ("Kitobxonlik va intellektual o'yinlar", [
        "Kitobxonlik", "Ijodiy va intellektual tanlovlar g'oliblari", "Yosh ijodkorlar",
    ]),
    ("Dizayn va arxitektura", [
        "Landshaft va veb dasturlash", "Grafik va libos dizaynerlari", "Yosh arxitektorlar",
    ]),
    ("Harbiy tayyorgarlik", [
        "Shunqorlar", "Yosh chegarachilar", "Yosh qutqaruvchilar", "Boshqa",
    ]),
    ("Jamoatchilik va yetakchilik", ["Volontyorlar", "NNTlar va klublarning faol a'zolari"]),
    ("Jurnalistika va multimedia", [
        "Foydali internet kontent yaratuvchilari", "Yosh animator", "Illustratorlar",
    ]),
    ("Boshqa yo'nalish", ["Aniqlanmoqda"]),
]

LEVELS = [
    "Mahalliy", "Hududiy", "Respublika", "Xalqaro", "Osiyo", "Jahon", "Olimpiyada", "Paralimpiyada",
]

RESULTS = ["Gran-pri", "1-o'rin", "2-o'rin", "3-o'rin", "Faol ishtirokchi"]


def seed(apps, schema_editor):
    Direction = apps.get_model("directories", "Direction")
    Field = apps.get_model("directories", "Field")
    Level = apps.get_model("directories", "Level")
    Result = apps.get_model("directories", "Result")

    for order, (name, spheres) in enumerate(DIRECTIONS):
        direction = Direction.objects.create(code=slugify(name), name_uz=name, sort_order=order)
        for field_order, sphere in enumerate(spheres):
            Field.objects.create(
                direction=direction, code=slugify(sphere), name_uz=sphere, sort_order=field_order
            )

    for order, name in enumerate(LEVELS):
        Level.objects.create(code=slugify(name), name_uz=name, sort_order=order)

    for order, name in enumerate(RESULTS):
        Result.objects.create(code=slugify(name), name_uz=name, sort_order=order)


def unseed(apps, schema_editor):
    apps.get_model("directories", "Field").objects.all().delete()
    apps.get_model("directories", "Direction").objects.all().delete()
    apps.get_model("directories", "Level").objects.all().delete()
    apps.get_model("directories", "Result").objects.all().delete()


class Migration(migrations.Migration):
    dependencies = [("directories", "0001_initial")]
    operations = [migrations.RunPython(seed, unseed)]
