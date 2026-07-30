# CLAUDE.md

Instructions for Claude Code working on the **Iqtidorli yoshlar (Profi Youth)** platform.

Read `SPEC.md` before writing anything. It is the source of truth for the domain.
If code and SPEC.md disagree, SPEC.md wins — or the spec gets updated in the same commit.

---

## What this project is

A government registry for the Kasbiy ta'lim agentligi of Uzbekistan. Texnikum students
declare achievements in a personal cabinet, attach PDF proof, and a responsible officer
approves them into the "gifted youth" base. The data rolls up into reports at texnikum,
region and republic level.

The users are administrative staff in texnikums across all regions of Uzbekistan, often on
slow or unreliable connections. **Losing their typed work is the worst possible failure.**

---

## Stack

- **Backend:** Python 3.12, Django 5, Django REST Framework, PostgreSQL 16
- **Frontend:** React 18, Vite, TypeScript, Tailwind CSS, TanStack Query, React Router
- **Async:** Celery + Redis (imports, XLSX exports only — nothing user-blocking)
- **Dev:** local Postgres 16 + Redis (Homebrew services), `uv` for Python deps, `pnpm` for JS
- **Test:** pytest + pytest-django + factory_boy · Vitest + Testing Library

Do not add a dependency without saying why in the commit message. No GraphQL, no
microservices, no Redux — TanStack Query holds server state and `useState` holds the rest.

---

## Repository layout

```
backend/
  config/               settings/{base,dev,prod}.py, urls.py, celery.py
  apps/
    accounts/           User, roles, scope permissions, auth views
    geo/                Region, District, Mahalla, Texnikum, SOATO import
    directories/        Direction, Field, Level, Result + seed migration
    students/           StudentProfile, import sources, ImportBatch
    applications/        Application, Achievement, AchievementDocument, state machine
    registry/            GiftedRecord, per-row save, lock/unlock
    reports/              report queries, XLSX export
    audit/                AuditLog, middleware
  tests/
frontend/
  src/
    api/                generated types + typed fetch client, one file per resource
    features/
      auth/  cabinet/  review/  registry/  reports/  admin/
    components/         shared UI primitives only
    lib/                offline queue, formatters, i18n
    locales/            uz.json, ru.json
docs/
  SPEC.md
```

One Django app per bounded context. An app never imports models from another app's
internals — go through a service function in that app's `services.py`.

---

## Commands

```bash
brew services start postgresql@16 redis   # once per machine; createuser -s kta && createdb -O kta kta
cd backend && uv run python manage.py runserver
cd frontend && pnpm dev                   # everything, two terminals

uv run pytest                             # backend tests (run from backend/)
uv run python manage.py makemigrations
uv run ruff check --fix . && uv run ruff format .
uv run mypy .
cd frontend && pnpm test && pnpm lint && pnpm tsc --noEmit
```

Run the linters and the type checker before declaring a task done. Do not commit with a
failing test suite.

---

## Non-negotiable rules

### Domain

1. **Directories are database rows, not enums.** Yo'nalish, soha, daraja and natija are
   editable by admins at runtime. Never write `class Direction(models.TextChoices)`.
   Never hardcode a soha name in a query — look it up by `code`.
2. **Directory entries are deactivated, never deleted.** Historical records must remain
   readable.
3. **A student has many achievements.** The concept doc's "izoh: qo'shimcha yutuqlar"
   column is a spreadsheet workaround for a one-to-many relationship. Model it properly.
4. **Registry rows carry snapshots.** F.I.O, texnikum, course, mahalla and phone are copied
   onto `GiftedRecord` at save time. A report for 2025 must show what was true in 2025.
5. **Approval is the "iqtidorli" button.** It is a state transition, it names the approver,
   it timestamps, it writes an audit entry, and it creates the `GiftedRecord`.
6. **Validate `field.direction == direction`** on every achievement write. The cascading
   select is a UI convenience; the server enforces it.

### Data safety

7. **Every registry row saves independently.** `PATCH /registry/records/{id}/`. Never a
   bulk form submit. Never a save that touches rows the user did not edit.
8. **Optimistic locking on every mutable row.** Client sends `version`; a mismatch returns
   `409` with the current server state. Never last-write-wins.
9. **Accept `Idempotency-Key`** on all registry and application mutations, store the key
   with the response for 24h, and replay rather than re-apply.
10. **Unsaved edits go to IndexedDB immediately**, keyed by record id, and flush when the
    connection returns. Show the row's state clearly: unsaved / saved (with time) / conflict.
11. **Soft delete only** (`deleted_at`). This is a government record. A default manager
    filters deleted rows; an `all_objects` manager does not.
12. **Imports are idempotent on `external_id`.** Re-running an import must not duplicate
    students or orphan their records.

### Security

13. Uploads: PDF only, checked by magic bytes not extension, ≤ 10 MB, ≤ 5 per achievement,
    stored outside the web root, served through a permission-checked view.
14. Every queryset is scope-filtered through the shared permission mixin. A texnikum
    operator must never be able to read another texnikum's data by guessing an id.
    Write a test for exactly that on every list and detail endpoint.
15. No secrets in the repo. `django-environ`, `.env.example` committed, `.env` ignored.
16. No `print()` for diagnostics — use `structlog`. Never log passwords, tokens, or
    full phone numbers.

### Frontend

17. **Uzbek Latin is the default language.** All strings go through i18n from the first
    commit — no hardcoded text, not even in a "temporary" component. Russian is the second
    locale. No user-facing English anywhere.
18. Handle the apostrophe correctly: `o'`, `g'`, `'` are `ʻ`/`ʼ` in proper Uzbek Latin.
    Normalise on input, search must match regardless of which the user typed, and Cyrillic
    input must find Latin records.
19. Server-side pagination on every table. Never fetch an unbounded list.
20. Format phones as `(99) 999-99-99` for display, store as `+998XXXXXXXXX`.
21. Loading, empty, error and offline states for every screen. "Offline" is a first-class
    state here, not an edge case.

---

## How to work

- **Work through the phases in SPEC.md §11, in order.** Do not start phase 5 with phase 3
  half-finished. Finish, test, then move.
- **Before a phase, restate what you're about to build and what "done" looks like.** After,
  say what you actually built and what you deliberately left out.
- **Ask when the spec is ambiguous.** SPEC.md §12 lists ten known open questions. If you
  hit an eleventh, add it there and pick the reversible option — do not silently invent a
  business rule.
- **Migrations are reviewed like code.** Never `--fake` a migration to get past an error.
  Never edit an applied migration; add a new one.
- **Tests that matter here:** the application state machine, scope isolation per role,
  concurrent row saves (two clients, one wins with 409), import idempotency, and report
  totals against hand-counted fixtures.
- **Seed data lives in a data migration**, not a `loaddata` fixture the deploy might skip.
  All directory values are in SPEC.md §8.
- Small commits, imperative Uzbek-or-English subject lines, one concern each.

---

## Things that will look like bugs but are not

- Directory tables are queried on nearly every request. That is intentional; cache them in
  Redis with a version key bumped on directory edit rather than hardcoding the values.
- `GiftedRecord` duplicates fields from `StudentProfile`. Intentional — see rule 4.
- The registry endpoint returns `version` on every row and the client echoes it back.
  Intentional — see rule 8.

---

## Things not to do

- Do not build public student registration. Accounts come from the imported base only.
- Do not add an email flow. Students do not reliably have verified email addresses.
- Do not "clean up" the audit log or make it deletable.
- Do not put business logic in serializers or views. It goes in `services.py`.
- Do not generate placeholder Lorem Ipsum data in anything that could reach production.
- Do not skip the XLSX export as a "phase 2 feature". This domain is spreadsheet-shaped
  and the Agency will ask for it on day one.

---

## What exists now

**Phase status:** Phase 0 (scaffold) and Phase 1 (accounts/auth) done. Phase 2 (finish
geo, build directories) next.
### Models
- `geo.Region` — name, soato_code (unique), is_active.
- `geo.District` — region FK, name, soato_code (unique), is_active.
- `geo.Texnikum` — district FK, name, short_name, code (unique), is_active.
  Pulled forward from Phase 2 as bare schema (User needs the FKs); no SOATO import,
  seed data, or `Mahalla` yet.
- `accounts.User(AbstractBaseUser)` — login (USERNAME_FIELD), role (TextChoices, see
  Decisions), texnikum FK (nullable), region FK (nullable), is_active,
  must_change_password (default True), last_login_ip, external_auth_provider/id
  (unused OneID seam), created_at. `is_staff`/`is_superuser` are properties off
  `role == SUPERADMIN`, not columns. No `PermissionsMixin`.
### Endpoints (all under `/api/v1/`)
- `POST auth/login/` — AllowAny. Locks out after 5 failures/15min, per login and IP.
- `POST auth/refresh/` — AllowAny; needs the refresh cookie + `X-CSRFToken` header.
- `POST auth/logout/` — AllowAny, same CSRF requirement; blacklists the refresh token.
- `POST auth/change-password/` and `GET me/` — IsAuthenticated, bypass the gate below.
- `GET health/` — AllowAny. `/admin/` — Django admin, SUPERADMIN only (`is_staff`).
### Conventions
- `apps/accounts/permissions.py`: `PasswordNotExpired` is a global default permission
  — blocks every view until `must_change_password` is False unless the view overrides
  `permission_classes` (see `MeView`/`ChangePasswordView`).
- `HasRole(*roles)`, same file — RBAC factory, e.g.
  `permission_classes = [HasRole(User.Role.TEXNIKUM_ADMIN)]`.
- **No scope-filtering queryset mixin yet** (spec rule 14) — no scoped resource exists
  to filter. Build it with the first texnikum/region-scoped list endpoint (Phase 4+).
- `accounts/services.py` has the cache-backed login-lockout counters; `create_user`
  management command is the only way to create non-imported accounts.
- Frontend: `src/api/client.ts` (`apiFetch`) handles the bearer token, one-shot
  401-retry via refresh, `X-CSRFToken` on non-GET. `AuthContext.tsx` exports
  `useAuth()`/`STAFF_ROLES`. `RequireAuth.tsx` is the route guard (`allowedRoles`,
  `allowPasswordChangePending`). Reuse these, don't build a second one.
### Decisions not in SPEC.md
- `User.role` is a `TextChoices`, not a directory row — exception to rule 1. Roles are
  the fixed, code-level table in spec §2, not agency-editable data.
- CSRF on refresh/logout is enforced manually (`_enforce_csrf()`), not `@csrf_protect`:
  the decorator ran before the token-presence check, so an anonymous first visit got
  Django's HTML CSRF page instead of a clean 401.
- `AUTH_PASSWORD_VALIDATORS` explicitly set (Django's real default is `[]`).
- Login-lockout cache is `LocMemCache` (per-process) — needs a shared backend once
  Redis exists (comment left in `base.py`).
- `ChangePasswordSerializer` rejects `new_password == old_password` always, not just
  during a forced change.
- Frontend shows one generic message for any password-validator error other than
  "must differ from old", to avoid untranslated Django text (rule 17).
### Known gaps
- No scope-filtering mixin. No `Mahalla`, SOATO import, or `directories` models.
- `students`/`applications`/`registry`/`reports`/`audit` apps are empty scaffolds.
- Redis/Celery not introduced. `UserAdmin` is dev-convenience only. ESLint warns (not
  errors) on `AuthContext.tsx` exporting a component + hook/consts.
### Commands
- New deps: `djangorestframework-simplejwt`, `django-cors-headers`.
- New optional env vars (working dev defaults): `CORS_ALLOWED_ORIGINS`,
  `CSRF_TRUSTED_ORIGINS` (default `http://localhost:5173`).
- Create a user: `python manage.py create_user <login> <password> --role <ROLE>
  [--texnikum-code X] [--region-soato X] [--no-password-change]`.
- Create a superuser: `python manage.py createsuperuser` (role forced to SUPERADMIN).

# CLAUDE.md

Behavioral guidelines to reduce common LLM coding mistakes. Merge with project-specific instructions as needed.

**Tradeoff:** These guidelines bias toward caution over speed. For trivial tasks, use judgment.

## 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:
- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

## 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

## 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:
- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it - don't delete it.

When your changes create orphans:
- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to the user's request.

## 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals:
- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:
```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

---

**These guidelines are working if:** fewer unnecessary changes in diffs, fewer rewrites due to overcomplication, and clarifying questions come before implementation rather than after mistakes.
