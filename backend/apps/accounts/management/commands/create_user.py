from typing import Any

from django.core.management.base import BaseCommand, CommandError, CommandParser

from apps.accounts.models import User
from apps.geo.models import Region, Texnikum


class Command(BaseCommand):
    help = (
        "Create a user with a given role and scope. There is no self-registration in this "
        "system (accounts come from the imported student base or are created by staff), so "
        "this is the bootstrap/ops path for creating accounts directly."
    )

    def add_arguments(self, parser: CommandParser) -> None:
        parser.add_argument("login")
        parser.add_argument("password")
        parser.add_argument("--role", required=True, choices=User.Role.values)
        parser.add_argument("--texnikum-code")
        parser.add_argument("--region-soato")
        parser.add_argument("--no-password-change", action="store_true")

    def handle(self, *args: Any, **options: Any) -> None:
        texnikum = None
        region = None

        if options["texnikum_code"]:
            try:
                texnikum = Texnikum.objects.get(code=options["texnikum_code"])
            except Texnikum.DoesNotExist as exc:
                raise CommandError(f"No texnikum with code {options['texnikum_code']}") from exc

        if options["region_soato"]:
            try:
                region = Region.objects.get(soato_code=options["region_soato"])
            except Region.DoesNotExist as exc:
                raise CommandError(f"No region with soato_code {options['region_soato']}") from exc

        user = User.objects.create_user(
            login=options["login"],
            password=options["password"],
            role=options["role"],
            texnikum=texnikum,
            region=region,
            must_change_password=not options["no_password_change"],
        )
        self.stdout.write(self.style.SUCCESS(f"Created {user.role} user '{user.login}'"))
