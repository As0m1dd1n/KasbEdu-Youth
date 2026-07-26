from datetime import timedelta
from typing import cast

from django.conf import settings
from django.middleware.csrf import CsrfViewMiddleware, get_token
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from rest_framework_simplejwt.tokens import RefreshToken

from . import services
from .models import User
from .serializers import ChangePasswordSerializer, MeSerializer

REFRESH_COOKIE_NAME = "refresh_token"
REFRESH_COOKIE_PATH = "/api/v1/auth/"


def _client_ip(request: Request) -> str:
    return request.META.get("REMOTE_ADDR", "")


def _enforce_csrf(request: Request) -> Response | None:
    """Manually run Django's CSRF check.

    Deliberately not the @csrf_protect decorator: that would run before we've
    even checked whether a refresh cookie is present, so an anonymous visitor's
    very first (cookie-less) silent-refresh attempt would get Django's default
    HTML "CSRF cookie not set" page instead of a clean JSON 401. Views call
    this only after confirming a refresh token is actually being submitted.
    """
    # get_response is never actually called: only process_view() is used below.
    middleware = CsrfViewMiddleware(lambda r: None)  # type: ignore[arg-type]
    failure = middleware.process_view(request._request, None, (), {})
    if failure is not None:
        return Response({"detail": "csrf_failed"}, status=status.HTTP_403_FORBIDDEN)
    return None


def _set_refresh_cookie(response: Response, raw_refresh_token: str) -> None:
    lifetime = cast(timedelta, settings.SIMPLE_JWT["REFRESH_TOKEN_LIFETIME"])
    max_age = int(lifetime.total_seconds())
    response.set_cookie(
        REFRESH_COOKIE_NAME,
        raw_refresh_token,
        max_age=max_age,
        httponly=True,
        secure=not settings.DEBUG,
        samesite="Strict",
        path=REFRESH_COOKIE_PATH,
    )


class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request: Request) -> Response:
        login = request.data.get("login", "")
        password = request.data.get("password", "")
        ip = _client_ip(request)

        if services.is_locked_out(login, ip):
            return Response(
                {"detail": "too_many_attempts"}, status=status.HTTP_429_TOO_MANY_REQUESTS
            )

        user = User.objects.filter(login=login).first()
        if user is None or not user.is_active or not user.check_password(password):
            services.register_failed_attempt(login, ip)
            return Response({"detail": "invalid_credentials"}, status=status.HTTP_401_UNAUTHORIZED)

        services.clear_attempts(login, ip)
        user.last_login_ip = ip
        user.last_login = timezone.now()
        user.save(update_fields=["last_login_ip", "last_login"])

        refresh = cast(RefreshToken, RefreshToken.for_user(user))
        response = Response({"access": str(refresh.access_token), "user": MeSerializer(user).data})
        _set_refresh_cookie(response, str(refresh))
        get_token(request)
        return response


class RefreshView(APIView):
    permission_classes = [AllowAny]

    def post(self, request: Request) -> Response:
        raw_token = request.COOKIES.get(REFRESH_COOKIE_NAME)
        if not raw_token:
            return Response({"detail": "no_refresh_token"}, status=status.HTTP_401_UNAUTHORIZED)

        csrf_failure = _enforce_csrf(request)
        if csrf_failure is not None:
            return csrf_failure

        serializer = TokenRefreshSerializer(data={"refresh": raw_token})
        try:
            serializer.is_valid(raise_exception=True)
        except TokenError:
            return Response(
                {"detail": "invalid_refresh_token"}, status=status.HTTP_401_UNAUTHORIZED
            )

        data = serializer.validated_data
        response = Response({"access": data["access"]})
        new_refresh = data.get("refresh")
        if new_refresh:
            _set_refresh_cookie(response, new_refresh)
        return response


class LogoutView(APIView):
    permission_classes = [AllowAny]

    def post(self, request: Request) -> Response:
        raw_token = request.COOKIES.get(REFRESH_COOKIE_NAME)
        if raw_token:
            csrf_failure = _enforce_csrf(request)
            if csrf_failure is not None:
                return csrf_failure
            try:
                # simplejwt's own Token.__init__ mistypes its `token` param as
                # Optional["Token"]; the runtime contract is a raw JWT string.
                RefreshToken(raw_token).blacklist()  # type: ignore[arg-type]
            except TokenError:
                pass
        response = Response(status=status.HTTP_204_NO_CONTENT)
        response.delete_cookie(REFRESH_COOKIE_NAME, path=REFRESH_COOKIE_PATH)
        return response


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request: Request) -> Response:
        return Response(MeSerializer(request.user).data)


class ChangePasswordView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request: Request) -> Response:
        serializer = ChangePasswordSerializer(data=request.data, context={"user": request.user})
        serializer.is_valid(raise_exception=True)

        user = cast(User, request.user)
        user.set_password(serializer.validated_data["new_password"])
        user.must_change_password = False
        user.save(update_fields=["password", "must_change_password"])
        return Response(status=status.HTTP_204_NO_CONTENT)
