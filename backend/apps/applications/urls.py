from django.urls import path

from apps.applications import views

urlpatterns = [
    path("me/application/", views.MyApplicationView.as_view()),
    path("me/applications/", views.MyApplicationHistoryView.as_view()),
    path("me/application/submit/", views.SubmitApplicationView.as_view()),
    path("me/application/achievements/", views.AchievementListCreateView.as_view()),
    path("me/application/achievements/<int:achievement_id>/", views.AchievementDetailView.as_view()),
    path(
        "me/application/achievements/<int:achievement_id>/documents/",
        views.AchievementDocumentUploadView.as_view(),
    ),
    path("documents/<int:document_id>/", views.DocumentDeleteView.as_view()),
    path("documents/<int:document_id>/download/", views.DocumentDownloadView.as_view()),
    path("review/applications/", views.ReviewQueueView.as_view()),
    path("review/applications/<int:application_id>/", views.ReviewApplicationDetailView.as_view()),
    path("review/applications/<int:application_id>/take/", views.TakeView.as_view()),
    path("review/applications/<int:application_id>/approve/", views.ApproveView.as_view()),
    path("review/applications/<int:application_id>/reject/", views.RejectView.as_view()),
    path("review/applications/<int:application_id>/return/", views.ReturnView.as_view()),
    path("review/applications/<int:application_id>/reverse/", views.ReverseApprovalView.as_view()),
    path("review/achievements/<int:achievement_id>/note/", views.AchievementReviewNoteView.as_view()),
    path("review/achievements/<int:achievement_id>/documents/", views.StaffDocumentUploadView.as_view()),
]
