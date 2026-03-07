# Feature Specification: Streamlit Login & Access Protection

**Feature Branch**: `001-streamlit-login`
**Created**: 2026-03-06
**Status**: Draft
**Input**: User description: "I want to add a simple login feature to my streamlit a2a_app.py. I am doing this project as a study project, but it should follow good practices. I want to deploy this agent team on GCP Cloud Run. I want to learn the end-to-end workflow to get things into production. Before deploying, I need to give a minimum safety so people don't find my link and over-use my LLM keys."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Password-Gated UI Access (Priority: P1)

A developer (the project owner) visits the deployed Streamlit app URL on GCP Cloud Run.
Before seeing any chat interface, they are presented with a login screen asking for a
password. After entering the correct password, they are granted access to the full
`a2a_app.py` interface and can interact with the multi-agent system normally. An incorrect
password shows an error message and keeps the user on the login screen.

**Why this priority**: This is the core security gate. Without it, any person who
discovers the Cloud Run URL can use the app and drain LLM API quota. Every other story
depends on this gate existing first.

**Independent Test**: Can be fully tested by deploying or running the app locally with a
`STREAMLIT_APP_PASSWORD` env var set, navigating to the app, and verifying that the chat
interface is not reachable without the correct password.

**Acceptance Scenarios**:

1. **Given** the app is running and no session is authenticated, **When** a user visits the URL, **Then** they see a login form and no agent chat UI.
2. **Given** a login form is displayed, **When** the user enters the correct password and submits, **Then** the full agent chat interface is shown.
3. **Given** a login form is displayed, **When** the user enters an incorrect password and submits, **Then** an error message is shown and the chat interface remains hidden.
4. **Given** an authenticated session, **When** the user refreshes the page, **Then** they remain logged in without re-entering the password.

---

### User Story 2 - Logout Capability (Priority: P2)

A logged-in user wants to end their session. They click a visible "Logout" button, which
clears their session and returns them to the login screen.

**Why this priority**: Good security practice requires the ability to revoke a session.
Even for a study project targeting a single owner, a logout mechanism demonstrates proper
session hygiene and is needed before considering the feature production-ready.

**Independent Test**: Can be tested by logging in, clicking the logout button, and
verifying the login screen reappears with no access to the chat UI.

**Acceptance Scenarios**:

1. **Given** a user is authenticated, **When** they click the "Logout" button, **Then** their session is cleared and the login screen is shown.
2. **Given** a user logs out and the login screen is shown, **When** they navigate back via browser history, **Then** the chat interface is not accessible without re-authenticating.

---

### User Story 3 - Production-Ready Password Configuration (Priority: P3)

A developer is preparing the app for GCP Cloud Run deployment. They configure the app
password by setting a single environment variable (`STREAMLIT_APP_PASSWORD`) without
any code changes. The app reads this variable at startup and uses it as the password.
If the variable is missing or blank, the app refuses to operate and displays a clear
configuration error — it must never silently allow unauthenticated access.

**Why this priority**: Good practices for Cloud Run require secrets to be injected via
environment variables (or Secret Manager), not hardcoded. This story ensures the feature
is deployment-ready and that an accidental misconfiguration does not silently expose the app.

**Independent Test**: Can be tested by running the app with the env var unset and
verifying clear error feedback, then setting it and verifying normal login behavior.

**Acceptance Scenarios**:

1. **Given** the app starts with `STREAMLIT_APP_PASSWORD` set to a non-empty value, **When** a user visits the app, **Then** the standard login flow applies.
2. **Given** the app starts without `STREAMLIT_APP_PASSWORD` defined, **When** the app initializes, **Then** it displays a clear error message indicating misconfiguration rather than silently allowing unauthenticated access.

---

### Edge Cases

- What happens when the user submits an empty password field? → Error message shown; access denied.
- What happens if `STREAMLIT_APP_PASSWORD` is set to a blank string? → Treated as misconfiguration; app blocks access with a clear error.
- What happens if the user opens the app in a second browser tab after logging in? → Both tabs share the same session state; both have access.
- What happens when the session state is lost (e.g., server restart on Cloud Run)? → User is returned to the login screen on next request.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The app MUST display a password login form to any unauthenticated visitor before rendering any agent chat UI.
- **FR-002**: The app MUST grant access to the full chat interface only after successful password verification.
- **FR-003**: The app MUST show a clear, non-technical error message when an incorrect password is entered.
- **FR-004**: The app MUST persist the authenticated state within a browser session so the user does not need to re-enter the password on page refresh.
- **FR-005**: The app MUST provide a visible "Logout" button that clears the authenticated session and returns the user to the login screen.
- **FR-006**: The app MUST read the access password exclusively from the `STREAMLIT_APP_PASSWORD` environment variable; the password MUST NOT be hardcoded in source files.
- **FR-007**: The app MUST refuse to operate in an unprotected state if `STREAMLIT_APP_PASSWORD` is absent or blank, displaying a configuration error to the visitor.

### Key Entities

- **Session State (Authentication Flag)**: A boolean flag stored in the app's client session indicating whether the current visitor has authenticated. Cleared on logout or session expiry.
- **App Password**: A secret string used to verify visitor identity. Sourced exclusively from an environment variable; never stored in source code or logs.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of visits to the app URL by unauthenticated users are blocked from accessing the chat interface.
- **SC-002**: A password-authenticated user can reach the chat interface in under 10 seconds from page load.
- **SC-003**: Changing the access password requires only an environment variable update and app restart — zero code changes.
- **SC-004**: An app started without a configured password never silently exposes the chat interface; misconfiguration is visibly communicated to the operator.
- **SC-005**: A logged-out user cannot access the chat interface by navigating with the browser back button.

## Assumptions

- A single, shared password (one credential for the owner) is sufficient — no per-user accounts, no roles, no user database.
- The login screen does not need branding beyond a simple password input and submit button.
- Session lifetime follows Streamlit's default browser-session scope; persistent cross-session login (e.g., "remember me") is out of scope for this feature.
- Rate-limiting or lockout after failed attempts is out of scope for this study project (GCP Cloud Run IAM and the obscure URL provide additional defense-in-depth).
- On GCP Cloud Run, `STREAMLIT_APP_PASSWORD` MUST be delivered via GCP Secret Manager mounted as an environment variable (`--set-secrets`). Plain `--set-env-vars` is prohibited for this secret.
- In local development, `STREAMLIT_APP_PASSWORD` is delivered via the `.env` file (loaded by `python-dotenv`). No minimum password strength is enforced at the app level; the owner is responsible for choosing a strong password.
- No minimum password strength is enforced at the app level; the owner is responsible for choosing a strong password.
