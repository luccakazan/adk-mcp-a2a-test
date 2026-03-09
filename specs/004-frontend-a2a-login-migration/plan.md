# Implementation Plan: Frontend A2A Migration with Password Gate

**Branch**: `004-frontend-a2a-login-migration` | **Date**: 2026-03-08 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `/specs/004-frontend-a2a-login-migration/spec.md`

**Note**: This template is filled in by the `/speckit.plan` command. See `.specify/templates/plan-template.md` for the execution workflow.

## Summary

Replace the legacy Streamlit entrypoint (`ui/a2a_app.py`) as the primary user-facing interface with the new Next.js frontend in `frontend/`, while preserving existing A2A request/response semantics to `host-agent` and maintaining Cloud Run deployment readiness. Authentication remains simple and app-level through a password from environment variables, enforced before chat access.

## Technical Context

<!--
  ACTION REQUIRED: Replace the content in this section with the technical details
  for the project. The structure here is presented in advisory capacity to guide
  the iteration process.
-->

**Language/Version**: Python 3.13+ (agents), TypeScript 5 + Next.js 16 (frontend)  
**Primary Dependencies**: google-adk 1.5.0, a2a-sdk 0.2.5, FastAPI/uvicorn stack for agents, Next.js 16, React 19, Radix UI components  
**Storage**: N/A for persistent app data (session/auth state cookie-based; agent tasks in memory)  
**Testing**: pytest for backend/integration, per-agent `test_client.py`, frontend lint/build checks (`npm|pnpm run lint`, `npm|pnpm run build`)  
**Target Platform**: Local macOS/Linux dev and Google Cloud Run deployment
**Project Type**: Multi-service web application (Next.js frontend + Python A2A agents)  
**Performance Goals**: Login-to-chat access in <30s for valid users; >=90% successful end-to-end chat requests in release validation  
**Constraints**: Preserve A2A protocol semantics; deny all unauthenticated chat access; keep deployment env-driven with no hardcoded secrets  
**Scale/Scope**: Small-team controlled-access app; migrate all currently in-scope agents from legacy UI path to frontend path

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

### Pre-Phase 0 Check

| Principle | Status | Notes |
|-----------|--------|-------|
| I. Agent-First Design | PASS | Agent modules remain independent; migration is primarily UI entrypoint and integration flow update. |
| II. A2A Protocol for Inter-Agent Communication | PASS | A2A remains the communication contract between frontend integration layer and host agent, and between host and worker agents. |
| III. MCP for External Service Integration | PASS | No direct third-party API calls are introduced in agent logic; current MCP mediation remains unchanged. |
| IV. Test-First - Independent Agent Testing | PASS | Existing per-agent testing requirement remains; migration plan includes preserving and extending validation to frontend-to-agent path. |
| V. Observability & Simplicity | PASS | Plan keeps architecture simple: replace UI surface while reusing existing agent services and logging practices. |

**Gate result**: PASS - No blocking violations. Proceed to Phase 0.

### Post-Phase 1 Re-Check

| Principle | Status | Notes |
|-----------|--------|-------|
| I. Agent-First Design | PASS | Data model and contracts do not introduce cross-agent imports or coupled runtime boundaries. |
| II. A2A Protocol for Inter-Agent Communication | PASS | Contract artifact explicitly preserves A2A payload/task semantics for migrated frontend flow. |
| III. MCP for External Service Integration | PASS | Design artifacts leave Notion/ElevenLabs integration path unchanged via existing MCP strategy. |
| IV. Test-First - Independent Agent Testing | PASS | Quickstart includes independent validation of each agent plus frontend-authenticated request path. |
| V. Observability & Simplicity | PASS | Auth and proxy boundaries are explicit, env-driven, and avoid introducing unnecessary new services. |

**Gate result**: PASS - No constitution violations after design.

## Project Structure

### Documentation (this feature)

```text
specs/004-frontend-a2a-login-migration/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── auth-api.md
│   └── a2a-chat-interface.md
└── tasks.md
```

### Source Code (repository root)
<!--
  ACTION REQUIRED: Replace the placeholder tree below with the concrete layout
  for this feature. Delete unused options and expand the chosen structure with
  real paths (e.g., apps/admin, packages/something). The delivered plan must
  not include Option labels.
-->

```text
frontend/
├── app/
│   ├── api/
│   │   ├── auth/
│   │   └── chat/
│   ├── chat/
│   └── login/
├── components/
├── hooks/
└── lib/

host_agent/
├── __main__.py
├── agent_executor.py
└── remote_connections.py

notion_agent/
├── __main__.py
└── agent_executor.py

elevenlabs_agent/
├── __main__.py
└── agent_executor.py

ui/
├── a2a_app.py
└── app.py

deploy/
├── deploy.sh
├── Dockerfile.host-agent
├── Dockerfile.notion-agent
└── Dockerfile.streamlit-ui

tests/
└── test_login.py
```

**Structure Decision**: Use the existing web-application split already present in the repository. `frontend/` becomes the primary user UI, while Python agent services remain in their current directories and continue exposing A2A interfaces. Legacy Streamlit UI remains temporarily for rollback/reference but is removed from the primary user path.

## Complexity Tracking

No constitution violations to justify.
