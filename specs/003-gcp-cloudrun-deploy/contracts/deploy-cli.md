# Contract: Deployment Script CLI

**Feature**: 003-gcp-cloudrun-deploy  
**Date**: 2026-03-08  
**Type**: CLI interface for `deploy/deploy.sh`

## Overview

The deployment script (`deploy/deploy.sh`) is the primary interface for deploying the multi-agent system to GCP Cloud Run. It automates the complete workflow: creating GCP resources, building container images, and deploying services.

## CLI Interface

### Usage

```bash
./deploy/deploy.sh [OPTIONS]
```

### Options

| Flag | Type | Default | Description |
|------|------|---------|-------------|
| `--project` | string | `$GOOGLE_CLOUD_PROJECT` from .env | GCP project ID |
| `--region` | string | `$GOOGLE_CLOUD_LOCATION` from .env | GCP region |
| `--service` | string | `all` | Deploy a single service: `notion-agent`, `host-agent`, `streamlit-ui`, or `all` |
| `--dry-run` | flag | false | Print commands without executing them |
| `--skip-build` | flag | false | Skip image build, deploy existing images |
| `--help` | flag | - | Show usage information |

### Examples

```bash
# Deploy all services (full deployment)
./deploy/deploy.sh

# Deploy to a specific project and region
./deploy/deploy.sh --project my-gcp-project --region us-east1

# Redeploy only the host-agent after code changes
./deploy/deploy.sh --service host-agent

# Preview what would happen without executing
./deploy/deploy.sh --dry-run
```

## Execution Order

The script executes in this fixed order:

### Phase 1: Prerequisites
1. Verify `gcloud` CLI is installed and authenticated
2. Verify required APIs are enabled (Cloud Run, Artifact Registry, Secret Manager)
3. Read `GOOGLE_CLOUD_PROJECT` and `GOOGLE_CLOUD_LOCATION` from environment / .env

### Phase 2: One-Time Setup (idempotent)
4. Create Artifact Registry repository `agent-images` (if not exists)
5. Create service accounts `sa-notion-agent`, `sa-host-agent`, `sa-streamlit-ui` (if not exist)
6. Create Secret Manager secrets from .env values (if not exist)
7. Grant IAM bindings: secret accessor + run.invoker roles

### Phase 3: Build
8. Build `notion-agent` container image → push to Artifact Registry
9. Build `host-agent` container image → push to Artifact Registry
10. Build `streamlit-ui` container image → push to Artifact Registry

### Phase 4: Deploy (dependency order)
11. Deploy `notion-agent` → capture service URL
12. Deploy `host-agent` with `NOTION_AGENT_A2A_URL=<notion-url>` → capture service URL
13. Deploy `streamlit-ui` with `HOST_AGENT_A2A_URL=<host-url>` (allow-unauthenticated)

### Phase 5: Verify
14. Health check each service endpoint
15. Print summary with all service URLs

## Exit Codes

| Code | Meaning |
|------|---------|
| 0 | All services deployed successfully |
| 1 | Prerequisites check failed (missing gcloud, APIs, etc.) |
| 2 | Build failure (Docker build or push failed) |
| 3 | Deploy failure (gcloud run deploy failed) |
| 4 | Health check failure (services deployed but not healthy) |

## Output Format

### Success

```
=== Deployment Complete ===
Project:      adk-deploy-484101
Region:       us-central1

Services:
  notion-agent:   https://notion-agent-xxxxx-uc.a.run.app    ✅ healthy
  host-agent:     https://host-agent-xxxxx-uc.a.run.app      ✅ healthy
  streamlit-ui:   https://streamlit-ui-xxxxx-uc.a.run.app    ✅ healthy (public)

Access the app at: https://streamlit-ui-xxxxx-uc.a.run.app
```

### Failure

```
=== Deployment Failed ===
Error: host-agent deployment failed.
  Exit code: 3
  Details: Service account sa-host-agent does not have permission to access secret google-api-key.
  
Suggestion: Run `gcloud secrets add-iam-policy-binding google-api-key --member=serviceAccount:sa-host-agent@PROJECT.iam.gserviceaccount.com --role=roles/secretmanager.secretAccessor`
```

## Environment Variables Read

The script reads these from the environment or `.env` file:

| Variable | Required | Purpose |
|----------|----------|---------|
| `GOOGLE_CLOUD_PROJECT` | Yes | GCP project ID for all resources |
| `GOOGLE_CLOUD_LOCATION` | Yes | Region for Cloud Run + Artifact Registry |
| `GOOGLE_API_KEY` | Yes | Stored in Secret Manager |
| `NOTION_API_KEY` | Yes | Stored in Secret Manager |
| `STREAMLIT_APP_PASSWORD` | Yes | Stored in Secret Manager |

## Idempotency

All operations are idempotent:
- Artifact Registry repo creation: `--if-not-exists` equivalent
- Service account creation: skip if already exists
- Secret creation: skip if already exists (does NOT update existing secret values)
- IAM bindings: additive (no error if already bound)
- Cloud Run deploy: creates new revision, routes traffic automatically
