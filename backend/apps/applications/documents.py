import hashlib

from django.conf import settings
from rest_framework.exceptions import ValidationError

PDF_MAGIC = b"%PDF-"


def validate_upload(file, existing_count: int) -> tuple[int, str]:
    """Checks size, count and PDF magic bytes (not just the extension).
    Returns (size_bytes, sha256_hex).
    """
    if existing_count >= settings.UPLOAD_MAX_PER_ACHIEVEMENT:
        raise ValidationError(f"Bitta yutuq uchun ko'pi bilan {settings.UPLOAD_MAX_PER_ACHIEVEMENT} fayl.")

    if file.size > settings.UPLOAD_MAX_SIZE_BYTES:
        raise ValidationError("Fayl hajmi 10 MB dan oshmasligi kerak.")

    head = file.read(1024)
    file.seek(0)
    if not head.startswith(PDF_MAGIC):
        raise ValidationError("Faqat PDF fayl qabul qilinadi.")

    hasher = hashlib.sha256()
    for chunk in file.chunks():
        hasher.update(chunk)
    file.seek(0)

    return file.size, hasher.hexdigest()
