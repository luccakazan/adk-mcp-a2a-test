# Data Model: Streamlit Login & Access Protection

**Feature**: 001-streamlit-login
**Date**: 2026-03-06

---

## Entities

### AuthSession

**What it represents**: The authentication state of a single browser session. Stored
entirely in Streamlit's `st.session_state` — a per-browser-tab, in-memory dictionary
that Streamlit manages automatically. There is no server-side persistence; the state
lives only as long as the browser tab is open and connected to the Streamlit server.

| Field | Type | Default | Description |
|---|---|---|---|
| `authenticated` | `bool` | `False` | Whether the current visitor has passed the password check in this session. |

**Lifecycle**:
1. On first page load → `authenticated` is absent (falsy) → login form shown.
2. On successful password submission → `authenticated` set to `True` → chat UI shown.
3. On logout button click → `authenticated` set to `False`, `st.rerun()` called → login form shown again.
4. On browser tab close / server restart → `st.session_state` is destroyed → next visit starts at step 1.

**Validation rules**:
- `authenticated` is only set to `True` by `check_password()` returning `True`.
- `check_password()` only returns `True` when `hmac.compare_digest(submitted, expected)` is `True` AND `expected` is a non-empty string.

**State transitions**:

```
[Unauthenticated]
      │
      │  check_password() == True
      ▼
[Authenticated]
      │
      │  logout button clicked
      ▼
[Unauthenticated]
```

---

### AppPassword (Configuration Entity)

**What it represents**: The shared access credential for the app. This is not a stored
data entity — it exists only as a runtime configuration value read from the environment.

| Attribute | Value |
|---|---|
| Source | `STREAMLIT_APP_PASSWORD` environment variable |
| Scope | Process-wide (shared across all sessions on the same server instance) |
| Persistence | None — injected at container startup by Cloud Run or `.env` file |
| Mutability | Read-only at runtime; change requires env var update + server restart |

**Constraint**: Must be a non-empty string. If absent or blank at startup, the app enters
an error state and displays a misconfiguration message to all visitors.

---

## State Interactions

The two entities interact only through the `check_password()` helper:

```
AppPassword (env var)  ──read──►  check_password(submitted, expected)
                                          │
                                  hmac.compare_digest
                                          │
                                  returns True/False
                                          │
                                          ▼
                              AuthSession.authenticated (session_state)
```

`check_password()` is a pure function with no side effects. It does NOT write to
`st.session_state` directly — the caller (`main()`) is responsible for updating session
state based on the return value. This isolation is what makes it unit-testable.
