# Implementation Plan: Streamlit Login & Access Protection

**Branch**: `001-streamlit-login` | **Date**: 2026-03-06 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `specs/001-streamlit-login/spec.md`

## Summary

Add a password-gated login screen to `ui/a2a_app.py` that blocks access to the chat
interface until the correct password is entered. The password is sourced from the
`STREAMLIT_APP_PASSWORD` environment variable, injected via GCP Secret Manager on Cloud Run
(`--set-secrets`; plain `--set-env-vars` is prohibited for this secret). Session state tracks
authentication for the duration of the browser session. A logout button clears the session.
The feature introduces zero new runtime dependencies (only Python stdlib `hmac`). The same
mechanism works locally (`.env` file) and on GCP Cloud Run (Secret Manager). A pure
helper function `check_password()` is extracted to enable pytest unit testing of the
security logic without running Streamlit.

## Technical Context

**Language/Version**: Python 3.13+
**Primary Dependencies**: Streamlit 1.45.1 (already installed), `hmac` (Python stdlib)
**Storage**: N/A — authentication state lives in `st.session_state` (in-memory, per browser session)
**Testing**: pytest 8.4.0 (already installed); unit test of `check_password()` pure function
**Target Platform**: GCP Cloud Run (Linux container, amd64); local macOS for development
**Project Type**: web-service / UI (Streamlit single-page app)
**Performance Goals**: Login check completes in <10ms (local string comparison); negligible overhead compared to agent round-trips
**Constraints**: No new runtime dependencies; no persistent storage; must not log the password; must fail-safe when env var is missing; `STREAMLIT_APP_PASSWORD` delivered via GCP Secret Manager on Cloud Run (never plain `--set-env-vars`)
**Scale/Scope**: Single user (project owner); single shared password; no per-user accounts

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I. Agent-First Design | ✅ PASS | Feature is scoped to `ui/a2a_app.py` (UI layer). No agent module is modified. No new agents added. The UI is not an agent and is not subject to the agent isolation rule. |
| II. A2A Protocol for Inter-Agent Communication | ✅ PASS | The A2A communication path is untouched. Login gating is a pre-condition that fires before any chat UI renders. |
| III. MCP for External Service Integration | ✅ PASS | No external service integrations added. `hmac` is Python stdlib. |
| IV. Test-First — Independent Agent Testing | ✅ PASS | `check_password()` is extracted as a pure function and unit-tested in `tests/test_login.py` with pytest. This satisfies the test mandate without requiring a `test_client.py` for a UI component (which has no A2A endpoint). |
| V. Observability & Simplicity | ✅ PASS | Minimal implementation (~30 lines added to one file + one new test file). No new abstractions. YAGNI applied: single shared password, no roles, no library. |

**Post-Phase-1 re-check**: All gates remain passing. The data model confirms no persistence
layer is added. The contract confirms one new env var only. Design is consistent with all
five principles.

## Project Structure

### Documentation (this feature)

```text
specs/001-streamlit-login/
├── plan.md              # This file
├── research.md          # Phase 0 output — all decisions resolved
├── data-model.md        # Phase 1 output — AuthSession & AppPassword entities
├── quickstart.md        # Phase 1 output — local run + Cloud Run deployment
├── contracts/
│   └── env-vars.md      # Phase 1 output — STREAMLIT_APP_PASSWORD contract
└── tasks.md             # Phase 2 output (created by /speckit.tasks — NOT this command)
```

### Source Code (repository root)

```text
ui/
├── a2a_app.py           # MODIFIED: add check_password(), show_login_page(),
│                        #           gate main() behind auth check, add logout button
└── Dockerfile           # NEW: container definition for Cloud Run deployment

tests/
└── test_login.py        # NEW: pytest unit tests for check_password()

.env.example             # MODIFIED: add STREAMLIT_APP_PASSWORD=your-app-password-here
```

**Structure Decision**: Single-project layout (repo root already uses this structure).
The feature touches exactly two existing files and adds two new files. No new directories
in the source tree.

## Complexity Tracking

> No constitution violations detected. Section intentionally left empty.
