"""SPEC.md rule 9: accept `Idempotency-Key` on registry/application mutations,
store the key with its response for 24h, and replay rather than re-apply on
retry (a client resending after a dropped connection must not double-apply).
"""

from django.core.cache import cache
from rest_framework.response import Response

TTL_SECONDS = 24 * 60 * 60


def _cache_key(scope: str, user_id, idempotency_key: str) -> str:
    return f"idempotency:{scope}:{user_id}:{idempotency_key}"


def get_cached_response(request, scope: str) -> Response | None:
    key = request.headers.get("Idempotency-Key")
    if not key:
        return None
    cached = cache.get(_cache_key(scope, request.user.pk, key))
    if cached is None:
        return None
    return Response(cached["body"], status=cached["status"])


def store_response(request, scope: str, response: Response) -> None:
    key = request.headers.get("Idempotency-Key")
    if not key:
        return
    cache.set(
        _cache_key(scope, request.user.pk, key),
        {"body": response.data, "status": response.status_code},
        timeout=TTL_SECONDS,
    )
