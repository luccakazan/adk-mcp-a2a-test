# ADK A2A Study Project

This repository is a study project to validate how Google ADK works with A2A (Agent-to-Agent) communication in a multi-agent architecture, including a frontend communicating with backend agents in a deployed cloud environment.

## Purpose

The main goal is to learn and test:
- Multi-agent collaboration using ADK
- Agent-to-agent communication over A2A
- Frontend-to-agent communication from Streamlit
- Cloud deployment and service-to-service security on Google Cloud Run
- Production-style operational practices, even in a learning setup

This project is educational and experimental, but intentionally adopts deployment and engineering patterns used in production systems.

## Migration Status

- Primary UI path: `frontend/` (Next.js app with password login and A2A chat)
- Legacy fallback UI: `ui/a2a_app.py` (kept for rollback/reference only)
- Agent communication model: unchanged A2A chain (`frontend -> host-agent -> worker agents`)
- Default local UI command: `cd frontend && npm run dev`

## Architecture

The system is composed of three independent services:

1. `frontend` (Next.js)
- Primary public-facing web interface
- Collects user input and sends requests to `host-agent`
- Uses the same A2A protocol for frontend-to-agent communication (not a custom REST bridge)
- Uses app-level password login and Cloud Run deployment

2. `host-agent`
- Orchestrator agent
- Receives requests from the UI
- Delegates tasks to downstream worker agents through A2A

3. `notion-agent`
- Worker agent
- Handles Notion retrieval operations
- Responds to `host-agent` requests

High-level flow:
- User -> Frontend (Next.js) -> Host Agent -> Notion Agent -> Host Agent -> Frontend

## A2A in Frontend Communication

This project uses A2A in two directions:

1. Agent-to-agent communication
- `host-agent` calls `notion-agent` through A2A

2. Frontend-to-agent communication
- `frontend` also talks to `host-agent` through A2A

That means the frontend is not using a separate custom API contract for chat orchestration. Instead, it uses the same message model and task flow used between agents:
- Send A2A message
- Receive task/message response
- Poll task status when needed

Why this matters:
- One communication pattern across the full system
- Easier debugging of message flow end-to-end
- Better parity between local and deployed behavior

## Why This Is Useful for Study

This setup allows you to practice realistic AI-system concerns:
- Agent specialization and orchestration
- Contract-driven communication between services
- Environment-based configuration
- IAM-based service authentication
- Secret management
- Repeatable deployment workflow

## Production Good Practices Used

Even as a study repository, this project applies strong practices:

- Service separation:
  - UI, host, and worker run as separate deployable services

- Security:
  - Secret Manager for sensitive values
  - IAM `run.invoker` for service-to-service calls
  - Public ingress only where needed (UI)

- Configuration hygiene:
  - Runtime values passed via environment variables
  - No hardcoded cloud endpoints in source logic

- Deployment automation:
  - Scripted build/deploy flow in `deploy/deploy.sh`
  - Dependency-aware order: `notion-agent` -> `host-agent` -> `streamlit-ui`

- Operational reliability:
  - Health-check stage in deployment flow
  - Idempotent resource creation pattern
  - Structured logs through Cloud Run and app logs

## Repository Layout

- `ui/`: Streamlit frontend
- `frontend/`: Next.js frontend (primary UI)
- `host_agent/`: host/orchestrator agent
- `notion_agent/`: Notion worker agent
- `utils/`: shared helpers (including Cloud Run auth helpers and ADK patches)
- `deploy/`: Dockerfiles, Cloud Build configs, and deploy script
- `scripts/`: local helper scripts (for example, start agents locally)
- `tests/`: integration and behavioral tests
- `specs/`: feature specs, plans, tasks, and deployment design docs

## Run Locally

1. Create and activate virtual environment:

```bash
python -m venv .venv
source .venv/bin/activate
```

2. Install dependencies:

```bash
pip install -r requirements.txt
```

3. Configure `.env` with required values (at minimum):
- `GOOGLE_API_KEY`
- `NOTION_API_KEY`
- `STREAMLIT_APP_PASSWORD`

4. Configure frontend env file:

```bash
cp frontend/.env.example frontend/.env.local
```

5. Start frontend:

```bash
cd frontend
npm install
npm run dev
```

6. Start services locally (separate terminal):

```bash
python scripts/start_agents.py
```

7. Legacy fallback UI (optional):

```bash
streamlit run ui/a2a_app.py --server.port 8080
```

## Deploy to Cloud Run

### Prerequisites

- `gcloud` installed and authenticated
- GCP project with billing enabled
- APIs enabled:
  - Cloud Run
  - Cloud Build
  - Artifact Registry
  - Secret Manager

### Required environment values

Set in `.env`:
- `GOOGLE_CLOUD_PROJECT`
- `GOOGLE_CLOUD_LOCATION`
- `GOOGLE_API_KEY`
- `NOTION_API_KEY`
- `AUTH_PASSWORD` (primary frontend login password)
- `STREAMLIT_APP_PASSWORD` (legacy streamlit fallback, optional if `AUTH_PASSWORD` is set)

### Deploy commands

Full deploy:

```bash
./deploy/deploy.sh
```

Single service:

```bash
./deploy/deploy.sh --service host-agent

# Deploy frontend only
./deploy/deploy.sh --service frontend
```

Dry run:

```bash
./deploy/deploy.sh --dry-run
```

Skip build (use existing images):

```bash
./deploy/deploy.sh --skip-build
```

## Test Instructions

### 1. Unit/integration test suite

```bash
pytest -v
```

### 2. Agent-level checks

Run local services and call each agent test client:

```bash
python notion_agent/test_client.py
python host_agent/test_client.py
```

### 3. Cloud smoke checks

- Confirm services are up:

```bash
gcloud run services list --project "$GOOGLE_CLOUD_PROJECT" --region "$GOOGLE_CLOUD_LOCATION"
```

- Check public UI endpoint:

```bash
curl -I "https://<streamlit-ui-service-url>"
```

- Validate logs for request chain:

```bash
gcloud run services logs read streamlit-ui --project "$GOOGLE_CLOUD_PROJECT" --region "$GOOGLE_CLOUD_LOCATION"
gcloud run services logs read host-agent --project "$GOOGLE_CLOUD_PROJECT" --region "$GOOGLE_CLOUD_LOCATION"
gcloud run services logs read notion-agent --project "$GOOGLE_CLOUD_PROJECT" --region "$GOOGLE_CLOUD_LOCATION"
```

## Study Notes

This project is intentionally practical: it is not only about making agents run, but about learning how to make them collaborate reliably in a deployed environment with security, configuration discipline, and repeatable operations.
