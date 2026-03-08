# Feature Specification: GCP Cloud Run Deployment

**Feature Branch**: `003-gcp-cloudrun-deploy`  
**Created**: 2026-03-08  
**Status**: Draft  
**Input**: User description: "I want to deploy my code to GCP Cloud Run. There is one application for the streamlit app that communicates through A2A with the host_agent that communicates with the notion_agent using A2A as well. What is the best deploy architecture for this? Should we deploy each one in a separate service and connect them?"

## Clarifications

### Session 2026-03-08

- Q: Should the deployed Streamlit UI require user authentication (app-level login) to use it? → A: Keep existing HMAC-based login — users must authenticate in the UI before using the agent.
- Q: How should API keys and secrets be provided to Cloud Run services? → A: GCP Secret Manager — secrets stored centrally and mounted as env vars at runtime.
- Q: How should the Streamlit UI authenticate when calling the Host Agent Cloud Run service? → A: Use a GCP service account on the Streamlit UI service with Cloud Run Invoker role on the Host Agent — automatic ID token injection.
- Q: Which GCP region should the services be deployed to? → A: `us-central1`, as already configured in the existing `GOOGLE_CLOUD_LOCATION` environment variable.
- Q: Should the deployment use a single shared Dockerfile template or separate Dockerfiles per service? → A: Separate Dockerfile per service — each has its own COPY and CMD tailored to that service.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Deploy All Services to Cloud Run (Priority: P1)

As a developer, I want to deploy the entire multi-agent system (Streamlit UI, Host Agent, Notion Agent) to GCP Cloud Run so that the application is accessible on the internet without managing infrastructure.

Each component runs as an independent Cloud Run service:
- **Streamlit UI service** — serves the web interface and communicates with the Host Agent via its Cloud Run URL over HTTPS.
- **Host Agent service** — receives requests from the Streamlit UI and delegates to the Notion Agent via its Cloud Run URL over HTTPS.
- **Notion Agent service** — handles Notion API interactions and responds to the Host Agent.

This multi-service architecture is the recommended approach because:
1. Each service can scale independently based on its own traffic patterns.
2. Services can be updated and redeployed individually without downtime to the others.
3. It mirrors the existing local A2A architecture where each agent is already a separate process.
4. It follows the principle of least privilege — each service only needs credentials for its own integrations.

**Why this priority**: This is the core deliverable — without deployment, no other feature matters. It transforms a local-only system into a cloud-accessible application.

**Independent Test**: Deploy all three services to Cloud Run and verify the Streamlit UI is reachable at its public URL, can submit a query, and receives a response that flows through host_agent → notion_agent and back.

**Acceptance Scenarios**:

1. **Given** the developer has a GCP project with Cloud Run enabled, **When** they run the deployment process, **Then** three separate Cloud Run services are created (streamlit-ui, host-agent, notion-agent) and each reports a healthy status.
2. **Given** all three services are deployed, **When** a user navigates to the Streamlit UI URL, **Then** the UI loads and the user can interact with the agent system end-to-end.
3. **Given** the services are deployed, **When** the Host Agent service receives a request from the Streamlit UI, **Then** it successfully communicates with the Notion Agent service via its internal/public Cloud Run URL using A2A protocol.

---

### User Story 2 - Configure Environment and Secrets (Priority: P1)

As a developer, I want environment variables and API keys (Notion API key, Google API key, service URLs) to be securely configured for each Cloud Run service so that credentials are not hardcoded or exposed.

**Why this priority**: Without proper secrets configuration, the deployed services cannot function. This is a prerequisite for a working deployment, equal in importance to the deployment itself.

**Independent Test**: Deploy a single agent service with its required secrets configured, and verify the service starts successfully and can access its external APIs.

**Acceptance Scenarios**:

1. **Given** the developer has API keys, **When** they deploy a service, **Then** the secrets are injected as environment variables at runtime without appearing in the container image or deployment scripts committed to version control.
2. **Given** the services are deployed, **When** the Host Agent needs the Notion Agent URL, **Then** it reads the Cloud Run service URL from its environment configuration rather than using localhost.

---

### User Story 3 - Automated Deployment Script (Priority: P2)

As a developer, I want a single deployment command or script that builds and deploys all three services to Cloud Run so that deployments are repeatable and not error-prone.

**Why this priority**: Manual multi-step deployments are error-prone and slow. An automated script ensures consistency and allows the team to deploy confidently and frequently.

**Independent Test**: Run the deployment script from a clean state and verify all three services are deployed and functional without any manual intervention beyond providing GCP project configuration.

**Acceptance Scenarios**:

1. **Given** the developer is authenticated with `gcloud`, **When** they run the deployment script, **Then** all three services are built and deployed to Cloud Run in the correct order (notion-agent first, then host-agent, then streamlit-ui) to respect service URL dependencies.
2. **Given** a previously deployed system, **When** the developer runs the deployment script again after code changes, **Then** only the changed services are redeployed (or all are redeployed idempotently without errors).

---

### User Story 4 - Service-to-Service Authentication (Priority: P2)

As a developer, I want the Cloud Run services to communicate securely with each other so that the Notion Agent and Host Agent are not publicly exposed to unauthorized callers.

**Why this priority**: In a production deployment, backend agent services should not be openly accessible. Only the Streamlit UI should be public-facing; the agent services should only accept authenticated requests from other services in the system.

**Independent Test**: Attempt to call the Host Agent or Notion Agent service URL directly from an unauthenticated client and verify the request is rejected.

**Acceptance Scenarios**:

1. **Given** the agent services are deployed with restricted access, **When** an unauthenticated external client attempts to call the Host Agent or Notion Agent, **Then** the request is rejected with a 403 Forbidden error.
2. **Given** the Streamlit UI service runs under a service account with `roles/run.invoker` on the Host Agent, **When** it sends an A2A request with an auto-fetched Google ID token, **Then** the request is authenticated and processed successfully.
3. **Given** a user navigates to the Streamlit UI URL, **When** they have not yet logged in, **Then** they see the HMAC-based login screen and cannot access agent functionality until authenticated.

---

### Edge Cases

- What happens when the Notion Agent service is temporarily unavailable (e.g., during redeployment)? The Host Agent should handle timeouts gracefully and return an appropriate error to the UI.
- What happens when a service exceeds its Cloud Run memory or CPU limits? The service should return a server error rather than hanging indefinitely.
- What happens when the Streamlit UI is deployed before the agent services? The UI should display a clear connection error message rather than crashing.
- How does the system handle cold starts? Cloud Run services may have startup latency; the A2A communication timeouts should account for cold start delays.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Each component (Streamlit UI, Host Agent, Notion Agent) MUST be deployed as a separate Cloud Run service with its own container image.
- **FR-002**: The Streamlit UI service MUST be configured to communicate with the Host Agent via the Host Agent's Cloud Run service URL (replacing localhost references).
- **FR-003**: The Host Agent service MUST be configured to communicate with the Notion Agent via the Notion Agent's Cloud Run service URL (replacing localhost references).
- **FR-004**: All API keys and secrets (GOOGLE_API_KEY, NOTION_API_KEY, HMAC login password) MUST be stored in GCP Secret Manager and mounted as environment variables at Cloud Run service runtime — never baked into container images or passed as plain-text CLI flags.
- **FR-005**: Service URLs (HOST_AGENT_A2A_URL, NOTION_AGENT_A2A_URL) MUST be configurable via environment variables to support different deployment environments.
- **FR-005a**: The deployment region MUST be read from the existing `GOOGLE_CLOUD_LOCATION` environment variable (default: `us-central1`). All three services and the Artifact Registry repository MUST be deployed to the same region.
- **FR-006**: A deployment script or set of commands MUST exist that automates the build and deploy process for all three services.
- **FR-007**: The Streamlit UI service MUST be publicly accessible at the Cloud Run level (allows unauthenticated ingress) so end users can reach the login page. The existing HMAC-based application-level login MUST remain active to prevent unauthorized use of the agent system.
- **FR-008**: The Host Agent and Notion Agent services MUST restrict access to authenticated callers only. Service-to-service authentication MUST use GCP IAM: each calling service runs under a dedicated service account that is granted `roles/run.invoker` on the target service. Callers MUST attach a Google-signed ID token in the Authorization header when making requests to restricted services.
- **FR-009**: Each service MUST expose a health check endpoint so that Cloud Run can determine service readiness.
- **FR-010**: Each service MUST have its own dedicated Dockerfile with a tailored `COPY` and `CMD` for its specific entrypoint (e.g., `streamlit run` for the UI, `python -m host_agent` for the Host Agent, `python -m notion_agent` for the Notion Agent). The existing `Dockerfile.template` may serve as a starting reference but will be superseded by the per-service Dockerfiles.

### Key Entities

- **Cloud Run Service**: A deployed container instance on GCP Cloud Run. Each service has a unique URL, its own scaling configuration, environment variables, and access policies. Three services exist: streamlit-ui, host-agent, notion-agent.
- **Service Account**: A GCP identity used by Cloud Run services to authenticate with each other and access GCP resources. The Streamlit UI service account needs `roles/run.invoker` on the Host Agent; the Host Agent service account needs `roles/run.invoker` on the Notion Agent. Each service account also needs `roles/secretmanager.secretAccessor` for its required secrets.
- **Container Image**: A built Docker image stored in a container registry (e.g., Artifact Registry). One image per service, each built from its own dedicated Dockerfile with service-specific entrypoint and file copies.
- **A2A Connection**: The inter-service communication channel using A2A protocol over HTTPS. In the cloud deployment, these replace the localhost connections used in local development.
- **GCP Secret**: A secret stored in GCP Secret Manager. Each secret holds a single sensitive value (e.g., NOTION_API_KEY). Secrets are referenced by Cloud Run services and mounted as environment variables at container startup.

## Assumptions

- The developer has a GCP project with Cloud Run API, Artifact Registry API, and Secret Manager API enabled.
- The developer has `gcloud` CLI installed and authenticated with appropriate permissions (Cloud Run Admin, Artifact Registry Writer, Service Account User, Secret Manager Admin).
- The existing codebase already supports configuration via environment variables (confirmed by reviewing `config.py`).
- The deployment region (`us-central1`) is already configured in the `.env` file via `GOOGLE_CLOUD_LOCATION`. The deployment script should read this value rather than hardcoding a region.
- The A2A protocol works over HTTPS without modification (it uses standard HTTP transport).
- Cloud Run's default concurrency and scaling settings are acceptable for initial deployment; fine-tuning is out of scope.
- The ElevenLabs agent is out of scope for this deployment (it is not currently present in the active codebase on the working branch).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: All three Cloud Run services start successfully and report a healthy status within 60 seconds of deployment.
- **SC-002**: A user can access the Streamlit UI via its public Cloud Run URL, submit a query, and receive a complete response that involved the host_agent delegating to the notion_agent — confirming end-to-end A2A communication works.
- **SC-003**: The full deployment process (build + deploy all 3 services) can be completed by running a single script or command sequence.
- **SC-004**: Backend agent services (host-agent, notion-agent) reject unauthenticated external requests.
- **SC-005**: Redeployment of a single service does not cause downtime for the other services.
