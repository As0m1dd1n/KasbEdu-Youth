# Iqtidorli yoshlar (Profi Youth) — Technical Specification

**Owner:** Kasbiy ta'lim agentligi
**Source of truth:** *"Iqtidorli yoshlar (o'quvchilar) platformasini shakllantirish tamoyillari"* (concept doc)
**Stack:** Django 5 + Django REST Framework + PostgreSQL 16 · React 18 + Vite + Tailwind
**Locale:** Uzbek (Latin) primary, Russian secondary · Timezone `Asia/Tashkent`

---

## 1. Purpose

This is a **state registry with an approval workflow**, not a talent showcase.

Every texnikum student under the Agency gets a personal cabinet. The student declares
achievements and attaches proof. A responsible officer (mas'ul xodim) at the texnikum
reviews the submission and promotes the student into the **iqtidorli yoshlar** base.
Approved records roll up into reports at three levels: **texnikum → hudud → respublika**.

Three properties drive every design decision below:

1. **Data must never be lost to a power cut or a dropped connection.** The concept doc
   calls this out explicitly. Per-row save is a requirement, not a UX nicety.
2. **Reference data must be editable by admins.** Directions and fields are explicitly
   described as extendable. Nothing in this domain is a hardcoded Python enum.
3. **Every promotion into the gifted base is an auditable act by a named human.**

---

## 2. Roles

| Role | Scope | Can |
|---|---|---|
| `STUDENT` | self | View own cabinet, fill/submit anketa, upload PDFs, see own status |
| `TEXNIKUM_OPERATOR` | one texnikum | Review anketas, approve/reject, edit and save registry rows, view texnikum reports |
| `TEXNIKUM_ADMIN` | one texnikum | Operator rights + manage that texnikum's operators, reset student passwords |
| `REGION_VIEWER` | one viloyat | Read-only across all texnikums in the region, region reports, export |
| `AGENCY_ADMIN` | national | Everything read + republic reports, export, manage texnikums and regional users |
| `SUPERADMIN` | national | Agency admin rights + edit directories (yo'nalish/soha/daraja/natija), audit log access |

Roles are stored on the user with a scope object (`texnikum` or `region`), not as
free-floating Django groups. Every queryset is filtered by scope in a single reusable
permission mixin — never per-view ad hoc.

---

## 3. Authentication

**No self-registration.** Accounts exist because the student exists in the imported base.

- Login page: `login` (student ID or JSHSHIR-derived username) + password.
- Credentials live in this platform's own database. Custom `User` model extending
  `AbstractBaseUser`, `USERNAME_FIELD = "login"`.
- On import, each student gets a generated one-time password. `must_change_password = True`
  forces a change on first login.
- Password reset: performed by `TEXNIKUM_ADMIN` (generates a new one-time password).
  No public email/SMS reset flow — students do not reliably have verified email.
- Sessions: JWT access (15 min) + refresh (7 days, rotating, stored server-side so it can
  be revoked). Refresh token in an `HttpOnly` `Secure` `SameSite=Strict` cookie.
- Lockout after 5 failed attempts in 15 minutes, per login and per IP.
- Password policy: min 8 chars, Django validators, plus a check against the generated
  one-time password so users cannot "change" it to itself.

**Leave a seam for OneID.** Add an `external_auth_provider` / `external_auth_id` pair on the
user now, even though it stays null. Government platforms are usually required to adopt
OneID eventually, and retrofitting it into a mature user table is painful.

---

## 4. Data model

```mermaid
erDiagram
    Region ||--o{ District : has
    District ||--o{ Mahalla : has
    District ||--o{ Texnikum : has
    Texnikum ||--o{ StudentProfile : enrolls
    User ||--|| StudentProfile : is
    StudentProfile ||--o{ Application : submits
    Application ||--o{ Achievement : contains
    Achievement ||--o{ AchievementDocument : proves
    Direction ||--o{ Field : has
    Direction ||--o{ Achievement : categorizes
    Field ||--o{ Achievement : categorizes
    Level ||--o{ Achievement : grades
    Result ||--o{ Achievement : grades
    Application ||--o| GiftedRecord : produces
    StudentProfile ||--o{ GiftedRecord : appears_in
```

### 4.1 Geography & institutions

- **Region** — 14 entries (12 viloyat + Qoraqalpog'iston + Toshkent shahri). `soato_code`.
- **District** — tuman/shahar, FK region, `soato_code`.
- **Mahalla** — FK district, `name`, `is_active`.
- **Texnikum** — FK district, `name`, `short_name`, `code`, `is_active`.

Import these from the official SOATO classifier, not by hand.

### 4.2 People

**User**
`login`, `password`, `role`, `texnikum` (nullable FK), `region` (nullable FK),
`is_active`, `must_change_password`, `last_login_ip`, `external_auth_provider`,
`external_auth_id`, `created_at`.

**StudentProfile** (1-1 with User)
`external_id` (unique — the key from the source base, makes re-import idempotent),
`last_name`, `first_name`, `middle_name`, `birth_date`, `gender`,
`texnikum` FK, `course` (1–4), `specialty`,
`region` FK, `district` FK, `mahalla` FK, `address_line`,
`phone` (E.164, normalised), `is_studying`, `synced_at`.

> The registry table's F.I.O, address, mahalla, texnikum and kurs columns are all
> **auto-supplied from this profile** — the operator never types them. The only typed or
> selected columns are yo'nalish, soha, daraja, natija and izoh.

### 4.3 Directories (all admin-editable)

Shared shape: `code` (slug, stable), `name_uz`, `name_ru`, `sort_order`, `is_active`.
**Never hard-delete a directory entry** — deactivate, so historical records stay readable.

- **Direction** (yo'nalish) — 11 seeded, see §8.
- **Field** (soha) — FK direction. Cascading select in the UI.
- **Certificate** (sertifikat) — FK field, optional 3rd tier. Not every soha has one:
  only sohalar with a real named exam, rank or qualification tier get certificates
  (e.g. Ingliz tili → IELTS/TOEFL/CEFR bands; Boks → sport toifalari). Cascading
  select: direction → field → certificate. See §8.
- **Level** (daraja) — 8 seeded.
- **Result** (natija) — 5 seeded.

### 4.4 Anketa & achievements

**Application**
`student` FK, `status`, `submitted_at`, `reviewed_by` FK, `reviewed_at`,
`review_comment`, `academic_year`, `version` (optimistic lock), `created_at`, `updated_at`.

Status machine — transitions allowed only along these arrows:

```
DRAFT ──submit──> SUBMITTED ──take──> IN_REVIEW ──approve──> APPROVED
                                            │
                                            ├──return──> RETURNED ──submit──> SUBMITTED
                                            └──reject──> REJECTED
```

`APPROVED` is the "iqtidorli tugmasi" press. It is reversible only by
`TEXNIKUM_ADMIN` or above, and the reversal is logged.

**Achievement** (a student may have many — this is the fix for the doc's "izoh: qo'shimcha
yutuqlar" column, which is a spreadsheet workaround for a one-to-many relationship)
`application` FK, `direction` FK, `field` FK, `level` FK, `result` FK,
`certificate` FK (nullable — only set when the field has one),
`title` (name of the competition), `event_year`, `is_primary`, `note`.

Validation: `field.direction_id == direction_id` and, when set,
`certificate.field_id == field_id`. Exactly one `is_primary` per application.

**AchievementDocument**
`achievement` FK, `file`, `original_name`, `size_bytes`, `sha256`, `uploaded_at`.
PDF only, ≤ 10 MB, magic-byte check (not just extension), max 5 per achievement.
Stored outside the web root; served through a permission-checked view, never a direct URL.

### 4.5 The registry row

**GiftedRecord** — one row per approved student, per academic year. This is the
"Dehqonobod tumani iqtidorli yoshlar ko'rsatkichlari" table from the doc.

`student` FK, `application` FK, `academic_year`,
`direction` FK, `field` FK, `level` FK, `result` FK, `note`,
`row_state` (`DRAFT` | `SAVED` | `LOCKED`),
`saved_at`, `saved_by` FK, `version`,
plus denormalised snapshot fields (`snapshot_fio`, `snapshot_texnikum`,
`snapshot_course`, `snapshot_mahalla`, `snapshot_phone`) captured at save time.

Snapshots matter: a student changes course each year and may transfer. Reports for a
past year must reproduce what was true then.

> **Assumption to confirm with the Agency.** The doc describes the registry columns as
> both auto-filled from the anketa *and* selectable by the operator. This spec reconciles
> that: the row is **created on approval, pre-filled from the primary achievement**, and
> the operator may then correct yo'nalish/soha/daraja/natija and save the row. If the
> Agency intends the operator to type rows from scratch for students who never filled an
> anketa, add a "manual entry" path — but keep the approval record.

### 4.6 Support tables

- **AuditLog** — `actor`, `action`, `object_type`, `object_id`, `changes` (JSONB),
  `ip`, `user_agent`, `created_at`. Written for: approve, reject, reverse, row save,
  directory edit, password reset, export, import.
- **ImportBatch** — `source`, `started_at`, `finished_at`, `rows_total`, `rows_created`,
  `rows_updated`, `rows_failed`, `error_report` (file).

---

## 5. Per-row save (the power-cut requirement)

The doc is explicit: each row has its own **Saqlash** button, and an **O'zgartirish**
button that remains active until the overall list is saved.

Implementation:

- Each row is an independent `PATCH /api/registry/records/{id}/` — never a bulk form post.
- The row carries a `version` integer. The server rejects a stale write with `409` and
  returns the current row so the client can show a conflict instead of silently clobbering.
- Client sends an `Idempotency-Key` header per save attempt so a retry after a dropped
  connection does not double-apply.
- Unsaved edits are held in `IndexedDB` keyed by record id, restored on page load, and
  flushed automatically when the connection returns. The row shows one of three states:
  *saqlanmagan* (amber), *saqlandi* (green, with timestamp), *ziddiyat* (red).
- After a row is `SAVED`, the **O'zgartirish** button reopens it. Once the whole list is
  finalised (`LOCKED` by the texnikum admin, with date and time as the doc requires),
  rows become read-only and only an admin can unlock.

The list-level **SAQLASH (sana va vaqt)** in the doc is this finalisation action, not a
substitute for the per-row saves.

---

## 6. Reports

Every report is available cut by **respublika / hudud / texnikum**, filtered by academic
year, and exportable to XLSX (the domain is spreadsheet-shaped — build the export from
day one, not as an afterthought).

1. **Umumiy ro'yxat** — the registry table itself, with the totals block underneath:
   total gifted count, then a count per yo'nalish (the doc's numbered 1–11 list).
2. **Yo'nalish × hudud matrix** — directions down, regions across, counts in cells.
3. **Daraja va natija taqsimoti** — how many at each level, and gran-pri/1/2/3/participant
   within each level. This is the quality measure, as distinct from the volume measure.
4. **Dinamika** — the doc's "4-hisobot jadvali, yoshlarning yutuqlari yuqorilashiga
   qaratilgan": period-over-period movement, showing whether students are progressing to
   higher darajalar. Needs at least two academic years of data to be meaningful.

Report queries run against `GiftedRecord` with `select_related` on the directories and
snapshot fields — never by re-walking Application → Achievement at read time.

---

## 7. API surface

All under `/api/v1/`. DRF, JSON, cursor pagination, `PageNumberPagination` for tables.

```
POST   /auth/login/                     login + password → tokens
POST   /auth/refresh/
POST   /auth/logout/
POST   /auth/change-password/

GET    /me/                             profile + role + scope
GET    /me/application/                 current year's anketa
PATCH  /me/application/                 save draft
POST   /me/application/submit/
POST   /me/application/achievements/
PATCH  /me/application/achievements/{id}/
DELETE /me/application/achievements/{id}/
POST   /me/application/achievements/{id}/documents/
DELETE /documents/{id}/

GET    /directories/directions/         ?include_fields=true (fields include nested certificates)
GET    /directories/levels/
GET    /directories/results/
GET    /geo/regions/  /geo/districts/  /geo/mahallas/  /texnikums/

GET    /review/applications/            operator queue, ?status=&texnikum=&q=
GET    /review/applications/{id}/
POST   /review/applications/{id}/take/
POST   /review/applications/{id}/approve/     ← "iqtidorli" button
POST   /review/applications/{id}/reject/
POST   /review/applications/{id}/return/

GET    /registry/records/               the main table, scope-filtered
PATCH  /registry/records/{id}/          per-row save (version + Idempotency-Key)
POST   /registry/lock/                  finalise list, stamps date+time
POST   /registry/unlock/                admin only

GET    /reports/summary/                ?level=republic|region|texnikum&scope_id=&year=
GET    /reports/matrix/
GET    /reports/levels/
GET    /reports/dynamics/
POST   /reports/export/                 → async job → XLSX

POST   /admin/directories/directions/   SUPERADMIN
POST   /admin/directories/fields/       SUPERADMIN
POST   /admin/directories/certificates/ SUPERADMIN
POST   /admin/import/students/          upload or trigger sync
GET    /admin/import/batches/
GET    /admin/audit/
```

---

## 8. Seed data (from the concept doc)

### Yo'nalishlar

> **Discrepancy to resolve.** The doc says *"12 ta yo'nalish"* but enumerates 11, and the
> totals block also runs 1–11. Seed these 11 and ask the Agency which is missing.

1. Kasbiy tanlovlar
2. Fan-ta'lim
3. Startaplar
4. San'at
5. Sport
6. Ay-Ti va innovatsiya
7. Kitobxonlik va intellektual o'yinlar
8. Dizayn va arxitektura
9. Harbiy tayyorgarlik
10. Jamoatchilik va yetakchilik
11. Jurnalistika va multimedia

### Sohalar

**Kasbiy tanlovlar** — G'isht terish (Bricklaying) · Beton ishlari · Duradgorlik
(Carpentry) · Elektr montaji · Santexnika va isitish · Plitka terish (Wall and Floor
Tiling) · Suvoqchilik va bezak ishlari · Payvandlash (Welding) · CNC frezalash va
tokarlik · Mexatronika · Sanoat robototexnikasi · Elektronika · Avtomatlashtirish ·
Sartaroshlik (Hairdressing) · Go'zallik terapevti (Beauty Therapy) · Oshpazlik (Cooking) ·
Qandolatchilik (Pâtisserie and Confectionery) · Mehmonxona xizmati · Parvarish va
ijtimoiy xizmatlar · Avtomobil texnologiyasi (Car Technology) · Aviatsiya texnik
xizmatlari · Logistika va yuk tashish

**Fan-ta'lim** — Yosh tadqiqotchilar · Yosh olimlar · Xorijiy tillar · Ilmiy unvon sohiblari

**Startaplar** — Xalqaro startap tanlovi g'oliblari · Respublika va mahalliy startap
tanlovi g'oliblari · Kasbiy ta'lim agentligi startap tanlovi g'oliblari

**San'at** — Musiqa · Tasviriy va amaliy san'at · Kinematografiya
*(the doc's example paragraph says "Ashula va raqs" where the reference list says
"Musiqa" — confirm which term the Agency wants)*

**Sport** — Boks · Kikboks · Shaxmat · Voleybol · Yengil atletika · Tennis · Kurash ·
Karate · Kibersport · Taekwondo · Suzish · Ot sporti · Gimnastika · Og'ir atletika ·
Dzyudo · Sambo · Muaytay · MMA · O'zbek jang san'ati

**Ay-Ti va innovatsiya** — Bir million dasturchi · Innovatsion ixtirolar mualliflari ·
Veb-texnologiyalar · Dasturiy yechimlar (Software Applications) · Mobil ilovalar yaratish ·
Kiberxavfsizlik · IT Network Systems Administration · Bulutli texnologiyalar

**Kitobxonlik va intellektual o'yinlar** — Kitobxonlik · Ijodiy va intellektual tanlovlar
g'oliblari · Yosh ijodkorlar

**Dizayn va arxitektura** — Landshaft dizayni · Grafik va libos dizaynerlari · Yosh
arxitektorlar
*(the doc reads "Landshaft va veb dasturlash", which appears to be a typo and overlaps the
IT direction — confirm)*

**Harbiy tayyorgarlik** — Shunqorlar · Yosh chegarachilar · Yosh qutqaruvchilar · Boshqa

**Jamoatchilik va yetakchilik** — Volontyorlar · NNTlar va klublarning faol a'zolari

**Jurnalistika va multimedia** — Foydali internet kontent yaratuvchilari · Yosh animator ·
Illustratorlar

### Sertifikatlar

> **Added beyond the concept doc**, per an explicit ask to make the yo'nalish tree
> as deep as real credentials allow (e.g. Fan-ta'lim → Ingliz tili →
> IELTS/CEFR/TOEFL). Full list lives in
> `backend/apps/directories/migrations/0004_seed_certificates.py` — not
> reproduced here since it's ~315 rows. Only sohalar with a genuine, real-world
> named credential get this tier; the rest stay leaves graded by Level/Result
> alone, same as before.
>
> - **Fan-ta'lim** — "Xorijiy tillar" is deactivated and replaced by one Field
>   per language (Ingliz, Rus, Nemis, Fransuz, Xitoy, Arab, Turk, Koreys, Yapon,
>   Ispan tili), each carrying its real exam bands (IELTS/TOEFL/Cambridge English,
>   TRKI, Goethe-Zertifikat/TestDaF, DELF/DALF, HSK, TÖMER, TOPIK, JLPT, DELE).
> - **Ay-ti va innovatsiya** — industry certifications per existing soha
>   (CompTIA, Cisco CCNA, AWS/Azure/GCP, Oracle Java, Meta, Python Institute).
> - **Sport** — the same real Uzbek/ex-Soviet sport-rank ladder (III/II/I toifa →
>   sport ustaligiga nomzod → sport ustasi → xalqaro toifadagi sport ustasi)
>   applied to every sport soha.
> - **Kasbiy tanlovlar** — malaka toifalari (2- through 6-toifali mutaxassis)
>   applied to every trade soha.
> - **Dizayn va arxitektura** — Adobe/Autodesk certifications on the two
>   design-tool sohalar.

### Darajalar

Mahalliy (tuman/shahar bosqichi g'oliblari) · Hududiy (Qoraqalpog'iston Respublikasi,
viloyatlar, Toshkent shahri) · Respublika · Xalqaro · Osiyo · Jahon · Olimpiada ·
Paralimpiada

### Natijalar

Gran-pri · 1-o'rin · 2-o'rin · 3-o'rin · Faol ishtirokchi

---

## 9. Student base integration

The doc's first step is *"tegishli bazalar bilan integratsiya qilish"* — but does not name
the base or the mechanism. **This is the largest unknown in the project.** Build behind an
interface so the answer can arrive late:

```python
class StudentSource(Protocol):
    def fetch(self, since: datetime | None) -> Iterable[StudentRecord]: ...
```

Ship two implementations:

1. `XlsxStudentSource` — operator uploads a spreadsheet. Works on day one, unblocks the
   pilot, and remains useful as a fallback.
2. `HttpStudentSource` — hits the Agency's API once its shape is known.

Import is **idempotent on `external_id`**: create, update, or mark `is_studying=False`.
Never delete a student who has a `GiftedRecord`. Every run produces an `ImportBatch` with
a downloadable error report.

---

## 10. Non-functional requirements

- **Uzbek Latin UI by default**, Russian toggle. All directory names carry both.
  No user-facing English.
- **Low-bandwidth first.** The audience is texnikums across all regions. Server-side
  pagination, no unbounded lists, lazy-load documents, gzip/brotli, budget < 300 KB JS
  on first paint.
- **Search** on F.I.O must handle both `o'`/`o`, `g'`/`g` and Cyrillic input — normalise
  on write into a `search_vector` column, use `pg_trgm` for fuzzy match.
- **Phone** normalised to `+998XXXXXXXXX` on save; displayed as `(99) 999-99-99` per the doc.
- **Soft delete** everywhere (`deleted_at`), because this is a government record.
- **Backups**: nightly `pg_dump` plus WAL archiving; uploaded PDFs backed up separately.
- **Rate limits**: 5 login attempts / 15 min, 20 uploads / hour per student.
- **Security**: DEBUG off, secrets from env, CSP, HSTS, no direct media URLs, all file
  downloads permission-checked, CSRF on cookie-auth endpoints.

---

## 11. Build order

| Phase | Deliverable | Done when |
|---|---|---|
| 0 | Repo, local Postgres/Redis + Django + Vite, CI, linting | `manage.py runserver` + `pnpm dev` serve both |
| 1 | Custom user, roles, scope permissions, login page, forced password change | An operator and a student can log in and see different shells |
| 2 | Geo + texnikum models, SOATO import, directory models + seed migration | Cascading yo'nalish → soha select works from the API |
| 3 | Student import (XLSX source), account generation | A spreadsheet of students becomes working cabinets |
| 4 | Student cabinet: anketa, achievements, PDF upload, submit | A student can submit a complete anketa with proof |
| 5 | Review queue, approve/reject/return, audit log | The "iqtidorli" button creates a `GiftedRecord` |
| 6 | Registry table with per-row save, offline queue, conflict handling, list lock | Kill the network mid-edit; nothing is lost |
| 7 | Reports 1–4, XLSX export | Numbers match a hand count on seed data |
| 8 | Admin directory editor, password reset, import batches UI | An admin adds a new soha without a deploy |
| 9 | Hardening: rate limits, backups, load test at 100k students | Registry page < 500 ms at scale |

---

## 12. Open questions for the Agency

1. Which is the **12th yo'nalish**?
2. San'at: **"Musiqa"** or **"Ashula va raqs"**?
3. Dizayn va arxitektura: is **"Landshaft va veb dasturlash"** meant to be landshaft dizayni?
4. What are **report tables 1–3**? Only the 4th is described.
5. Which **database** is the student base integrated with, and by API or file?
6. Can an operator create a registry row for a student who never filled an anketa?
7. Is the registry **per academic year** (re-filled annually) or cumulative?
8. Who may **reverse an approval**, and does the student see the rejection reason?
9. Should students see the **public list** of gifted youth, or is it internal only?
10. Retention: how long are proof PDFs kept after graduation?
