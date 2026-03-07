---
description: "Task list for Streamlit Login & Access Protection"
---

# Tasks: Streamlit Login & Access Protection

**Input**: Design documents from `specs/001-streamlit-login/`
**Prerequisites**: plan.md ✅ spec.md ✅ research.md ✅ data-model.md ✅ contracts/env-vars.md ✅ quickstart.md ✅

**Tests**: Included — Constitution Principle IV (Test-First) is NON-NEGOTIABLE and `check_password()` is explicitly designated a testable pure function in plan.md.

**Organization**: Tasks grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel with other [P]-marked tasks in the same phase (different functions/concerns)
- **[Story]**: Which user story this task belongs to (US1, US2, US3)
- Exact file paths included in all descriptions

## Path Conventions

- **UI source**: `ui/` at repository root
- **Tests**: `tests/` at repository root (existing pytest directory)
- **Root docs**: `.env.example` at repository root

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Extend the onboarding contract so new developers know the secret is required.

- [X] T001 Add `STREAMLIT_APP_PASSWORD=your-app-password-here` entry to `.env.example`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core authentication primitives that US1, US2, and US3 all depend on. No user story work can begin until both tasks are complete.

**⚠️ CRITICAL**: `check_password()` must exist before any test can be written; `authenticated` in session state must exist before any login gate can be wired.

- [X] T002 Add `if 'authenticated' not in st.session_state: st.session_state.authenticated = False` inside `initialize_session_state()` in `ui/a2a_app.py`
- [X] T003 Implement `check_password(submitted: str, expected: str) -> bool` using `hmac.compare_digest` (stdlib `import hmac`) — return `False` immediately if `expected` is blank — in `ui/a2a_app.py`

**Checkpoint**: Foundation ready — US1, US2, US3 implementation can now proceed in order.

---

## Phase 3: User Story 1 — Password-Gated UI Access (Priority: P1) 🎯 MVP

**Goal**: Every unauthenticated visitor sees a login form. Correct password grants access to the chat UI. Incorrect or empty password shows an error and keeps the gate closed. Authenticated state persists for the browser session.

**Independent Test**: Run locally with `STREAMLIT_APP_PASSWORD` set in `.env`, visit `http://localhost:8080`, confirm the chat interface is absent. Enter the correct password, confirm the chat interface appears. Refresh the page, confirm you remain logged in.

### Tests for User Story 1

> **NOTE: Write these tests FIRST — they MUST FAIL before T007–T008 are implemented.**

- [X] T004 [P] [US1] Write `test_check_password_correct()` asserting `check_password("secret", "secret")` returns `True` in `tests/test_login.py` (create file if absent)
- [X] T005 [P] [US1] Write `test_check_password_wrong()` asserting `check_password("wrong", "secret")` returns `False` in `tests/test_login.py`
- [X] T006 [P] [US1] Write `test_check_password_empty_submitted()` asserting `check_password("", "secret")` returns `False` in `tests/test_login.py`

### Implementation for User Story 1

- [X] T007 [US1] Implement `show_login_page(app_password: str) -> None` in `ui/a2a_app.py`: render `st.title("🔐 Login")`, `st.text_input(..., type="password")`, submit button; on submit call `check_password()` and set `st.session_state.authenticated = True` on success or call `st.error("Incorrect password.")` on failure
- [X] T008 [US1] Gate `main()` in `ui/a2a_app.py`: immediately after `initialize_session_state()`, read `app_password = os.getenv("STREAMLIT_APP_PASSWORD", "").strip()`; **if `app_password` is blank**, render `st.error("⚠️ App is not configured. STREAMLIT_APP_PASSWORD is not set. Please contact the administrator.")` and call `st.stop()`; **then if `not st.session_state.authenticated`**, call `show_login_page(app_password)` and `st.stop()` to prevent remaining UI from rendering *(this single task fully satisfies FR-007 and SC-004 at MVP scope)*

**Checkpoint**: User Story 1 is fully functional and independently testable. `pytest tests/test_login.py -v` passes. Manual login flow works locally. **SC-004 and FR-007 are fully met at this checkpoint.**

---

## Phase 4: User Story 2 — Logout Capability (Priority: P2)

**Goal**: A logged-in user can click "Logout" in the sidebar to clear their session and return to the login screen. The chat interface is not accessible without re-authenticating.

**Independent Test**: Log in with the correct password, click "🔓 Logout" in the sidebar, verify the login screen reappears and the chat interface is gone.

### Implementation for User Story 2

- [X] T009 [US2] Add "🔓 Logout" button inside the `with st.sidebar:` block in `ui/a2a_app.py`: add `st.divider()` then `if st.button("🔓 Logout"): st.session_state.authenticated = False; st.rerun()`; render the button only when `st.session_state.authenticated` is `True`

**Checkpoint**: User Stories 1 and 2 both work independently. Full session lifecycle (login → use → logout → login) is complete.

---

## Phase 5: User Story 3 — Production-Ready Password Configuration (Priority: P3)

**Goal**: `STREAMLIT_APP_PASSWORD` is the exclusive password source. Missing or blank value shows a clear misconfiguration error and blocks all access — never silently exposes the UI. Cloud Run deployment uses GCP Secret Manager exclusively (no plain `--set-env-vars` for the secret).

**Independent Test**: Run the app with `STREAMLIT_APP_PASSWORD` unset (`STREAMLIT_APP_PASSWORD="" streamlit run ui/a2a_app.py`); verify a misconfiguration error banner appears and no login form is rendered. Set the env var and verify normal login behaviour resumes.

### Tests for User Story 3

> **NOTE: Write this test FIRST — it MUST FAIL before T011 is implemented.**

- [X] T010 [P] [US3] Write `test_check_password_blank_expected()` asserting `check_password("anything", "")` returns `False` (misconfiguration safety) in `tests/test_login.py`

### Implementation for User Story 3

- [X] T011 [US3] Verify that the startup guard implemented in T008 correctly blocks access when `STREAMLIT_APP_PASSWORD=""` is set — run `STREAMLIT_APP_PASSWORD="" streamlit run ui/a2a_app.py` locally and confirm the error banner appears with no login form visible *(T008 already implements the guard; this task is the explicit manual verification step for US3)*
- [ ] T012 [P] [US3] Create `ui/Dockerfile`: `FROM python:3.13-slim`, `WORKDIR /app`, `COPY requirements.txt .` + `RUN pip install --no-cache-dir -r requirements.txt`, `COPY . .`, `EXPOSE 8080`, `CMD ["sh", "-c", "streamlit run ui/a2a_app.py --server.port=${PORT:-8080} --server.address=0.0.0.0"]`

**Checkpoint**: All three user stories are independently functional. App is containerised and ready for GCP Cloud Run deployment with Secret Manager.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Confirm end-to-end correctness and protect existing functionality from regressions.

- [ ] T013 [P] Run `pytest tests/test_login.py -v` and confirm all four test functions (T004–T006, T010) pass
- [ ] T014 [P] Run `pytest -v` (full suite) and confirm no regressions in existing agent integration tests

---

## Dependencies

```
T001            (independent)
T002 → T003     (session init before check_password)
T003 → T004, T005, T006, T010   (tests import check_password — must exist first)
T002, T003 → T007               (show_login_page needs check_password)
T007, T008 → T009               (logout only meaningful after login gate exists)
T011 depends on T008 (startup guard refines the password-read pattern from T008)
T012            (independent — separate file, no code dependencies)
T013, T014      (final — require all prior tasks)
```

### Story Completion Order

```
Phase 2 (Foundation)
    │
    └─► Phase 3 (US1 — MVP) ──► Phase 4 (US2) ──► Phase 5 (US3) ──► Phase 6 (Polish)
```

US4 and US3 phases are sequenced (US2 logout depends on US1 auth state), but T012 (Dockerfile) inside Phase 5 is fully independent of T010–T011.

---

## Parallel Execution Examples

### Phase 3 tests (T004, T005, T006)

All three test functions write to `tests/test_login.py` with no inter-dependencies. Write all three before starting implementation. Combined, they form the complete red test suite for US1.

### Phase 5 (T010, T011, T012)

Once Phase 2 is complete:
- T010 (test for blank expected) — write independently as a new test function
- T011 (startup guard refinement) — requires T008 pattern to be in place
- T012 (Dockerfile) — completely independent; can be created at any point after Phase 1

---

## Implementation Strategy

**MVP** — Complete Phases 1–3 only (T001–T008). This delivers the core security gate: no unauthenticated access to the chat UI. Fully testable locally. ~30 lines added to `ui/a2a_app.py` + new `tests/test_login.py`.

**Increment 2** — Add Phase 4 (T009). Completes the session lifecycle (login → use → logout → login). ~5 lines added.

**Full feature** — Add Phase 5 (T010–T012). Startup guard, explicit misconfiguration error, and Cloud Run Dockerfile. App is deployable to GCP with Secret Manager.

**Suggested commit checkpoints**:

1. After Phase 2: `feat: add check_password helper and authenticated session state`
2. After Phase 3: `feat(US1): password-gated login screen`
3. After Phase 4: `feat(US2): logout button and session clear`
4. After Phase 5: `feat(US3): startup guard + Dockerfile for Cloud Run`
