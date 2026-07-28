from django.conf import settings
from django.middleware.csrf import get_token
from rest_framework import serializers, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenRefreshView

from apps.accounts import services
from apps.accounts.csrf import enforce_csrf
from apps.accounts.models import User
from apps.accounts.serializers import ChangePasswordSerializer, LoginSerializer, MeSerializer
from apps.audit.middleware import get_request_context
from apps.audit.services import log as audit_log

REFRESH_COOKIE_NAME = "refresh_token"
REFRESH_COOKIE_PATH = "/api/v1/auth/"


def _set_refresh_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        REFRESH_COOKIE_NAME,
        token,
        max_age=int(settings.SIMPLE_JWT["REFRESH_TOKEN_LIFETIME"].total_seconds()),
        path=REFRESH_COOKIE_PATH,
        httponly=True,
        secure=not settings.DEBUG,
        samesite="Strict",
    )


class HealthView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        return Response({"status": "ok"})


class LoginView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        get_token(request)  # ensures the csrftoken cookie is set for later refresh/logout calls
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        login = serializer.validated_data["login"]
        password = serializer.validated_data["password"]
        ip = get_request_context().get("ip")

        generic_error = Response(
            {"detail": "Login yoki parol noto'g'ri."}, status=status.HTTP_401_UNAUTHORIZED
        )

        if services.is_locked_out(login, ip):
            return Response(
                {"detail": "Urinishlar soni oshib ketdi. 15 daqiqadan so'ng qayta urining."},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        try:
            user = User.objects.get(login=login)
        except User.DoesNotExist:
            services.record_failed_attempt(login, ip)
            return generic_error

        if not user.is_active or not user.check_password(password):
            services.record_failed_attempt(login, ip)
            return generic_error

        services.clear_lockout(login, ip)
        user.last_login_ip = ip
        user.save(update_fields=["last_login_ip"])

        refresh = RefreshToken.for_user(user)
        refresh["role"] = user.role
        access = refresh.access_token

        response = Response(
            {
                "access": str(access),
                "must_change_password": user.must_change_password,
                "role": user.role,
            }
        )
        _set_refresh_cookie(response, str(refresh))
        audit_log(user, "login", "User", user.pk)
        return response


class CookieTokenRefreshSerializer(TokenRefreshSerializer):
    refresh = serializers.CharField(required=False)

    def validate(self, attrs):
        cookie_token = self.context["request"].COOKIES.get(REFRESH_COOKIE_NAME)
        if not cookie_token:
            raise InvalidToken("Refresh token topilmadi.")
        attrs["refresh"] = cookie_token
        return super().validate(attrs)


class RefreshView(TokenRefreshView):
    serializer_class = CookieTokenRefreshSerializer
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request, *args, **kwargs):
        # Check the cookie before the CSRF token: an anonymous first visit
        # (no session yet at all) has neither cookie, and must get a clean
        # 401 "not logged in" — not a CSRF-failure 403 that implies a
        # half-authenticated state which was never true.
        if not request.COOKIES.get(REFRESH_COOKIE_NAME):
            return Response({"detail": "Refresh token topilmadi."}, status=status.HTTP_401_UNAUTHORIZED)

        enforce_csrf(request)
        serializer = self.get_serializer(data={}, context={"request": request})
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        response = Response({"access": data["access"]})
        new_refresh = data.get("refresh")
        if new_refresh:
            _set_refresh_cookie(response, new_refresh)
        return response


class LogoutView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        enforce_csrf(request)
        raw = request.COOKIES.get(REFRESH_COOKIE_NAME)
        if raw:
            try:
                RefreshToken(raw).blacklist()
            except TokenError:
                pass
        response = Response(status=status.HTTP_204_NO_CONTENT)
        response.delete_cookie(REFRESH_COOKIE_NAME, path=REFRESH_COOKIE_PATH)
        return response


class ChangePasswordView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        user = request.user
        user.set_password(serializer.validated_data["new_password"])
        user.must_change_password = False
        user.save(update_fields=["password", "must_change_password"])
        audit_log(user, "change_password", "User", user.pk)
        return Response(status=status.HTTP_204_NO_CONTENT)


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        data = MeSerializer(user).data
        return Response(data)
