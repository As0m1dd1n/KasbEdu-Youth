from rest_framework.views import exception_handler


class Conflict(Exception):
    """Raised for optimistic-lock version mismatches; mapped to HTTP 409."""

    def __init__(self, detail: dict):
        self.detail = detail


def api_exception_handler(exc, context):
    from rest_framework.response import Response

    if isinstance(exc, Conflict):
        return Response(exc.detail, status=409)
    return exception_handler(exc, context)
