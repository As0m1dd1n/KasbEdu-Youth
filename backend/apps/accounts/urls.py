from django.urls import path

from apps.accounts import views

urlpatterns = [
    path("health/", views.HealthView.as_view()),
    path("auth/login/", views.LoginView.as_view()),
    path("auth/refresh/", views.RefreshView.as_view()),
    path("auth/logout/", views.LogoutView.as_view()),
    path("auth/change-password/", views.ChangePasswordView.as_view()),
    path("me/", views.MeView.as_view()),
]
