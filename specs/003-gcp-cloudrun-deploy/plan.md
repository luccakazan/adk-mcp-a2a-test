# Implementation Plan: GCP Cloud Run Deployment

**Branch**: `003-gcp-cloudrun-deploy` | **Date**: 2026-03-08 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `/specs/003-gcp-cloudrun-deploy/spec.md`

## Summary

Deploy the three-service multi-agent system (Streamlit UI, Host Agent, Notion Agent) to GCP Cloud Run as separate services connected via A2A over HTTPS. Each service gets its own Dockerfile, container image (Artifact Registry), GCP service account, and Secret Manager bindings. A deployment script orchestrates the build/deploy in dependency order (notion-agent → host-agent → streamlit-ui). Service-to-service authentication uses GCP IAM with `roles/run.invoker`.

## Technical Context

**Language/Version**: Python 3.13+ (runtime), Python 3.11-slim (Docker base)
**Primary Dependencies**: google-adk 1.5.0, a2a-sdk 0.2.5, fastapi 0.115.12, uvicorn 0.34.3, streamlit 1.45.1, httpx 0.28.1, python-dotenv 1.1.0, litellm 1.72.0, google-auth (new — for ID token generation)
**Storage**: N/A (all state is in-memory; Notion is accessed via MCP)
**Testing**: pytest for integration tests; per-agent `test_client.py` for standalone tests
**Target Platform**: GCP Cloud Run (Linux containers, `us-central1`)
**Project Type**: Multi-service web application (3 Cloud Run services)
**Performance Goals**: Cloud Run defaults acceptable; cold start < 30s per service
**Constraints**: All inter-service calls must complete within 90s (UI timeout); each container < 512MB memory (Cloud Run default)
**Scale/Scope**: Single-user / small-team development deployment; 3 services

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

### Pre-Phase 0 Check

| Principle | Status | Notes |
|-----------|--------|-------|
| I. Agent-First Design | ✅ PASS | Each agent remains self-contained; deployed as independent Cloud Run services. No cross-agent imports introduced. |
| II. A2A Protocol for Inter-Agent Communication | ✅ PASS | A2A over HTTPS replaces A2A over HTTP — same protocol, encrypted transport. No direct function calls. |
| III. MCP for External Service Integration | ✅ PASS | Notion integration still uses MCP. No direct API calls added. |
| IV. Test-First — Independent Agent Testing | ⚠️ NOTE | Existing tests run locally. Cloud-specific testing (deployment verification) is a new concern but doesn't violate the principle. Local tests remain unchanged. |
| V. Observability & Simplicity | ✅ PASS | Structured logging to `logs/` still works in containers. YAGNI maintained — no over-engineering (separate Dockerfiles are the simplest option per clarification). |

**Gate result**: ✅ PASS — No violations. Proceed to Phase 0.

### Post-Phase 1 Re-Check

| Principle | Status | Notes |
|-----------|--------|-------|
| I. Agent-First Design | ✅ PASS | No new cross-agent dependencies introduced. `google-auth` is added to shared `requirements.txt` for ID token generation — this is infrastructure, not agent logic. |
| II. A2A Protocol | ✅ PASS | A2A HTTP transport works identically over HTTPS. The auth header (ID token) is added at the transport layer, not in agent logic. |
| III. MCP Mediation | ✅ PASS | No changes to MCP integration. |
| IV. Test-First | ✅ PASS | Deployment script is independently testable via dry-run. Local tests unaffected. |
| V. Observability & Simplicity | ✅ PASS | Three Dockerfiles (one per service) is the minimum viable solution per spec clarification. Deploy script follows the existing `start_agents.py` pattern. |

**Gate result**: ✅ PASS — No violations.

## Project Structure

### Documentation (this feature)

```text
specs/003-gcp-cloudrun-deploy/
├── plan.md              # This file
├── research.md          # Phase 0: Technology research
├── data-model.md        # Phase 1: GCP resource model
├── quickstart.md        # Phase 1: Quick deployment guide
├── contracts/           # Phase 1: Deployment script interface
│   └── deploy-cli.md   # Deployment script CLI contract
├── checklists/
│   └── requirements.md  # Quality checklist
└── tasks.md             # Phase 2 output (created by /speckit.tasks)
```

### Source Code (repository root)

```text
deploy/
├── Dockerfile.streamlit-ui      # Streamlit UI container
├── Dockerfile.host-agent        # Host Agent container
├── Dockerfile.notion-agent      # Notion Agent container
└── deploy.sh                    # Automated deployment script

config.py                        # Existing — no changes needed (env vars already configurable)
requirements.txt                 # Existing — add google-auth dependency
host_agent/
├── __main__.py                  # Existing — may need health check route
├── remote_connections.py        # Existing — add ID token auth header for Cloud Run
└── ...
ui/
├── a2a_app.py                   # Existing — add ID token auth header for Cloud Run
└── ...
notion_agent/
├── __main__.py                  # Existing — may need health check route
└── ...
```

**Structure Decision**: All new deployment files go in a `deploy/` directory at the repo root.
Existing agent code receives minimal changes (auth header injection for service-to-service calls).
No structural reorganization of the existing codebase.

## Complexity Tracking

No constitution violations to justify.
