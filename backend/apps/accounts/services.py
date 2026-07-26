from django.core.cache import cache

LOCKOUT_THRESHOLD = 5
LOCKOUT_WINDOW_SECONDS = 15 * 60


def _login_key(login: str) -> str:
    return f"login_attempts:login:{login}"


def _ip_key(ip: str) -> str:
    return f"login_attempts:ip:{ip}"


def is_locked_out(login: str, ip: str) -> bool:
    return (
        cache.get(_login_key(login), 0) >= LOCKOUT_THRESHOLD
        or cache.get(_ip_key(ip), 0) >= LOCKOUT_THRESHOLD
    )


def register_failed_attempt(login: str, ip: str) -> None:
    for key in (_login_key(login), _ip_key(ip)):
        try:
            cache.incr(key)
        except ValueError:
            cache.set(key, 1, timeout=LOCKOUT_WINDOW_SECONDS)


def clear_attempts(login: str, ip: str) -> None:
    cache.delete(_login_key(login))
    cache.delete(_ip_key(ip))
