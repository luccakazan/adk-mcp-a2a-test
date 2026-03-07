# Contract: Secret & Environment Variable Interface

**Feature**: 001-streamlit-login
**Type**: Deployment / Configuration Interface
**Date**: 2026-03-06

---

## Overview

This feature introduces one secret that must be present in every environment where
`ui/a2a_app.py` is deployed. On **GCP Cloud Run** it is delivered via Secret Manager
(mounted as an environment variable). In **local development** it is delivered via `.env`
file. The app code always reads it from the `STREAMLIT_APP_PASSWORD` environment variable
regardless of how it was injected — no code difference between environments.

---

## Environment Variables

### `STREAMLIT_APP_PASSWORD`

| Property | Value |
|---|---|
| **Required** | Yes |
| **Type** | String |
| **Min length** | 1 character (empty string treated as misconfiguration) |
| **Consumed by** | `ui/a2a_app.py` at startup |
| **Injected by** | GCP Secret Manager (Cloud Run) / `.env` file (local) |
| **Logged** | Never — must not appear in logs or error messages |

**Behaviour when absent or blank**:

```
App renders a visible error banner:
  "⚠️ App is not configured. STREAMLIT_APP_PASSWORD is not set.
   Please contact the administrator."
Chat interface is NOT rendered.
```

**Behaviour when present and non-empty**:

```
Normal login flow as specified in spec.md.
```

---

## Local Development

Add to `.env` (already gitignored):

```dotenv
STREAMLIT_APP_PASSWORD=your-local-dev-password
```

`python-dotenv` is already a dependency and `load_dotenv()` is already called at startup
in `a2a_app.py`, so no code changes are needed to support local `.env` loading.

---

## GCP Cloud Run Deployment

Secret Manager is the **required** delivery mechanism for Cloud Run. Plain `--set-env-vars`
MUST NOT be used for `STREAMLIT_APP_PASSWORD` — it exposes the value in the GCP Console.

### Pre-deployment: create the secret (one-time)

```bash
echo -n "your-strong-password" | \
  gcloud secrets create streamlit-app-password --data-file=-
```

### Grant the Cloud Run service account access (one-time)

```bash
PROJECT_NUMBER=$(gcloud projects describe $PROJECT_ID --format="value(projectNumber)")
gcloud secrets add-iam-policy-binding streamlit-app-password \
  --member="serviceAccount:${PROJECT_NUMBER}-compute@developer.gserviceaccount.com" \
  --role=roles/secretmanager.secretAccessor
```

### Mount during deploy

```bash
gcloud run deploy streamlit-ui \
  --image gcr.io/PROJECT_ID/streamlit-ui:latest \
  --set-secrets STREAMLIT_APP_PASSWORD=streamlit-app-password:latest
```

### Rotating the password (zero code changes, zero redeploys)

```bash
echo -n "new-strong-password" | \
  gcloud secrets versions add streamlit-app-password --data-file=-
# Cloud Run picks up the new version on the next container start (add :latest above)
```

---

## `.env.example` Update Required

The feature implementation MUST add the following line to `.env.example`:

```dotenv
STREAMLIT_APP_PASSWORD="your-app-password-here"
```

This keeps the onboarding contract complete — new developers cloning the repo will see
the variable documented and can set it before running the UI.
