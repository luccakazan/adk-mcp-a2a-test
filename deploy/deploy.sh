#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"

SERVICE="all"
DRY_RUN=false
SKIP_BUILD=false
PROJECT="${GOOGLE_CLOUD_PROJECT:-}"
REGION="${GOOGLE_CLOUD_LOCATION:-}"

NOTION_SERVICE="notion-agent"
HOST_SERVICE="host-agent"
UI_SERVICE="streamlit-ui"
FRONTEND_SERVICE="frontend"
REPOSITORY="agent-images"

NOTION_SA="sa-notion-agent"
HOST_SA="sa-host-agent"
UI_SA="sa-streamlit-ui"
FRONTEND_SA="sa-frontend-ui"

NOTION_URL=""
HOST_URL=""
UI_URL=""
FRONTEND_URL=""

usage() {
    cat <<'EOF'
Usage: ./deploy/deploy.sh [OPTIONS]

Options:
  --project <id>      GCP project ID (default: GOOGLE_CLOUD_PROJECT)
  --region <region>   GCP region (default: GOOGLE_CLOUD_LOCATION)
    --service <name>    Service to deploy: all|notion-agent|host-agent|streamlit-ui|frontend
  --dry-run           Print commands without executing
  --skip-build        Skip image build/push and deploy existing images
  --help              Show this help message
EOF
}

log() {
    printf '[deploy] %s\n' "$*"
}

warn() {
    printf '[deploy][warn] %s\n' "$*"
}

error_exit() {
    local code="$1"
    shift
    printf '[deploy][error] %s\n' "$*" >&2
    exit "$code"
}

run_cmd() {
    local cmd="$*"
    if [[ "${DRY_RUN}" == "true" ]]; then
        printf '[dry-run] %s\n' "$cmd"
    else
        eval "$cmd"
    fi
}

service_enabled() {
    local requested="$1"
    if [[ "${SERVICE}" == "all" || "${SERVICE}" == "${requested}" ]]; then
        return 0
    fi
    return 1
}

load_env_file() {
    if [[ -f "${REPO_ROOT}/.env" ]]; then
        log "Loading environment from ${REPO_ROOT}/.env"
        set -a
        # shellcheck disable=SC1090
        source "${REPO_ROOT}/.env"
        set +a
    fi

    PROJECT="${PROJECT:-${GOOGLE_CLOUD_PROJECT:-}}"
    REGION="${REGION:-${GOOGLE_CLOUD_LOCATION:-}}"
}

validate_args() {
    while [[ $# -gt 0 ]]; do
        case "$1" in
            --project)
                PROJECT="$2"
                shift 2
                ;;
            --region)
                REGION="$2"
                shift 2
                ;;
            --service)
                SERVICE="$2"
                shift 2
                ;;
            --dry-run)
                DRY_RUN=true
                shift
                ;;
            --skip-build)
                SKIP_BUILD=true
                shift
                ;;
            --help)
                usage
                exit 0
                ;;
            *)
                error_exit 1 "Unknown argument: $1"
                ;;
        esac
    done

    case "${SERVICE}" in
        all|notion-agent|host-agent|streamlit-ui|frontend) ;;
        *)
            error_exit 1 "Invalid --service value: ${SERVICE}"
            ;;
    esac
}

check_prerequisites() {
    command -v gcloud >/dev/null 2>&1 || error_exit 1 "gcloud CLI not found"

    if [[ "${DRY_RUN}" == "true" ]]; then
        PROJECT="${PROJECT:-dry-run-project}"
        REGION="${REGION:-us-central1}"
        GOOGLE_API_KEY="${GOOGLE_API_KEY:-dry-run-google-key}"
        NOTION_API_KEY="${NOTION_API_KEY:-dry-run-notion-key}"
        STREAMLIT_APP_PASSWORD="${STREAMLIT_APP_PASSWORD:-dry-run-password}"
        AUTH_PASSWORD="${AUTH_PASSWORD:-${STREAMLIT_APP_PASSWORD}}"
        return 0
    fi

    [[ -n "${PROJECT}" ]] || error_exit 1 "GOOGLE_CLOUD_PROJECT is required"
    [[ -n "${REGION}" ]] || error_exit 1 "GOOGLE_CLOUD_LOCATION is required"
    [[ -n "${GOOGLE_API_KEY:-}" ]] || error_exit 1 "GOOGLE_API_KEY is required"
    [[ -n "${NOTION_API_KEY:-}" ]] || error_exit 1 "NOTION_API_KEY is required"

    AUTH_PASSWORD="${AUTH_PASSWORD:-${STREAMLIT_APP_PASSWORD:-}}"
    [[ -n "${AUTH_PASSWORD:-}" ]] || error_exit 1 "AUTH_PASSWORD (or STREAMLIT_APP_PASSWORD for legacy) is required"

    gcloud auth list --filter=status:ACTIVE --format='value(account)' | grep -q . || \
        error_exit 1 "No active gcloud account. Run: gcloud auth login"

    run_cmd "gcloud services enable run.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com --project='${PROJECT}'"
}

ensure_repository() {
    if [[ "${DRY_RUN}" == "true" ]]; then
        run_cmd "gcloud artifacts repositories create '${REPOSITORY}' --repository-format=docker --location='${REGION}' --project='${PROJECT}'"
        return
    fi

    if ! gcloud artifacts repositories describe "${REPOSITORY}" --location="${REGION}" --project="${PROJECT}" >/dev/null 2>&1; then
        run_cmd "gcloud artifacts repositories create '${REPOSITORY}' --repository-format=docker --location='${REGION}' --project='${PROJECT}'"
    else
        log "Artifact Registry repository ${REPOSITORY} already exists"
    fi
}

ensure_service_account() {
    local sa_name="$1"
    local sa_email="${sa_name}@${PROJECT}.iam.gserviceaccount.com"

    if [[ "${DRY_RUN}" == "true" ]]; then
        run_cmd "gcloud iam service-accounts create '${sa_name}' --project='${PROJECT}'"
        return
    fi

    if ! gcloud iam service-accounts describe "${sa_email}" --project="${PROJECT}" >/dev/null 2>&1; then
        run_cmd "gcloud iam service-accounts create '${sa_name}' --project='${PROJECT}'"
    else
        log "Service account ${sa_name} already exists"
    fi
}

ensure_secret() {
    local secret_name="$1"
    local secret_value="$2"

    if [[ "${DRY_RUN}" == "true" ]]; then
        run_cmd "printf '***' | gcloud secrets create '${secret_name}' --replication-policy='automatic' --data-file=- --project='${PROJECT}'"
        return
    fi

    if ! gcloud secrets describe "${secret_name}" --project="${PROJECT}" >/dev/null 2>&1; then
        printf '%s' "${secret_value}" | gcloud secrets create "${secret_name}" \
            --replication-policy="automatic" \
            --data-file=- \
            --project="${PROJECT}" >/dev/null
        log "Created secret ${secret_name}"
    else
        log "Secret ${secret_name} already exists"
    fi
}

grant_secret_accessor() {
    local secret_name="$1"
    local sa_name="$2"
    local sa_email="${sa_name}@${PROJECT}.iam.gserviceaccount.com"
    run_cmd "gcloud secrets add-iam-policy-binding '${secret_name}' --member='serviceAccount:${sa_email}' --role='roles/secretmanager.secretAccessor' --project='${PROJECT}'"
}

grant_invoker() {
    local target_service="$1"
    local caller_sa_name="$2"
    local caller_sa_email="${caller_sa_name}@${PROJECT}.iam.gserviceaccount.com"
    run_cmd "gcloud run services add-iam-policy-binding '${target_service}' --member='serviceAccount:${caller_sa_email}' --role='roles/run.invoker' --region='${REGION}' --project='${PROJECT}'"
}

image_url() {
    local service_name="$1"
    echo "${REGION}-docker.pkg.dev/${PROJECT}/${REPOSITORY}/${service_name}:latest"
}

build_image() {
    local service_name="$1"
    local dockerfile="$2"
    local image
    local build_config
    image="$(image_url "${service_name}")"

    build_config="${REPO_ROOT}/deploy/cloudbuild.${service_name}.yaml"
    [[ -f "${build_config}" ]] || error_exit 2 "Missing build config: ${build_config}"

    run_cmd "gcloud builds submit '${REPO_ROOT}' --project='${PROJECT}' --config='${build_config}' --substitutions=_IMAGE='${image}',_DOCKERFILE='${dockerfile}'"
}

fetch_service_url() {
    local service_name="$1"
    if [[ "${DRY_RUN}" == "true" ]]; then
        echo "https://${service_name}-dry-run.a.run.app"
    else
        gcloud run services describe "${service_name}" \
            --project="${PROJECT}" \
            --region="${REGION}" \
            --format='value(status.url)'
    fi
}

deploy_notion() {
    local image
    image="$(image_url "${NOTION_SERVICE}")"

    run_cmd "gcloud run deploy '${NOTION_SERVICE}' --image='${image}' --region='${REGION}' --project='${PROJECT}' --service-account='${NOTION_SA}@${PROJECT}.iam.gserviceaccount.com' --no-allow-unauthenticated --set-env-vars='A2A_NOTION_HOST=0.0.0.0,A2A_NOTION_PORT=8080' --set-secrets='GOOGLE_API_KEY=google-api-key:latest,NOTION_API_KEY=notion-api-key:latest'"
    NOTION_URL="$(fetch_service_url "${NOTION_SERVICE}")"
    [[ -n "${NOTION_URL}" ]] || error_exit 3 "notion-agent URL is empty after deployment"

    # Ensure AgentCard advertises reachable public URL (instead of bind address).
    run_cmd "gcloud run services update '${NOTION_SERVICE}' --region='${REGION}' --project='${PROJECT}' --update-env-vars='NOTION_AGENT_A2A_URL=${NOTION_URL}'"
}

deploy_host() {
    local image
    image="$(image_url "${HOST_SERVICE}")"

    run_cmd "gcloud run deploy '${HOST_SERVICE}' --image='${image}' --region='${REGION}' --project='${PROJECT}' --service-account='${HOST_SA}@${PROJECT}.iam.gserviceaccount.com' --no-allow-unauthenticated --set-env-vars='A2A_HOST_HOST=0.0.0.0,A2A_HOST_PORT=8080,NOTION_AGENT_A2A_URL=${NOTION_URL}' --set-secrets='GOOGLE_API_KEY=google-api-key:latest'"
    HOST_URL="$(fetch_service_url "${HOST_SERVICE}")"
    [[ -n "${HOST_URL}" ]] || error_exit 3 "host-agent URL is empty after deployment"

    # Ensure AgentCard advertises reachable public URL (instead of bind address).
    run_cmd "gcloud run services update '${HOST_SERVICE}' --region='${REGION}' --project='${PROJECT}' --update-env-vars='HOST_AGENT_A2A_URL=${HOST_URL}'"
}

deploy_ui() {
    local image
    image="$(image_url "${UI_SERVICE}")"

    run_cmd "gcloud run deploy '${UI_SERVICE}' --image='${image}' --region='${REGION}' --project='${PROJECT}' --service-account='${UI_SA}@${PROJECT}.iam.gserviceaccount.com' --allow-unauthenticated --set-env-vars='HOST_AGENT_A2A_URL=${HOST_URL}' --set-secrets='GOOGLE_API_KEY=google-api-key:latest,STREAMLIT_APP_PASSWORD=streamlit-app-password:latest'"
    UI_URL="$(fetch_service_url "${UI_SERVICE}")"
    [[ -n "${UI_URL}" ]] || error_exit 3 "streamlit-ui URL is empty after deployment"
}

deploy_frontend() {
    local image
    image="$(image_url "${FRONTEND_SERVICE}")"

    run_cmd "gcloud run deploy '${FRONTEND_SERVICE}' --image='${image}' --region='${REGION}' --project='${PROJECT}' --service-account='${FRONTEND_SA}@${PROJECT}.iam.gserviceaccount.com' --allow-unauthenticated --set-env-vars='HOST_AGENT_URL=${HOST_URL},NEXT_PUBLIC_HOST_AGENT_URL=${HOST_URL}' --set-secrets='AUTH_PASSWORD=auth-password:latest'"
    FRONTEND_URL="$(fetch_service_url "${FRONTEND_SERVICE}")"
    [[ -n "${FRONTEND_URL}" ]] || error_exit 3 "frontend URL is empty after deployment"
}

health_check() {
    local service_name="$1"
    local service_url="$2"
    local path="$3"
    local public_service="$4"

    if [[ "${DRY_RUN}" == "true" ]]; then
        log "[dry-run] health check ${service_name} ${path}"
        return 0
    fi

    [[ -n "${service_url}" ]] || error_exit 4 "Health check skipped: empty URL for ${service_name}"

    if [[ "${public_service}" == "true" ]]; then
        curl -fsS "${service_url}${path}" >/dev/null
        return 0
    fi

    local token
    if ! token="$(gcloud auth print-identity-token --audiences="${service_url}" 2>/dev/null)"; then
        warn "Skipping authenticated health check for ${service_name}: unable to mint audience-bound ID token with current gcloud account"
        return 0
    fi
    curl -fsS -H "Authorization: Bearer ${token}" "${service_url}${path}" >/dev/null
}

print_summary() {
    printf '\n=== Deployment Complete ===\n'
    printf 'Project:      %s\n' "${PROJECT}"
    printf 'Region:       %s\n\n' "${REGION}"
    printf 'Services:\n'

    if service_enabled "${NOTION_SERVICE}"; then
        printf '  %s:   %s\n' "${NOTION_SERVICE}" "${NOTION_URL}"
    fi
    if service_enabled "${HOST_SERVICE}"; then
        printf '  %s:     %s\n' "${HOST_SERVICE}" "${HOST_URL}"
    fi
    if service_enabled "${UI_SERVICE}"; then
        printf '  %s:   %s\n' "${UI_SERVICE}" "${UI_URL}"
        printf '\nAccess the app at: %s\n' "${UI_URL}"
    fi
    if service_enabled "${FRONTEND_SERVICE}"; then
        printf '  %s:   %s\n' "${FRONTEND_SERVICE}" "${FRONTEND_URL}"
        printf '\nPrimary app URL: %s\n' "${FRONTEND_URL}"
    fi
}

main() {
    validate_args "$@"
    load_env_file
    check_prerequisites

    ensure_repository
    ensure_service_account "${NOTION_SA}"
    ensure_service_account "${HOST_SA}"
    ensure_service_account "${UI_SA}"
    ensure_service_account "${FRONTEND_SA}"

    ensure_secret "google-api-key" "${GOOGLE_API_KEY}"
    ensure_secret "notion-api-key" "${NOTION_API_KEY}"
    ensure_secret "streamlit-app-password" "${STREAMLIT_APP_PASSWORD:-${AUTH_PASSWORD}}"
    ensure_secret "auth-password" "${AUTH_PASSWORD}"

    grant_secret_accessor "google-api-key" "${NOTION_SA}"
    grant_secret_accessor "google-api-key" "${HOST_SA}"
    grant_secret_accessor "google-api-key" "${UI_SA}"
    grant_secret_accessor "google-api-key" "${FRONTEND_SA}"
    grant_secret_accessor "notion-api-key" "${NOTION_SA}"
    grant_secret_accessor "streamlit-app-password" "${UI_SA}"
    grant_secret_accessor "auth-password" "${FRONTEND_SA}"

    if [[ "${SKIP_BUILD}" != "true" ]]; then
        if service_enabled "${NOTION_SERVICE}"; then
            build_image "${NOTION_SERVICE}" "deploy/Dockerfile.notion-agent" || error_exit 2 "Failed building notion-agent"
        fi
        if service_enabled "${HOST_SERVICE}"; then
            build_image "${HOST_SERVICE}" "deploy/Dockerfile.host-agent" || error_exit 2 "Failed building host-agent"
        fi
        if service_enabled "${UI_SERVICE}"; then
            build_image "${UI_SERVICE}" "deploy/Dockerfile.streamlit-ui" || error_exit 2 "Failed building streamlit-ui"
        fi
        if service_enabled "${FRONTEND_SERVICE}"; then
            build_image "${FRONTEND_SERVICE}" "deploy/Dockerfile.frontend" || error_exit 2 "Failed building frontend"
        fi
    else
        log "Skipping image builds (--skip-build)"
    fi

    if service_enabled "${NOTION_SERVICE}"; then
        deploy_notion || error_exit 3 "Failed deploying notion-agent"
    elif service_enabled "${HOST_SERVICE}" || service_enabled "${UI_SERVICE}"; then
        NOTION_URL="$(fetch_service_url "${NOTION_SERVICE}")"
    fi

    if service_enabled "${HOST_SERVICE}"; then
        deploy_host || error_exit 3 "Failed deploying host-agent"
    elif service_enabled "${UI_SERVICE}" || service_enabled "${FRONTEND_SERVICE}"; then
        HOST_URL="$(fetch_service_url "${HOST_SERVICE}")"
    fi

    if service_enabled "${UI_SERVICE}"; then
        deploy_ui || error_exit 3 "Failed deploying streamlit-ui"
    fi

    if service_enabled "${FRONTEND_SERVICE}"; then
        deploy_frontend || error_exit 3 "Failed deploying frontend"
    fi

    # Backend ingress remains restricted, while UI stays public.
    if service_enabled "${NOTION_SERVICE}" || service_enabled "${HOST_SERVICE}"; then
        grant_invoker "${NOTION_SERVICE}" "${HOST_SA}" || error_exit 3 "Failed IAM binding host->notion"
    fi
    if service_enabled "${HOST_SERVICE}" || service_enabled "${UI_SERVICE}"; then
        grant_invoker "${HOST_SERVICE}" "${UI_SA}" || error_exit 3 "Failed IAM binding ui->host"
    fi
    if service_enabled "${HOST_SERVICE}" || service_enabled "${FRONTEND_SERVICE}"; then
        grant_invoker "${HOST_SERVICE}" "${FRONTEND_SA}" || error_exit 3 "Failed IAM binding frontend->host"
    fi

    if service_enabled "${NOTION_SERVICE}"; then
        health_check "${NOTION_SERVICE}" "${NOTION_URL}" "/.well-known/agent.json" "false" || error_exit 4 "Health check failed for notion-agent"
    fi
    if service_enabled "${HOST_SERVICE}"; then
        health_check "${HOST_SERVICE}" "${HOST_URL}" "/.well-known/agent.json" "false" || error_exit 4 "Health check failed for host-agent"
    fi
    if service_enabled "${UI_SERVICE}"; then
        health_check "${UI_SERVICE}" "${UI_URL}" "/" "true" || error_exit 4 "Health check failed for streamlit-ui"
    fi
    if service_enabled "${FRONTEND_SERVICE}"; then
        health_check "${FRONTEND_SERVICE}" "${FRONTEND_URL}" "/" "true" || error_exit 4 "Health check failed for frontend"
    fi

    print_summary
}

main "$@"
