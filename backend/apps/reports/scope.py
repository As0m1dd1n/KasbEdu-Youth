from apps.accounts.models import User


def resolve_scope(user, requested_level: str | None, requested_scope_id) -> tuple[str, int | None]:
    """A texnikum/region-scoped user's own scope always wins over whatever the
    query string asks for — this is what makes report endpoints safe against a
    staff account requesting someone else's numbers.
    """
    if user.role in (User.Role.TEXNIKUM_OPERATOR, User.Role.TEXNIKUM_ADMIN):
        return "texnikum", user.texnikum_id
    if user.role == User.Role.REGION_VIEWER:
        return "region", user.region_id
    level = requested_level or "republic"
    scope_id = int(requested_scope_id) if requested_scope_id else None
    return level, scope_id
