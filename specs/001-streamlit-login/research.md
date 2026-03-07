# Research: Streamlit Login & Access Protection

**Feature**: 001-streamlit-login
**Date**: 2026-03-06
**Status**: Complete — all NEEDS CLARIFICATION resolved

---

## Decision 1: Streamlit Authentication Pattern

**Decision**: Use `st.session_state` boolean flag (`authenticated`) as the sole session
state mechanism. No third-party authentication library.

**Rationale**: The spec defines a single shared password for a single owner (the developer).
`st.session_state` is already used throughout `a2a_app.py` for all other session data,
so adding one more flag is consistent and introduces zero new concepts. Streamlit guarantees
each browser session gets its own `session_state`, so authentication cannot bleed between
sessions.

**Alternatives considered**:
- `streamlit-authenticator` library — rejected: designed for multi-user credential stores
  (YAML config, bcrypt hashes per user). Heavyweight for a single-password scenario and adds
  a dependency. Violates Principle V (Simplicity/YAGNI).
- Cookie-based "remember me" — rejected: out of scope per spec Assumptions section. Cloud Run
  containers can restart at any time, making cross-session persistence unreliable without a
  shared store.

---

## Decision 2: Constant-Time Password Comparison

**Decision**: Use `hmac.compare_digest(submitted_password, app_password)` from Python's
standard library for all password comparisons.

**Rationale**: String equality (`==`) is vulnerable to timing attacks that can leak
information about how many characters match. `hmac.compare_digest` runs in constant time
regardless of where the strings diverge. The `hmac` module is part of Python stdlib —
zero new dependencies needed. Even for a study project, using the correct security
primitive is the correct habit (Principle V: good practices).

**Alternatives considered**:
- Plain `==` comparison — rejected: timing-vulnerable. While the attack surface is low for
  a single-user study project, there is no reason to use the less-safe approach when the
  correct one is equally simple.
- `bcrypt`/`argon2` hash comparison — rejected: appropriate when storing user passwords in
  a database. Here the password is a runtime secret injected via env var; hashing adds
  complexity with no benefit in this architecture.

---

## Decision 3: Secret Delivery via Environment Variable

**Decision**: The app password is read exclusively from `STREAMLIT_APP_PASSWORD` environment
variable. If the variable is absent or blank, the app renders a clear misconfiguration
error and blocks all access.

**Rationale**: Environment variables are the canonical 12-Factor App pattern for runtime
secrets. They are natively supported by GCP Cloud Run (set at deploy time via `--set-env-vars`
or in the Cloud Run console) and by local development (`.env` file via `python-dotenv`, which
is already a dependency). This satisfies FR-006 and FR-007 and requires zero code changes
to rotate the password.

**Alternatives considered**:
- Hardcoded password — rejected: obvious security risk; fails FR-006; requires a code deploy
  to rotate.
- Config file in repo — rejected: secrets should never be committed to source control.
- Plain Cloud Run env var — viable shortcut but the value is visible in plaintext in the
  GCP Console to anyone with Cloud Run Viewer IAM. Rejected in favour of Secret Manager
  (see Decision 4).

---

## Decision 4: GCP Cloud Run Secret Strategy

**Decision**: Use **GCP Secret Manager** from day one. `STREAMLIT_APP_PASSWORD` is stored
as a Secret Manager secret and mounted into the Cloud Run service at deploy time via
`--set-secrets`. The app code reads it from the environment variable of the same name —
no code-level change needed — but the value is never stored as a plain Cloud Run env var.

**Rationale**: Secret Manager costs effectively nothing at study-project scale (<10k access
operations/month is free tier) and provides meaningful improvements over plain env vars:
- The secret value is **not visible** in the Cloud Run Console to anyone with only Viewer IAM.
- Rotation requires updating the secret version — no redeployment, just a traffic update.
- Audit log of every access is available in Cloud Logging automatically.
- Establishing this habit on a study project means zero retrofitting when the project grows.

**Cloud Run deployment with Secret Manager**:
```bash
# Mount the secret as an environment variable named STREAMLIT_APP_PASSWORD
gcloud run deploy streamlit-ui \
  --set-secrets STREAMLIT_APP_PASSWORD=streamlit-app-password:latest
```

The app code is identical whether the env var comes from a plain `--set-env-vars` or from
`--set-secrets`. The secret name in Secret Manager is `streamlit-app-password`.

**Alternatives considered**:
- Plain `--set-env-vars` — rejected: secret visible in Cloud Run Console in plaintext;
  no audit trail; no access control at the secret level.

---

## Decision 5: Login Logic Isolation (Testability)

**Decision**: Extract `check_password(submitted: str, expected: str) -> bool` as a pure
stdlib function (no Streamlit imports) inside `ui/a2a_app.py`. This function is imported
and tested directly in `tests/test_login.py` using pytest without needing to run Streamlit.

**Rationale**: Constitution Principle IV requires test coverage. Streamlit UIs cannot be
tested with `test_client.py` in the same way as A2A agents (no HTTP endpoint). Extracting
the security-critical logic into a pure function is the right abstraction: it keeps the
implementation simple (one file change), makes the security primitive independently
verifiable, and satisfies the test mandate without over-engineering.

**Alternatives considered**:
- Playwright/Selenium browser integration test — viable but heavyweight for a study project;
  adds a dev dependency. Rejected as overkill for a pure function that wraps `hmac.compare_digest`.
- No tests — rejected: Principle IV is NON-NEGOTIABLE per the constitution.

---

## Decision 6: No New Runtime Dependencies

**Decision**: Zero new entries in `requirements.txt`. All implementation uses Python stdlib
(`hmac`, `os`) and the existing `streamlit` dependency.

**Rationale**: The feature can be fully implemented with what is already installed. Adding
dependencies has maintenance cost (security vulnerabilities, version conflicts, update burden).
Principle V (Simplicity) and the constitution's rule about documenting new dependencies both
push toward the zero-dependency approach.

---

## NEEDS CLARIFICATION Resolution Summary

All unknowns from Technical Context are resolved:

| Unknown | Resolution |
|---|---|
| Auth library choice | None needed — stdlib + session_state |
| Password storage mechanism | Env var `STREAMLIT_APP_PASSWORD` |
| Timing-safe comparison | `hmac.compare_digest` |
| Cloud Run secret strategy | Env var initially; Secret Manager upgrade path documented |
| Test approach for UI | Pure function extraction + pytest unit test |
| New dependencies | None |
