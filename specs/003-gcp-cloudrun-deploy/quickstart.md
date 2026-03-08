# Quickstart: Deploy to GCP Cloud Run

**Feature**: 003-gcp-cloudrun-deploy

## Prerequisites

1. **GCP Project** with billing enabled
2. **`gcloud` CLI** installed and authenticated: `gcloud auth login`
3. **APIs enabled**:
   ```bash
   gcloud services enable \
     run.googleapis.com \
     artifactregistry.googleapis.com \
     secretmanager.googleapis.com \
     --project=YOUR_PROJECT_ID
   ```
4. **`.env` file** at project root with required variables:
   ```
   GOOGLE_CLOUD_PROJECT=your-project-id
   GOOGLE_CLOUD_LOCATION=us-central1
   GOOGLE_API_KEY=your-google-api-key
   NOTION_API_KEY=your-notion-api-key
   STREAMLIT_APP_PASSWORD=your-password
   ```

## Deploy (One Command)

```bash
./deploy/deploy.sh
```

This will:
1. Create GCP resources (Artifact Registry repo, service accounts, secrets)
2. Build 3 Docker images and push to Artifact Registry
3. Deploy 3 Cloud Run services in dependency order
4. Print service URLs when done

## Deploy a Single Service

```bash
./deploy/deploy.sh --service host-agent
```

## Deploy Without Rebuilding Images

```bash
./deploy/deploy.sh --skip-build
```

## Preview Without Deploying

```bash
./deploy/deploy.sh --dry-run
```

## Access the App

After deployment, the script prints the Streamlit UI URL:
```
Access the app at: https://streamlit-ui-xxxxx-uc.a.run.app
```

Open this URL and log in with your `STREAMLIT_APP_PASSWORD`.

## Verify Services

```bash
# Check service status
gcloud run services list --project=YOUR_PROJECT_ID --region=us-central1

# View logs for a specific service
gcloud run services logs read host-agent --project=YOUR_PROJECT_ID --region=us-central1
```

## Script Flags Reference

```bash
./deploy/deploy.sh --help
```

Supported flags:
- `--project <id>`
- `--region <region>`
- `--service <all|notion-agent|host-agent|streamlit-ui>`
- `--dry-run`
- `--skip-build`

## Troubleshooting

| Symptom | Likely Cause | Fix |
|---------|-------------|-----|
| 403 on backend services | Missing run.invoker role | Rerun `deploy.sh` (grants IAM bindings) |
| Service fails to start | Missing secrets | Check `gcloud secrets list` and verify all required secrets exist |
| Timeout on first request | Cold start | Wait 10-30 seconds; subsequent requests will be faster |
| UI can't reach host-agent | Wrong HOST_AGENT_A2A_URL | Redeploy streamlit-ui: `./deploy/deploy.sh --service streamlit-ui` |
