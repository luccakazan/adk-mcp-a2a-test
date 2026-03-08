# Data Model: GCP Cloud Run Deployment

**Feature**: 003-gcp-cloudrun-deploy  
**Date**: 2026-03-08

This feature does not introduce application-level data entities. Instead, the "data model" describes the GCP infrastructure resources and their relationships.

## GCP Resource Model

### Cloud Run Services

| Resource | Name | Access | Service Account | Secrets | Env Vars |
|----------|------|--------|-----------------|---------|----------|
| Cloud Run Service | `notion-agent` | Restricted (require authentication) | `sa-notion-agent` | `NOTION_API_KEY`, `GOOGLE_API_KEY` | `A2A_NOTION_PORT=8080`, `A2A_NOTION_HOST=0.0.0.0` |
| Cloud Run Service | `host-agent` | Restricted (require authentication) | `sa-host-agent` | `GOOGLE_API_KEY` | `A2A_HOST_PORT=8080`, `A2A_HOST_HOST=0.0.0.0`, `NOTION_AGENT_A2A_URL=<notion-agent-url>` |
| Cloud Run Service | `streamlit-ui` | Public (allow unauthenticated) | `sa-streamlit-ui` | `STREAMLIT_APP_PASSWORD`, `GOOGLE_API_KEY` | `HOST_AGENT_A2A_URL=<host-agent-url>` |

### Service Accounts

| Resource | Name | Roles |
|----------|------|-------|
| Service Account | `sa-notion-agent` | `roles/secretmanager.secretAccessor` |
| Service Account | `sa-host-agent` | `roles/secretmanager.secretAccessor`, `roles/run.invoker` on `notion-agent` |
| Service Account | `sa-streamlit-ui` | `roles/secretmanager.secretAccessor`, `roles/run.invoker` on `host-agent` |

### Secret Manager Secrets

| Secret Name | Value Source | Used By Services |
|-------------|-------------|------------------|
| `google-api-key` | `.env` → `GOOGLE_API_KEY` | notion-agent, host-agent, streamlit-ui |
| `notion-api-key` | `.env` → `NOTION_API_KEY` | notion-agent |
| `streamlit-app-password` | `.env` → `STREAMLIT_APP_PASSWORD` | streamlit-ui |

### Artifact Registry

| Resource | Name | Location |
|----------|------|----------|
| Docker Repository | `agent-images` | `us-central1` |

### Container Images

| Image | Registry Path | Dockerfile |
|-------|---------------|------------|
| `notion-agent` | `us-central1-docker.pkg.dev/<PROJECT>/agent-images/notion-agent` | `deploy/Dockerfile.notion-agent` |
| `host-agent` | `us-central1-docker.pkg.dev/<PROJECT>/agent-images/host-agent` | `deploy/Dockerfile.host-agent` |
| `streamlit-ui` | `us-central1-docker.pkg.dev/<PROJECT>/agent-images/streamlit-ui` | `deploy/Dockerfile.streamlit-ui` |

## Relationships

```
┌─────────────────────────────────────────────────────────────────┐
│                        GCP Project                              │
│                                                                 │
│  ┌──────────────┐     ┌──────────────┐     ┌──────────────┐    │
│  │ streamlit-ui │────▶│  host-agent  │────▶│ notion-agent │    │
│  │   (public)   │ A2A │ (restricted) │ A2A │ (restricted) │    │
│  └──────┬───────┘     └──────┬───────┘     └──────┬───────┘    │
│         │                    │                    │              │
│    sa-streamlit-ui      sa-host-agent       sa-notion-agent     │
│    ├─ invoker on        ├─ invoker on       ├─ secret access    │
│    │  host-agent        │  notion-agent     │                   │
│    └─ secret access     └─ secret access    │                   │
│                                              │                   │
│  ┌──────────────────────────────────────────┐│                  │
│  │         Secret Manager                    ││                  │
│  │  google-api-key  notion-api-key          ││                  │
│  │  streamlit-app-password                  ││                  │
│  └──────────────────────────────────────────┘│                  │
│                                              │                   │
│  ┌──────────────────────────────────────────┐│                  │
│  │      Artifact Registry (agent-images)    ││                  │
│  │  notion-agent  host-agent  streamlit-ui  ││                  │
│  └──────────────────────────────────────────┘│                  │
└─────────────────────────────────────────────────────────────────┘
```

## State Transitions

### Deployment Lifecycle

```
[Not Deployed] → deploy.sh → [Building Images] → [Deploying Services] → [Running]
                                                                            │
                                                     redeploy ←────────────┘
```

### Service States (per Cloud Run service)

```
[Active Revision] ──── request ────▶ [Container Running] ──── idle ────▶ [Scaled to Zero]
       │                                                                        │
       │                                    request ◀───────────────────────────┘
       │                                  (cold start)
       │
  new deploy ──▶ [New Revision Active, Old Revision Draining] ──▶ [New Revision Only]
```

No custom state management needed — Cloud Run handles revision lifecycle, scaling, and traffic shifting automatically.
