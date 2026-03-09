# Research: Frontend A2A Migration with Password Gate

**Feature**: 004-frontend-a2a-login-migration  
**Date**: 2026-03-08

## R1: Primary UI Entrypoint Strategy

**Decision**: Make `frontend/` (Next.js app) the primary user-facing interface and treat `ui/a2a_app.py` as legacy fallback/reference only.

**Rationale**: The new v0-generated app is already imported and contains dedicated auth/chat routes, while the migration objective explicitly requires moving off the legacy Streamlit path.

**Alternatives considered**:
- Keep both UIs as equal entrypoints: rejected because it splits usage and operational ownership.
- Keep Streamlit as primary and use Next.js only for experiments: rejected because it does not satisfy migration intent.

## R2: Authentication Model

**Decision**: Use server-side password validation via `POST /api/auth/login` and an HTTP-only auth cookie (`agent-auth`) checked by middleware for protected routes.

**Rationale**: Current frontend already implements this pattern, it is env-driven (`AUTH_PASSWORD`), and satisfies the requirement for a password set via environment variable without introducing user account complexity.

**Alternatives considered**:
- Client-only password check in browser state: rejected due to weaker security and easy bypass.
- Full user account system (email/password or OAuth): rejected as out of scope and unnecessary for controlled access.

## R3: Frontend-to-Agent Communication Pattern

**Decision**: Preserve A2A communication by using the frontend A2A client (`frontend/lib/hostAgentClient.ts`) and keep `/api/chat` as server proxy option for environments needing server-side forwarding.

**Rationale**: This preserves protocol continuity and supports both direct and proxied communication modes with minimal migration risk.

**Alternatives considered**:
- Replace A2A with custom REST contract: rejected because it breaks existing communication model and spec intent.
- Force proxy-only mode: rejected because direct A2A path is already implemented and useful for simpler deployments.

## R4: Environment Variable Naming for Login

**Decision**: Standardize on `AUTH_PASSWORD` for frontend login gate, while documenting mapping from existing `STREAMLIT_APP_PASSWORD` during deployment transition.

**Rationale**: The new frontend already reads `AUTH_PASSWORD`; explicit mapping avoids ambiguity during migration and keeps deployment scripts adaptable.

**Alternatives considered**:
- Reuse `STREAMLIT_APP_PASSWORD` directly in frontend code: rejected to avoid coupling new app semantics to legacy naming.
- Hardcode fallback passwords only: rejected for security and operational reasons.

## R5: Cloud Run Migration Scope

**Decision**: Keep backend agents (`host-agent`, `notion-agent`, `elevenlabs-agent`) unchanged in service role and migrate only the UI surface plus related deployment wiring.

**Rationale**: This minimizes risk by preserving stable agent contracts while replacing the user interface layer.

**Alternatives considered**:
- Rebuild backend agent endpoints in Next.js API routes: rejected because it duplicates agent responsibilities.
- Merge agents into one monolith service: rejected due to constitution conflict with agent-first design.

## R6: Error and Availability Handling

**Decision**: Require explicit user-facing error states for invalid password, unavailable agent, and A2A timeout/failure conditions.

**Rationale**: The spec requires clear feedback for failures and migration success depends on user trust in the new interface.

**Alternatives considered**:
- Generic failure message for all errors: rejected because it harms diagnosability and operations.
- Silent retries with no UI feedback: rejected because users cannot distinguish delays from failures.

## Migration Parity Matrix

| Legacy behavior (`ui/a2a_app.py`) | New frontend behavior | Status |
|---|---|---|
| Password gate before chat access | `/login` + middleware route protection with auth cookie | Covered |
| A2A message send to host agent | `frontend/lib/hostAgentClient.ts` `sendA2ARequest` | Covered |
| Task-based continuation (taskId polling) | `chat-shell` + `subscribeToAgentStream` with polling fallback | Covered |
| Conversation continuity (`contextId`) | `chat-shell` stores and resends `contextId` in payload | Covered |
| Explicit timeout/unavailable feedback | Message list renders timeout/unavailable labeled errors | Covered |
| Operational fallback path | `ui/a2a_app.py` documented as fallback-only | Covered |
