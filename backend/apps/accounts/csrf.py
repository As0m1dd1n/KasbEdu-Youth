from django.middleware.csrf import CsrfViewMiddleware
from rest_framework.exceptions import PermissionDenied


def enforce_csrf(request) -> None:
    """Manual CSRF check for cookie-authenticated endpoints (refresh/logout).

    Not @csrf_protect: the decorator runs before DRF's own request handling,
    so an anonymous first visit with no CSRF cookie at all got Django's HTML
    CSRF-failure page instead of a clean JSON 401/403. Doing it by hand here
    keeps the response JSON.
    """

    def _dummy_get_response(_request):
        return None

    reason = CsrfViewMiddleware(_dummy_get_response).process_view(request, None, (), {})
    if reason:
        raise PermissionDenied(f"CSRF tekshiruvi muvaffaqiyatsiz: {reason}")
