import random
import string

from django.conf import settings
from django.core.cache import cache


def _key(kind: str, value: str) -> str:
    return f"login_lockout:{kind}:{value}"


def record_failed_attempt(login: str, ip: str | None) -> None:
    window = settings.LOGIN_LOCKOUT_WINDOW_SECONDS
    for k in (_key("login", login), _key("ip", ip or "unknown")):
        attempts = cache.get(k, 0) + 1
        cache.set(k, attempts, timeout=window)


def is_locked_out(login: str, ip: str | None) -> bool:
    max_attempts = settings.LOGIN_LOCKOUT_MAX_ATTEMPTS
    return (
        cache.get(_key("login", login), 0) >= max_attempts
        or cache.get(_key("ip", ip or "unknown"), 0) >= max_attempts
    )


def clear_lockout(login: str, ip: str | None) -> None:
    cache.delete(_key("login", login))
    cache.delete(_key("ip", ip or "unknown"))


def generate_one_time_password(length: int = 10) -> str:
    alphabet = string.ascii_uppercase + string.digits
    return "".join(random.choices(alphabet, k=length))
