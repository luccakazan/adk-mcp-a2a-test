# Research: GCP Cloud Run Deployment

**Feature**: 003-gcp-cloudrun-deploy  
**Date**: 2026-03-08

## R1: Service-to-Service Authentication on Cloud Run

**Decision**: Use `google-auth` library to fetch ID tokens from the GCP metadata server at runtime. Inject tokens into `httpx.AsyncClient` headers.

**Rationale**: This is the idiomatic GCP approach. Cloud Run automatically provides service identity via the metadata server. The `google.auth` library handles token caching and refresh. No custom auth middleware needed — just add an Authorization header.

**Alternatives considered**:
- **Shared API key in headers**: Simpler but less secure; requires manual key rotation and doesn't leverage GCP IAM.
- **VPC Connector / private networking**: Overkill for 3 services; adds cost and complexity.
- **Make all services public**: Violates security requirements; backend agents would be exposed.

**Implementation approach**:
```python
import google.auth.transport.requests
import google.oauth2.id_token

def get_id_token(target_audience: str) -> str:
    """Fetch a Google-signed ID token for the target Cloud Run service URL."""
    auth_req = google.auth.transport.requests.Request()
    return google.oauth2.id_token.fetch_id_token(auth_req, target_audience)
```
- Call `get_id_token(target_service_url)` before creating httpx.AsyncClient
- Pass as `headers={"Authorization": f"Bearer {token}"}`
- On local development, this will be skipped (no metadata server → fallback to no auth)

**Injection points**:
- `host_agent/remote_connections.py` line 36 — `create()` classmethod where httpx client is built
- `ui/a2a_app.py` line 286 — `create_a2a_client()` where httpx client is built

---

## R2: Port Configuration for Cloud Run

**Decision**: Use environment variables to set port to 8080 for all services on Cloud Run. Each agent already reads port from env vars.

**Rationale**: Cloud Run requires containers to listen on the port specified by the `PORT` environment variable (default 8080). The existing code already reads from `A2A_HOST_PORT`, `A2A_NOTION_PORT` env vars with defaults. For Cloud Run, we set these to 8080 in the deployment configuration.

**Alternatives considered**:
- **Modify code to read `PORT` env var directly**: Would require code changes to every `__main__.py`. Instead, the deploy script can map `PORT` → `A2A_*_PORT`.
- **Hardcode 8080 in Dockerfiles**: Less flexible; env var approach allows configuration without rebuilding.

**Per-service port mapping**:
| Service | Env Var | Local Default | Cloud Run Value |
|---------|---------|---------------|-----------------|
| Host Agent | `A2A_HOST_PORT` | 8001 | 8080 |
| Notion Agent | `A2A_NOTION_PORT` | 8002 | 8080 |
| Streamlit UI | CLI `--server.port` | 8080 | 8080 (already correct) |

---

## R3: Health Check Endpoints

**Decision**: Use the existing A2A agent card endpoint (`/.well-known/agent.json` or `/`) as the Cloud Run health check. For Streamlit, use the default `/` route.

**Rationale**: Both agent services already expose an agent card endpoint via `A2AStarletteApplication` that returns HTTP 200 with JSON. This satisfies Cloud Run's startup probe requirements without any code changes. The `start_agents.py` script already uses this endpoint for health polling.

**Alternatives considered**:
- **Add dedicated `/healthz` endpoint**: Unnecessary complexity; the agent card endpoint already serves the same purpose.
- **TCP probe instead of HTTP**: Less informative; HTTP probe confirms the app is actually serving.

**Cloud Run config**:
```yaml
startupProbe:
  httpGet:
    path: /.well-known/agent.json  # agents
    # path: /  # streamlit
  initialDelaySeconds: 10
  periodSeconds: 10
  timeoutSeconds: 4
  failureThreshold: 3
```

---

## R4: Secret Manager Integration

**Decision**: Store all API keys in GCP Secret Manager. Reference them in `gcloud run deploy` via `--set-secrets` flag which mounts secrets as environment variables.

**Rationale**: GCP Secret Manager provides centralized secret management, audit logging, and automatic rotation support. The `--set-secrets` flag in `gcloud run deploy` natively mounts secrets as env vars — no code changes needed since the app already reads from `os.getenv()`.

**Alternatives considered**:
- **Plain `--set-env-vars`**: Secrets visible in Cloud Run console and audit logs; not recommended for production.
- **Mount as files**: Requires code changes to read from files instead of env vars.

**Secrets per service**:
| Service | Secrets Required |
|---------|-----------------|
| Streamlit UI | `STREAMLIT_APP_PASSWORD`, `GOOGLE_API_KEY` (if needed for auth) |
| Host Agent | `GOOGLE_API_KEY` |
| Notion Agent | `NOTION_API_KEY`, `GOOGLE_API_KEY` |

**Deploy command pattern**:
```bash
gcloud run deploy notion-agent \
  --set-secrets="NOTION_API_KEY=notion-api-key:latest,GOOGLE_API_KEY=google-api-key:latest"
```

---

## R5: Dockerfile Strategy

**Decision**: Create three separate Dockerfiles in a `deploy/` directory. Use `python:3.11-slim` as base (matching existing Dockerfile.template).

**Rationale**: Each service has a different entrypoint, different file copies needed, and different runtime commands. Separate Dockerfiles are clearer, easier to debug, and avoid complex build-arg templating.

**Alternatives considered**:
- **Single parameterized Dockerfile**: Complex to maintain; build args for entrypoint switching is fragile.
- **Multi-stage single Dockerfile**: Useful for shared build steps, but these services don't share build artifacts.

**Shared patterns across all three Dockerfiles**:
1. Base: `python:3.11-slim`
2. Install git (needed by some ADK/MCP components)
3. Non-root user
4. Copy `requirements.txt` and install deps
5. Copy service-specific code + shared modules (`config.py`, `utils/`)
6. Expose port 8080
7. Service-specific CMD

---

## R6: Deployment Order and URL Dependencies

**Decision**: Deploy in dependency order: notion-agent → host-agent → streamlit-ui. Extract Cloud Run URLs after each deployment to configure the next service's environment.

**Rationale**: The host-agent needs to know the notion-agent's URL. The streamlit-ui needs to know the host-agent's URL. Deploying in reverse dependency order ensures URLs are available when needed.

**Implementation**:
1. Deploy notion-agent → capture URL
2. Deploy host-agent with `NOTION_AGENT_A2A_URL=<notion-url>` → capture URL
3. Deploy streamlit-ui with `HOST_AGENT_A2A_URL=<host-url>`

Service URLs are set as plain env vars (not secrets) since they're not sensitive and are deterministic.

---

## R7: Local Development Compatibility

**Decision**: Use environment variable detection to conditionally apply Cloud Run auth. When running locally (no metadata server), skip ID token injection.

**Rationale**: The codebase must continue working in local development mode. Detecting the presence of the GCP metadata server (or a `GOOGLE_CLOUD_RUN` env var) determines whether to add auth headers.

**Pattern**:
```python
import os

def is_cloud_run() -> bool:
    """Detect if running on Cloud Run via K_SERVICE env var (set automatically by Cloud Run)."""
    return os.getenv("K_SERVICE") is not None
```

Cloud Run automatically sets `K_SERVICE` and `K_REVISION` environment variables. This is the most reliable detection method.
