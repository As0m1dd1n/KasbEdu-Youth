from django.utils import timezone

from apps.applications.models import Achievement, Application
from apps.audit.services import log as audit_log


class TransitionError(Exception):
    pass


CURRENT_ACADEMIC_YEAR = timezone.now().year


def get_or_create_draft(student, academic_year: int = CURRENT_ACADEMIC_YEAR) -> Application:
    """A student can submit any number of anketas in a year (rule 3) — a new
    one already Approved/Rejected doesn't block starting another. This finds
    the currently-open one (Draft/Returned) to resume, or opens a fresh one;
    it does NOT key on (student, year) uniqueness, since that's no longer
    enforced at the database level.
    """
    open_app = (
        Application.objects.filter(
            student=student,
            academic_year=academic_year,
            status__in=(Application.Status.DRAFT, Application.Status.RETURNED),
        )
        .order_by("-created_at")
        .first()
    )
    if open_app:
        return open_app
    return Application.objects.create(student=student, academic_year=academic_year, status=Application.Status.DRAFT)


def set_primary_achievement(application: Application, achievement: Achievement) -> None:
    application.achievements.exclude(pk=achievement.pk).update(is_primary=False)
    achievement.is_primary = True
    achievement.save(update_fields=["is_primary"])


def submit(application: Application, actor) -> Application:
    if application.status not in (Application.Status.DRAFT, Application.Status.RETURNED):
        raise TransitionError("Faqat qoralama yoki qaytarilgan anketa yuborilishi mumkin.")
    if not application.achievements.exists():
        raise TransitionError("Kamida bitta yutuq qo'shilishi kerak.")
    if not application.achievements.filter(is_primary=True).exists():
        first = application.achievements.first()
        set_primary_achievement(application, first)
    without_proof = application.achievements.filter(documents__isnull=True).distinct()
    if without_proof.exists():
        raise TransitionError("Har bir yutuq uchun kamida bitta hujjat (PDF) biriktirilishi shart.")

    application.status = Application.Status.SUBMITTED
    application.submitted_at = timezone.now()
    application.version += 1
    application.save(update_fields=["status", "submitted_at", "version", "updated_at"])
    audit_log(actor, "submit", "Application", application.pk)
    return application


def take(application: Application, actor) -> Application:
    if application.status != Application.Status.SUBMITTED:
        raise TransitionError("Faqat yuborilgan anketa ko'rib chiqishga olinishi mumkin.")
    application.status = Application.Status.IN_REVIEW
    application.reviewed_by = actor
    application.version += 1
    application.save(update_fields=["status", "reviewed_by", "version", "updated_at"])
    audit_log(actor, "take", "Application", application.pk)
    return application


def approve(application: Application, actor, comment: str = ""):
    if application.status != Application.Status.IN_REVIEW:
        raise TransitionError("Faqat ko'rib chiqilayotgan anketa tasdiqlanishi mumkin.")

    from apps.registry.services import create_gifted_record

    application.status = Application.Status.APPROVED
    application.reviewed_by = actor
    application.reviewed_at = timezone.now()
    application.review_comment = comment
    application.version += 1
    application.save(update_fields=["status", "reviewed_by", "reviewed_at", "review_comment", "version", "updated_at"])
    record = create_gifted_record(application, actor)
    audit_log(actor, "approve", "Application", application.pk, {"gifted_record_id": record.pk})
    return application, record


def reject(application: Application, actor, comment: str) -> Application:
    if application.status != Application.Status.IN_REVIEW:
        raise TransitionError("Faqat ko'rib chiqilayotgan anketa rad etilishi mumkin.")
    application.status = Application.Status.REJECTED
    application.reviewed_by = actor
    application.reviewed_at = timezone.now()
    application.review_comment = comment
    application.version += 1
    application.save(update_fields=["status", "reviewed_by", "reviewed_at", "review_comment", "version", "updated_at"])
    audit_log(actor, "reject", "Application", application.pk, {"comment": comment})
    return application


def return_application(application: Application, actor, comment: str) -> Application:
    if application.status != Application.Status.IN_REVIEW:
        raise TransitionError("Faqat ko'rib chiqilayotgan anketa qaytarilishi mumkin.")
    application.status = Application.Status.RETURNED
    application.reviewed_by = actor
    application.reviewed_at = timezone.now()
    application.review_comment = comment
    application.version += 1
    application.save(update_fields=["status", "reviewed_by", "reviewed_at", "review_comment", "version", "updated_at"])
    audit_log(actor, "return", "Application", application.pk, {"comment": comment})
    return application


def set_achievement_review_note(achievement: Achievement, actor, note: str) -> Achievement:
    if achievement.application.status != Application.Status.IN_REVIEW:
        raise TransitionError("Faqat ko'rib chiqilayotgan anketadagi yutuqqa izoh qoldirish mumkin.")
    achievement.review_note = note
    achievement.save(update_fields=["review_note"])
    audit_log(actor, "set_achievement_review_note", "Achievement", achievement.pk, {"note": note})
    return achievement


def reverse_approval(application: Application, actor) -> Application:
    """TEXNIKUM_ADMIN or above only (enforced in the view) — reversible, logged.
    Only removes what THIS application contributed to the registry — a
    student's other approved anketas for the same year are untouched.
    """
    if application.status != Application.Status.APPROVED:
        raise TransitionError("Faqat tasdiqlangan anketa bekor qilinishi mumkin.")

    from apps.registry.services import remove_application_contribution

    application.status = Application.Status.IN_REVIEW
    application.version += 1
    application.save(update_fields=["status", "version", "updated_at"])
    remove_application_contribution(application)
    audit_log(actor, "reverse_approval", "Application", application.pk)
    return application
