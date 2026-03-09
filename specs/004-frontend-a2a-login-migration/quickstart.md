# Quickstart: Frontend A2A Migration with Password Gate

**Feature**: 004-frontend-a2a-login-migration

## Goal

Run and validate the new frontend as the primary UI for agent communication over A2A, protected by an environment-configured password.

## Prerequisites

1. Python environment ready for agent services.
2. Node.js runtime for Next.js frontend.
3. Required env vars configured.

## Required Environment Variables

### Backend/Agents

- `GOOGLE_API_KEY`
- `NOTION_API_KEY` (if notion flow is used)
- `HOST_AGENT_A2A_URL` when needed by service discovery/deploy chain

### Frontend

- `AUTH_PASSWORD` (required password for login)
- `NEXT_PUBLIC_HOST_AGENT_URL` (or `HOST_AGENT_URL`) to reach host agent
- `NEXT_PUBLIC_HOST_AGENT_API_KEY` or `HOST_AGENT_API_KEY` (optional)

## Local Run

1. Prepare frontend environment file:

```bash
cp frontend/.env.example frontend/.env.local
```

2. Start frontend app first:

```bash
cd frontend
npm install
npm run dev
```

3. In a second terminal, start agent services from repo root:

```bash
python scripts/start_agents.py
```

4. Open the frontend URL (typically `http://localhost:3000`).

5. Login using `AUTH_PASSWORD`.

6. Navigate to `/chat` and send a test message.

## Validation Checklist

1. Unauthenticated access to `/chat` redirects to `/login`.
2. Invalid password returns an authentication error and does not grant access.
3. Valid password grants access and sets auth cookie.
4. Authenticated user can send chat messages and receive host-agent responses.
5. Agent failure or timeout surfaces a clear UI error state.
6. No user-facing task requires opening legacy `ui/a2a_app.py`.

## US1 Acceptance Validation

1. Open `http://localhost:3000/chat` without login and verify redirect to `/login`.
2. Submit empty password and verify validation error.
3. Submit invalid password and verify `401`-style auth error in UI.
4. Submit valid `AUTH_PASSWORD` and verify redirect to `/chat`.
5. Send one chat message and verify assistant content arrives via immediate response or stream.
6. Stop agents and send one chat message to verify explicit unavailable-agent error state.

## Migration Verification Checklist (No Legacy UI Required)

1. Start only `frontend` and backend agent services; do not start `streamlit` UI.
2. Complete login and one full chat turn in `/chat`.
3. Verify context continuity across at least two messages in the same chat session.
4. Verify task-based responses complete via stream or polling fallback.
5. Confirm all operator run instructions can be completed without `ui/a2a_app.py`.

## Cloud Run Validation

1. Ensure deployed frontend runtime has `AUTH_PASSWORD` configured.
2. Ensure frontend has host-agent URL config pointing to Cloud Run host-agent.
3. Verify end-to-end chain:
- login -> frontend chat -> host-agent -> worker agent -> frontend response.
4. Verify unauthenticated access is blocked in hosted environment.

### Hosted Smoke Steps

1. Deploy frontend and dependencies:

```bash
./deploy/deploy.sh --service notion-agent
./deploy/deploy.sh --service host-agent
./deploy/deploy.sh --service frontend
```

2. Open frontend URL and verify unauthenticated `/chat` redirects to `/login`.
3. Login with `AUTH_PASSWORD` configured in Cloud Run secret.
4. Send one message and confirm response path `frontend -> host-agent -> worker -> frontend`.

## Rollback Strategy

If critical regression occurs:
1. Keep agents running as-is (no backend rollback needed for UI-only issues).
2. Temporarily restore legacy UI entrypoint usage (`ui/a2a_app.py`) for operations.
3. Fix frontend migration gaps and redeploy.

## Validation Evidence (2026-03-08)

- Setup/Foundational implementation completed and tracked in `tasks.md`.
- Frontend auth gate now uses shared config with explicit missing-env handling (`AUTH_PASSWORD nao configurada`).
- Root route now redirects by auth state (`/login` or `/chat`).
- Chat flow now keeps context/task continuity and labels timeout/unavailable agent errors.
- Deploy orchestration includes frontend service image/build/deploy path with `AUTH_PASSWORD` secret mapping.

## Rollout Notes

- Preferred deployment target for user UI is now Cloud Run service `frontend`.
- Keep `streamlit-ui` active only if fallback is operationally required during transition.
