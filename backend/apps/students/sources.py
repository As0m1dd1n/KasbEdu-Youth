"""SPEC.md §9: the student base integration mechanism is the largest unknown in
the project. Built behind this interface so the real answer can arrive late —
XlsxStudentSource unblocks the pilot today, HttpStudentSource is a stub for
whenever the Agency's API shape is known.
"""

from collections.abc import Iterable
from dataclasses import dataclass
from datetime import date, datetime
from typing import BinaryIO, Protocol


@dataclass
class StudentRecord:
    external_id: str
    last_name: str
    first_name: str
    middle_name: str
    birth_date: date | None
    gender: str  # "MALE" | "FEMALE" | ""
    texnikum_code: str
    course: int
    specialty: str
    region_soato: str
    district_soato: str
    mahalla_name: str
    address_line: str
    phone: str
    is_studying: bool = True


class StudentSource(Protocol):
    def fetch(self, since: datetime | None = None) -> Iterable[StudentRecord]: ...


COLUMNS = [
    ("external_id", "ID"),
    ("last_name", "Familiya"),
    ("first_name", "Ism"),
    ("middle_name", "Sharif"),
    ("birth_date", "Tug'ilgan sana"),
    ("gender", "Jinsi"),  # "Erkak" | "Ayol"
    ("texnikum_code", "Texnikum kodi"),
    ("course", "Kursi"),
    ("specialty", "Mutaxassislik"),
    ("region_soato", "Viloyat SOATO"),
    ("district_soato", "Tuman SOATO"),
    ("mahalla_name", "Mahalla"),
    ("address_line", "Manzil"),
    ("phone", "Telefon"),
]

_GENDER_MAP = {"erkak": "MALE", "ayol": "FEMALE", "male": "MALE", "female": "FEMALE"}


def _normalise_phone(raw: str) -> str:
    digits = "".join(ch for ch in str(raw) if ch.isdigit())
    if digits.startswith("998") and len(digits) == 12:
        return f"+{digits}"
    if len(digits) == 9:
        return f"+998{digits}"
    return raw.strip()


def _parse_row(header_index: dict[str, int], row: tuple) -> StudentRecord:
    def cell(field: str):
        idx = header_index.get(field)
        return row[idx] if idx is not None and idx < len(row) else None

    birth_raw = cell("birth_date")
    if isinstance(birth_raw, datetime):
        birth_date = birth_raw.date()
    elif isinstance(birth_raw, date):
        birth_date = birth_raw
    else:
        birth_date = None

    gender_raw = str(cell("gender") or "").strip().lower()

    return StudentRecord(
        external_id=str(cell("external_id") or "").strip(),
        last_name=str(cell("last_name") or "").strip(),
        first_name=str(cell("first_name") or "").strip(),
        middle_name=str(cell("middle_name") or "").strip(),
        birth_date=birth_date,
        gender=_GENDER_MAP.get(gender_raw, ""),
        texnikum_code=str(cell("texnikum_code") or "").strip(),
        course=int(cell("course") or 0),
        specialty=str(cell("specialty") or "").strip(),
        region_soato=str(cell("region_soato") or "").strip(),
        district_soato=str(cell("district_soato") or "").strip(),
        mahalla_name=str(cell("mahalla_name") or "").strip(),
        address_line=str(cell("address_line") or "").strip(),
        phone=_normalise_phone(cell("phone") or ""),
    )


class XlsxStudentSource:
    """Operator uploads a spreadsheet. Works on day one, remains useful as a
    fallback even after HttpStudentSource exists.
    """

    def __init__(self, file: BinaryIO):
        self.file = file

    def fetch(self, since: datetime | None = None) -> Iterable[StudentRecord]:
        from openpyxl import load_workbook

        wb = load_workbook(self.file, read_only=True, data_only=True)
        sheet = wb.active
        rows = sheet.iter_rows(values_only=True)
        header_row = next(rows)
        header_by_label = {str(label).strip(): i for i, label in enumerate(header_row) if label}
        header_index = {field: header_by_label[label] for field, label in COLUMNS if label in header_by_label}

        for row in rows:
            if row is None or all(v is None for v in row):
                continue
            record = _parse_row(header_index, row)
            if record.external_id:
                yield record


class HttpStudentSource:
    """Stub — hits the Agency's API once its shape is known (SPEC.md §9, open
    question 5). Not wired to any URL yet.
    """

    def __init__(self, base_url: str, api_key: str):
        self.base_url = base_url
        self.api_key = api_key

    def fetch(self, since: datetime | None = None) -> Iterable[StudentRecord]:
        raise NotImplementedError("HttpStudentSource: awaiting the Agency's API contract.")
