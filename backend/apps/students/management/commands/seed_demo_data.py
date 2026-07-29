import random

from django.conf import settings
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.accounts.models import User
from apps.applications import services as application_services
from apps.applications.documents import validate_upload
from apps.applications.models import Achievement, AchievementDocument, Application
from apps.directories.models import Direction, Level, Result
from apps.geo.models import Texnikum
from apps.registry.models import GiftedRecord
from apps.students.models import StudentProfile

STUDENT_PASSWORD = "Talaba#2026"  # noqa: S105 — shared dev-only demo password, printed to the operator running this command
OPERATOR_PASSWORD = "Operator#2026"  # noqa: S105

STUDENTS_PER_TEXNIKUM = 10
DEMO_EXTERNAL_ID_PREFIX = "STU-DEMO-"
DEMO_OPERATOR_LOGIN_PREFIX = "operator-demo-"

# One texnikum per region, so the region/texnikum breakdowns in the
# dashboard actually have something to compare.
TEXNIKUM_CODES = [
    "TX-1700000-22",  # IT texnikumi — Toshkent shahri
    "TX-3000000-01",  # Andijon
    "TX-3300000-01",  # Farg'ona
    "TX-3600000-01",  # Samarqand
    "TX-0600000-01",  # Buxoro
]

MALE_FIRST_NAMES = [
    "Alisher",
    "Bobur",
    "Sardor",
    "Jahongir",
    "Diyorbek",
    "Sherali",
    "Otabek",
    "Islomjon",
    "Farrux",
    "Rustam",
    "Davron",
    "Ilhom",
    "Bekzod",
    "Shohruh",
    "Ozodbek",
    "Nodirbek",
    "Jasurbek",
    "Ulug'bek",
    "Akmal",
    "Sanjar",
]
FEMALE_FIRST_NAMES = [
    "Dilnoza",
    "Madina",
    "Zarina",
    "Gulnoza",
    "Shahnoza",
    "Nilufar",
    "Sevinch",
    "Malika",
    "Feruza",
    "Kamola",
    "Dildora",
    "Munisa",
    "Sarvinoz",
    "Ziyoda",
    "Sabina",
    "Nigora",
    "Gavhar",
    "Latofat",
    "Umida",
    "Yulduz",
]
SURNAME_BASES = [
    "Karim",
    "Yusup",
    "Anvar",
    "Sodiq",
    "Rustam",
    "Bekzod",
    "Davron",
    "Sherzod",
    "Otabek",
    "Jasur",
    "Baxtiyor",
    "Nodir",
    "Sardor",
    "Ulug'bek",
    "Farrux",
    "Aziz",
    "Shavkat",
    "Islom",
    "Diyor",
    "Elyor",
]
SPECIALTIES = [
    "Dasturiy injiniring",
    "Elektr montaji",
    "Iqtisodiyot",
    "Turizm",
    "Qandolatchilik",
    "Avtomexanika",
    "Hisob va audit",
    "Bank ishi",
    "Tikuvchilik ishlab chiqarish",
    "Qurilish",
]

LEVEL_WEIGHTS = {
    "mahalliy": 40,
    "hududiy": 30,
    "respublika": 15,
    "xalqaro": 8,
    "osiyo": 3,
    "jahon": 2,
    "olimpiyada": 1,
    "paralimpiyada": 1,
}
RESULT_WEIGHTS = {
    "faol-ishtirokchi": 30,
    "3-orin": 25,
    "2-orin": 20,
    "1-orin": 15,
    "gran-pri": 10,
}

# 2025 (last year): mostly resolved one way or another. 2026 (this year):
# a live pipeline with items still sitting in every stage, including a
# second anketa for students already approved in 2025 (rule 3).
STATUS_WEIGHTS_PAST_YEAR = {
    "APPROVED": 55,
    "REJECTED": 10,
    "RETURNED": 10,
    "IN_REVIEW": 10,
    "SUBMITTED": 10,
}
STATUS_WEIGHTS_CURRENT_YEAR = {
    "DRAFT": 15,
    "SUBMITTED": 20,
    "IN_REVIEW": 20,
    "RETURNED": 10,
    "REJECTED": 10,
    "APPROVED": 25,
}

PDF_BYTES = (
    b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n"
    b"1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n"
    b"2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\n"
    b"trailer<</Root 1 0 R>>\n%%EOF"
)


def _weighted_choice(rng: random.Random, weights: dict[str, int]):
    codes, weight_values = zip(*weights.items(), strict=True)
    return rng.choices(codes, weights=weight_values, k=1)[0]


class Command(BaseCommand):
    help = (
        "Seed the dev database with demo students, texnikum operators, and a realistic "
        "spread of reviewed anketas (draft/submitted/returned/rejected/approved across two "
        "academic years) so the dashboard and reports have real statistics to show. "
        "Local/dev only — refuses to run when DEBUG is off."
    )

    def add_arguments(self, parser):
        parser.add_argument("--reset", action="store_true", help="Delete a previous demo seed before generating a fresh one.")
        parser.add_argument("--seed", type=int, default=None, help="Random seed, for reproducible output.")

    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError("seed_demo_data is dev/local only — refusing to run with DEBUG off.")

        rng = random.Random(options["seed"])

        if options["reset"]:
            self._reset()
        elif StudentProfile.objects.filter(external_id__startswith=DEMO_EXTERNAL_ID_PREFIX).exists():
            raise CommandError("Demo data already exists. Re-run with --reset to replace it.")

        texnikums = list(Texnikum.objects.filter(code__in=TEXNIKUM_CODES).select_related("district__region"))
        if len(texnikums) != len(TEXNIKUM_CODES):
            found = {t.code for t in texnikums}
            missing = set(TEXNIKUM_CODES) - found
            raise CommandError(f"Expected texnikums not found: {sorted(missing)}")

        directions = list(
            Direction.objects.filter(is_active=True).exclude(code__startswith="test-").exclude(code="boshqa-yonalish")
        )
        fields_by_direction = {d.pk: list(d.fields.filter(is_active=True)) for d in directions}
        directions = [d for d in directions if fields_by_direction[d.pk]]
        levels = list(Level.objects.filter(is_active=True).exclude(code="test-daraja"))
        results = list(Result.objects.filter(is_active=True).exclude(code="test-natija"))
        if not (directions and levels and results):
            raise CommandError("Directory data (directions/levels/results) is missing — run migrations first.")

        with transaction.atomic():
            operators = self._create_operators(texnikums)
            students = self._create_students(texnikums, rng)
            self._create_applications(students, operators, directions, fields_by_direction, levels, results, rng)

        self._report(operators, students)

    def _reset(self):
        # Registry rows and applications are PROTECT-linked (rules 4/11) — a
        # soft delete would leave the row in place and still blocking the
        # student delete below, so this hard-deletes via `all_objects`. Only
        # ever touches the STU-DEMO-* rows this command itself created.
        GiftedRecord.all_objects.filter(student__external_id__startswith=DEMO_EXTERNAL_ID_PREFIX).delete()
        Application.all_objects.filter(student__external_id__startswith=DEMO_EXTERNAL_ID_PREFIX).delete()
        StudentProfile.objects.filter(external_id__startswith=DEMO_EXTERNAL_ID_PREFIX).delete()
        User.objects.filter(login__startswith=DEMO_EXTERNAL_ID_PREFIX).delete()
        User.objects.filter(login__startswith=DEMO_OPERATOR_LOGIN_PREFIX).delete()

    def _create_operators(self, texnikums: list[Texnikum]) -> dict[int, User]:
        operators: dict[int, User] = {}
        for i, texnikum in enumerate(texnikums, start=1):
            login = f"{DEMO_OPERATOR_LOGIN_PREFIX}{i}"
            operators[texnikum.pk] = User.objects.create_user(
                login=login,
                password=OPERATOR_PASSWORD,
                role=User.Role.TEXNIKUM_OPERATOR,
                texnikum=texnikum,
                must_change_password=False,
            )
        return operators

    def _create_students(self, texnikums: list[Texnikum], rng: random.Random) -> list[StudentProfile]:
        students = []
        counter = 1
        for texnikum in texnikums:
            for _ in range(STUDENTS_PER_TEXNIKUM):
                gender = rng.choice([StudentProfile.Gender.MALE, StudentProfile.Gender.FEMALE])
                if gender == StudentProfile.Gender.MALE:
                    first_name = rng.choice(MALE_FIRST_NAMES)
                    father_name = rng.choice(MALE_FIRST_NAMES)
                    middle_name = f"{father_name} o'g'li"
                    last_name = f"{rng.choice(SURNAME_BASES)}ov"
                else:
                    first_name = rng.choice(FEMALE_FIRST_NAMES)
                    father_name = rng.choice(MALE_FIRST_NAMES)
                    middle_name = f"{father_name} qizi"
                    last_name = f"{rng.choice(SURNAME_BASES)}ova"

                course = rng.randint(1, 4)
                birth_year = 2026 - (15 + course) - rng.randint(0, 1)
                birth_date = f"{birth_year}-{rng.randint(1, 12):02d}-{rng.randint(1, 28):02d}"
                phone = f"+998{rng.randint(90, 99)}{counter:03d}{rng.randint(1000, 9999)}"[:13]

                external_id = f"{DEMO_EXTERNAL_ID_PREFIX}{counter:03d}"
                user = User.objects.create_user(
                    login=external_id,
                    password=STUDENT_PASSWORD,
                    role=User.Role.STUDENT,
                    texnikum=texnikum,
                    must_change_password=False,
                )
                profile = StudentProfile.objects.create(
                    user=user,
                    external_id=external_id,
                    last_name=last_name,
                    first_name=first_name,
                    middle_name=middle_name,
                    birth_date=birth_date,
                    gender=gender,
                    texnikum=texnikum,
                    course=course,
                    specialty=rng.choice(SPECIALTIES),
                    region=texnikum.district.region,
                    district=texnikum.district,
                    phone=phone,
                    is_studying=True,
                )
                students.append(profile)
                counter += 1
        return students

    def _add_achievement(self, application, directions, fields_by_direction, levels, results, rng, index):
        direction = rng.choice(directions)
        field = rng.choice(fields_by_direction[direction.pk])
        level_code = _weighted_choice(rng, LEVEL_WEIGHTS)
        result_code = _weighted_choice(rng, RESULT_WEIGHTS)
        level = next(level for level in levels if level.code == level_code)
        result = next(result for result in results if result.code == result_code)

        achievement = Achievement.objects.create(
            application=application,
            direction=direction,
            field=field,
            level=level,
            result=result,
            is_primary=index == 0,
        )
        file = SimpleUploadedFile(f"proof-{application.pk}-{index}.pdf", PDF_BYTES, content_type="application/pdf")
        size, sha256 = validate_upload(file, 0)
        AchievementDocument.objects.create(
            achievement=achievement, file=file, original_name=file.name, size_bytes=size, sha256=sha256
        )
        return achievement

    def _advance(self, application: Application, target_status: str, operator: User, rng: random.Random):
        if target_status == "DRAFT":
            return
        application_services.submit(application, application.student.user)
        if target_status == "SUBMITTED":
            return
        application_services.take(application, operator)
        if target_status == "IN_REVIEW":
            return
        if target_status == "APPROVED":
            application_services.approve(application, operator, comment="Barcha hujjatlar tekshirildi, tasdiqlanadi.")
        elif target_status == "REJECTED":
            application_services.reject(application, operator, comment="Yutuqni tasdiqlovchi hujjat yetarli emas.")
        elif target_status == "RETURNED":
            application_services.return_application(application, operator, comment="Hujjat sifati past, qayta yuklang.")

    def _create_applications(self, students, operators, directions, fields_by_direction, levels, results, rng: random.Random):
        current_year = application_services.CURRENT_ACADEMIC_YEAR
        for student in students:
            operator = operators[student.texnikum_id]

            if rng.random() < 0.8:
                past = Application.objects.create(student=student, academic_year=current_year - 1)
                for i in range(rng.choices([1, 2, 3], weights=[50, 35, 15], k=1)[0]):
                    self._add_achievement(past, directions, fields_by_direction, levels, results, rng, i)
                self._advance(past, _weighted_choice(rng, STATUS_WEIGHTS_PAST_YEAR), operator, rng)

            current = Application.objects.create(student=student, academic_year=current_year)
            for i in range(rng.choices([1, 2, 3], weights=[50, 35, 15], k=1)[0]):
                self._add_achievement(current, directions, fields_by_direction, levels, results, rng, i)
            self._advance(current, _weighted_choice(rng, STATUS_WEIGHTS_CURRENT_YEAR), operator, rng)

    def _report(self, operators: dict[int, User], students: list[StudentProfile]):
        self.stdout.write(self.style.SUCCESS(f"Created {len(operators)} operators and {len(students)} students."))
        self.stdout.write("")
        self.stdout.write("Operators (one per texnikum), password for all: " + OPERATOR_PASSWORD)
        for texnikum_id, user in operators.items():
            texnikum = Texnikum.objects.get(pk=texnikum_id)
            self.stdout.write(f"  {user.login}  —  {texnikum.name}")
        self.stdout.write("")
        self.stdout.write(
            f"Students: logins {DEMO_EXTERNAL_ID_PREFIX}001 .. {DEMO_EXTERNAL_ID_PREFIX}{len(students):03d}, "
            f"password for all: {STUDENT_PASSWORD}"
        )
