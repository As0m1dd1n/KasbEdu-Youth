from apps.audit.middleware import get_request_context
from apps.audit.models import AuditLog


def log(actor, action: str, object_type: str, object_id, changes: dict | None = None) -> AuditLog:
    ctx = get_request_context()
    return AuditLog.objects.create(
        actor=actor,
        action=action,
        object_type=object_type,
        object_id=str(object_id),
        changes=changes or {},
        ip=ctx.get("ip"),
        user_agent=ctx.get("user_agent", ""),
    )
