from django.core.management.base import BaseCommand, CommandError

from apps.accounts.models import User
from apps.geo.models import Region, Texnikum


class Command(BaseCommand):
    help = "Create a staff/admin user (non-imported accounts only)."

    def add_arguments(self, parser):
        parser.add_argument("login")
        parser.add_argument("password")
        parser.add_argument("--role", required=True, choices=User.Role.values)
        parser.add_argument("--texnikum-code", default=None)
        parser.add_argument("--region-soato", default=None)
        parser.add_argument("--no-password-change", action="store_true")

    def handle(self, *args, **options):
        texnikum = None
        if options["texnikum_code"]:
            try:
                texnikum = Texnikum.objects.get(code=options["texnikum_code"])
            except Texnikum.DoesNotExist as exc:
                raise CommandError(f"Texnikum code not found: {options['texnikum_code']}") from exc

        region = None
        if options["region_soato"]:
            try:
                region = Region.objects.get(soato_code=options["region_soato"])
            except Region.DoesNotExist as exc:
                raise CommandError(f"Region soato not found: {options['region_soato']}") from exc

        user = User.objects.create_user(
            login=options["login"],
            password=options["password"],
            role=options["role"],
            texnikum=texnikum,
            region=region,
            must_change_password=not options["no_password_change"],
        )
        self.stdout.write(self.style.SUCCESS(f"Created {user.login} ({user.role})"))
