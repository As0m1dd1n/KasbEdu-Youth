import contextvars

_request_ctx: contextvars.ContextVar[dict] = contextvars.ContextVar("request_ctx", default={})


def get_request_context() -> dict:
    return _request_ctx.get()


def _client_ip(request) -> str | None:
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR")


class RequestContextMiddleware:
    """Stashes actor/ip/user-agent per-request so services.py can write
    AuditLog entries without threading `request` through every function.
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        token = _request_ctx.set(
            {
                "ip": _client_ip(request),
                "user_agent": request.META.get("HTTP_USER_AGENT", "")[:255],
            }
        )
        try:
            return self.get_response(request)
        finally:
            _request_ctx.reset(token)
