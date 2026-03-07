# Quickstart: Streamlit Login & GCP Cloud Run Deployment

**Feature**: 001-streamlit-login
**Date**: 2026-03-06

---

## Prerequisites

- Python 3.13+ with `uv` installed
- All agents running (see main README)
- A GCP project with billing enabled (for Cloud Run deployment)
- `gcloud` CLI authenticated (`gcloud auth login`)
- Docker installed (for building the container image)

---

## Part 1: Running the Login-Protected UI Locally

### 1. Set the app password

Add `STREAMLIT_APP_PASSWORD` to your `.env` file (create it from `.env.example` if you haven't):

```bash
# In .env
STREAMLIT_APP_PASSWORD="my-dev-password"
```

### 2. Start the agent services

```bash
python scripts/start_agents.py
```

### 3. Run the Streamlit UI

```bash
streamlit run ui/a2a_app.py --server.port 8080
```

Open http://localhost:8080. You should see the login screen. Enter `my-dev-password` to access the chat interface.

### 4. Verify the protection

Try visiting http://localhost:8080 without the password set:
```bash
# Temporarily unset the env var to see the misconfiguration error
STREAMLIT_APP_PASSWORD="" streamlit run ui/a2a_app.py --server.port 8080
```
The app should display a configuration error, not the chat interface.

---

## Part 2: Running Tests

```bash
# Run the login unit tests only
pytest tests/test_login.py -v

# Run all tests
pytest -v
```

---

## Part 3: Deploying to GCP Cloud Run

This section walks through the full end-to-end deployment of the Streamlit UI as a Cloud Run service. The agent services (host, notion, elevenlabs) are separate services and are deployed independently.

### 3.1 Prerequisites

```bash
# Authenticate with GCP
gcloud auth login
gcloud auth configure-docker

# Set your project
export PROJECT_ID=your-gcp-project-id
export REGION=us-central1
gcloud config set project $PROJECT_ID
```

### 3.2 Enable required GCP APIs

```bash
gcloud services enable \
  run.googleapis.com \
  containerregistry.googleapis.com \
  cloudbuild.googleapis.com \
  secretmanager.googleapis.com
```

### 3.3 Create a Dockerfile for the Streamlit UI

Create `ui/Dockerfile`:

```dockerfile
FROM python:3.13-slim

WORKDIR /app

# Copy dependency file and install
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy source
COPY . .

# Streamlit default port
EXPOSE 8080

# Cloud Run sets PORT env var; Streamlit reads --server.port
CMD ["sh", "-c", "streamlit run ui/a2a_app.py --server.port=${PORT:-8080} --server.address=0.0.0.0"]
```

### 3.4 Build and push the container image

```bash
# From repo root
docker build -f ui/Dockerfile -t gcr.io/$PROJECT_ID/streamlit-ui:latest .
docker push gcr.io/$PROJECT_ID/streamlit-ui:latest
```

Or using Cloud Build (no local Docker required):

```bash
gcloud builds submit --tag gcr.io/$PROJECT_ID/streamlit-ui:latest .
```

### 3.5 Create the Secret Manager secret (one-time setup)

Before deploying for the first time, create the secret and grant the Cloud Run service
account access to it:

```bash
# Create the secret
echo -n "your-strong-password" | \
  gcloud secrets create streamlit-app-password --data-file=-

# Grant the default Compute service account (used by Cloud Run) access
PROJECT_NUMBER=$(gcloud projects describe $PROJECT_ID --format="value(projectNumber)")
gcloud secrets add-iam-policy-binding streamlit-app-password \
  --member="serviceAccount:${PROJECT_NUMBER}-compute@developer.gserviceaccount.com" \
  --role=roles/secretmanager.secretAccessor
```

> **Why Secret Manager instead of plain env vars?** The secret value is never stored in
> plaintext in the Cloud Run console. Only the secret name (`streamlit-app-password`) is
> visible. Access is audit-logged automatically.

### 3.6 Deploy to Cloud Run

```bash
gcloud run deploy streamlit-ui \
  --image gcr.io/$PROJECT_ID/streamlit-ui:latest \
  --region $REGION \
  --platform managed \
  --allow-unauthenticated \
  --set-secrets "STREAMLIT_APP_PASSWORD=streamlit-app-password:latest" \
  --set-env-vars "HOST_AGENT_A2A_URL=https://your-host-agent-url"
```

> **Note**: `--allow-unauthenticated` makes the public URL accessible to anyone who has it.
> The login screen is the access gate. Do not share the URL publicly.

### 3.7 Get the service URL

```bash
gcloud run services describe streamlit-ui \
  --region $REGION \
  --format "value(status.url)"
```

Open the URL in your browser. You should see the login screen.

### 3.8 Rotate the password (zero code changes, zero redeploys)

```bash
# Add a new version to the secret
echo -n "new-strong-password" | \
  gcloud secrets versions add streamlit-app-password --data-file=-

# Force a new Cloud Run revision to pick up :latest
gcloud run services update streamlit-ui --region $REGION
```

---

## Part 5: Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Login screen shows misconfiguration error | `STREAMLIT_APP_PASSWORD` not set | Add to `.env` or Cloud Run env vars |
| Correct password doesn't work | Leading/trailing whitespace in env var | Use `echo -n` when setting; verify with `echo $STREAMLIT_APP_PASSWORD` |
| Cloud Run returns 404 | Service not deployed or wrong region | Check `gcloud run services list` |
| Agents unreachable from Cloud Run | `HOST_AGENT_A2A_URL` still points to localhost | Update to the Cloud Run service URL of the host agent |
