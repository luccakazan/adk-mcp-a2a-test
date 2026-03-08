# Tasks: GCP Cloud Run Deployment

**Input**: Design documents from `/specs/003-gcp-cloudrun-deploy/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/deploy-cli.md

**Tests**: Test tasks are not included because the feature spec does not explicitly request TDD or new automated tests.

**Organization**: Tasks are grouped by user story so each story can be implemented and validated independently.

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Create deployment scaffolding and service-specific container files.

- [X] T001 Create deployment directory structure in `deploy/` and add executable placeholder script at `deploy/deploy.sh`
- [X] T002 Create Streamlit service container definition in `deploy/Dockerfile.streamlit-ui`
- [X] T003 Create Host Agent service container definition in `deploy/Dockerfile.host-agent`
- [X] T004 Create Notion Agent service container definition in `deploy/Dockerfile.notion-agent`
- [X] T005 [P] Add deployment artifact exclusions in `.dockerignore`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Implement shared auth/runtime foundations required by all user stories.

**CRITICAL**: No user story work begins until this phase is complete.

- [X] T006 Add Cloud Run ID-token dependency to `requirements.txt`
- [X] T007 Create shared Cloud Run auth helper module in `utils/cloudrun_auth.py`
- [X] T008 [P] Add deployment-focused environment constants and comments in `config.py`
- [X] T009 [P] Add common deploy script utilities (logging, command runner, env loading) in `deploy/deploy.sh`
- [X] T010 Implement deploy script argument parsing (`--project`, `--region`, `--service`, `--dry-run`, `--skip-build`) in `deploy/deploy.sh`
- [X] T011 Implement prerequisite checks (`gcloud`, auth, required env vars) in `deploy/deploy.sh`

**Checkpoint**: Foundation is ready for story implementation.

---

## Phase 3: User Story 1 - Deploy All Services to Cloud Run (Priority: P1) 🎯 MVP

**Goal**: Deploy streamlit-ui, host-agent, and notion-agent as separate Cloud Run services with working end-to-end A2A flow.

**Independent Test**: Run `./deploy/deploy.sh --service all` and verify the printed Streamlit URL serves the app and produces a host->notion response.

- [X] T012 [US1] Implement final Notion container build steps and runtime command in `deploy/Dockerfile.notion-agent`
- [X] T013 [US1] Implement final Host container build steps and runtime command in `deploy/Dockerfile.host-agent`
- [X] T014 [US1] Implement final Streamlit container build steps and runtime command in `deploy/Dockerfile.streamlit-ui`
- [X] T015 [US1] Implement Artifact Registry repository bootstrap in `deploy/deploy.sh`
- [X] T016 [US1] Implement image build and push flow for `notion-agent` in `deploy/deploy.sh`
- [X] T017 [US1] Implement image build and push flow for `host-agent` in `deploy/deploy.sh`
- [X] T018 [US1] Implement image build and push flow for `streamlit-ui` in `deploy/deploy.sh`
- [X] T019 [US1] Implement Notion service deploy and URL capture in `deploy/deploy.sh`
- [X] T020 [US1] Implement Host service deploy with `NOTION_AGENT_A2A_URL` injection in `deploy/deploy.sh`
- [X] T021 [US1] Implement Streamlit deploy with `HOST_AGENT_A2A_URL` injection and unauthenticated ingress in `deploy/deploy.sh`
- [X] T022 [US1] Implement deployment summary output with service URLs in `deploy/deploy.sh`

**Checkpoint**: US1 is deployable and demoable as MVP.

---

## Phase 4: User Story 2 - Configure Environment and Secrets (Priority: P1)

**Goal**: Securely provision secrets with Secret Manager and bind them to each Cloud Run service.

**Independent Test**: Deploy `notion-agent` only and confirm startup succeeds with secrets mounted via `--set-secrets` and no credentials embedded in images.

- [X] T023 [US2] Implement Secret Manager secret creation/verification logic for `google-api-key`, `notion-api-key`, and `streamlit-app-password` in `deploy/deploy.sh`
- [X] T024 [P] [US2] Implement service account creation for `sa-notion-agent`, `sa-host-agent`, and `sa-streamlit-ui` in `deploy/deploy.sh`
- [X] T025 [US2] Implement IAM bindings for `roles/secretmanager.secretAccessor` per service account in `deploy/deploy.sh`
- [X] T026 [US2] Implement deploy-time secret mounts for `notion-agent` in `deploy/deploy.sh`
- [X] T027 [US2] Implement deploy-time secret mounts for `host-agent` in `deploy/deploy.sh`
- [X] T028 [US2] Implement deploy-time secret mounts for `streamlit-ui` in `deploy/deploy.sh`
- [X] T029 [US2] Enforce region resolution from `GOOGLE_CLOUD_LOCATION` for all GCP resources in `deploy/deploy.sh`

**Checkpoint**: US2 secures credentials and region configuration.

---

## Phase 5: User Story 3 - Automated Deployment Script (Priority: P2)

**Goal**: Provide an idempotent CLI workflow to deploy all or one service with clear failure handling.

**Independent Test**: Run `./deploy/deploy.sh --dry-run`, `./deploy/deploy.sh --service host-agent`, and full deploy twice to verify idempotency and clear output.

- [X] T030 [US3] Implement service filtering (`all`, `notion-agent`, `host-agent`, `streamlit-ui`) in `deploy/deploy.sh`
- [X] T031 [US3] Implement `--skip-build` path for deploy-only updates in `deploy/deploy.sh`
- [X] T032 [US3] Implement idempotent resource guards for repo/service-accounts/secrets in `deploy/deploy.sh`
- [X] T033 [US3] Implement exit code contract (`0-4`) and failure messaging in `deploy/deploy.sh`
- [X] T034 [US3] Implement post-deploy health checks for agents (`/.well-known/agent.json`) and UI (`/`) in `deploy/deploy.sh`
- [X] T035 [US3] Align deployment script examples and options in `specs/003-gcp-cloudrun-deploy/quickstart.md`

**Checkpoint**: US3 enables repeatable, operator-friendly deployments.

---

## Phase 6: User Story 4 - Service-to-Service Authentication (Priority: P2)

**Goal**: Enforce IAM-authenticated calls from streamlit-ui->host-agent and host-agent->notion-agent.

**Independent Test**: Direct unauthenticated call to host/notion returns 403, while authenticated in-system calls succeed.

- [X] T036 [US4] Integrate Cloud Run ID token retrieval into host outbound A2A client creation in `host_agent/remote_connections.py`
- [X] T037 [US4] Integrate Cloud Run ID token retrieval into UI outbound A2A client creation in `ui/a2a_app.py`
- [X] T038 [P] [US4] Add local-runtime fallback behavior when not on Cloud Run in `utils/cloudrun_auth.py`
- [X] T039 [US4] Grant `roles/run.invoker` from `sa-host-agent` to `notion-agent` in `deploy/deploy.sh`
- [X] T040 [US4] Grant `roles/run.invoker` from `sa-streamlit-ui` to `host-agent` in `deploy/deploy.sh`
- [X] T041 [US4] Enforce authenticated ingress for backend services and public ingress for Streamlit in `deploy/deploy.sh`

**Checkpoint**: US4 secures inter-service traffic with IAM.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Final hardening, documentation parity, and operational readiness.

- [X] T042 [P] Add deployment section and Cloud Run architecture notes to `README.md`
- [X] T043 [P] Add service-specific deployment notes to `deploy README.md`
- [X] T044 Validate quickstart end-to-end against actual deploy script behavior in `specs/003-gcp-cloudrun-deploy/quickstart.md`
- [X] T045 Perform script shell quality pass (`set -euo pipefail`, quoting, trap cleanup) in `deploy/deploy.sh`

---

## Dependencies & Execution Order

### Phase Dependencies

- Phase 1 (Setup): starts immediately.
- Phase 2 (Foundational): depends on Phase 1 completion and blocks all user stories.
- Phase 3 (US1): depends on Phase 2.
- Phase 4 (US2): depends on Phase 2; can proceed after US1 or in parallel once deploy flow exists.
- Phase 5 (US3): depends on core deploy commands from US1.
- Phase 6 (US4): depends on US1 deployment wiring and US2 service-account setup.
- Phase 7 (Polish): depends on all selected user stories complete.

### User Story Dependencies

- **US1 (P1)**: no dependency on other stories after Foundational.
- **US2 (P1)**: no dependency on other stories after Foundational; complements US1.
- **US3 (P2)**: depends on US1 baseline deploy behavior.
- **US4 (P2)**: depends on US1 deployed services and US2 IAM/service accounts.

### Within Each User Story

- Dockerfiles before build/push tasks.
- Build/push before deploy tasks.
- Deploy before health-check and summary tasks.
- IAM grants before restricted-ingress verification.

---

## Parallel Opportunities

- **Setup**: T005 can run parallel to T002-T004.
- **Foundational**: T008 and T009 can run parallel after T006-T007.
- **US1**: T012-T014 can run parallel; T016-T018 can run parallel after T015.
- **US2**: T024 can run parallel with T023; then T026-T028 can be split by service.
- **US4**: T038 can run in parallel with T036/T037.
- **Polish**: T042 and T043 can run in parallel.

## Parallel Example: User Story 1

```bash
# Parallel container work
Task: T012 [US1] deploy/Dockerfile.notion-agent
Task: T013 [US1] deploy/Dockerfile.host-agent
Task: T014 [US1] deploy/Dockerfile.streamlit-ui

# Parallel image builds after registry bootstrap
Task: T016 [US1] Build/push notion-agent image
Task: T017 [US1] Build/push host-agent image
Task: T018 [US1] Build/push streamlit-ui image
```

## Parallel Example: User Story 2

```bash
# Parallel setup tasks
Task: T023 [US2] Secret creation/verification
Task: T024 [US2] Service account creation

# Parallel per-service secret wiring
Task: T026 [US2] Secret mounts for notion-agent
Task: T027 [US2] Secret mounts for host-agent
Task: T028 [US2] Secret mounts for streamlit-ui
```

## Parallel Example: User Story 3

```bash
# Parallel operator improvements
Task: T033 [US3] Exit code and error formatting
Task: T035 [US3] Quickstart CLI alignment
```

## Parallel Example: User Story 4

```bash
# Parallel auth changes
Task: T036 [US4] Host outbound token auth
Task: T037 [US4] UI outbound token auth
Task: T038 [US4] Local fallback in shared auth helper
```

## Implementation Strategy

### MVP First (US1)

1. Complete Phase 1 and Phase 2.
2. Complete US1 (Phase 3) to achieve first cloud deployment.
3. Validate end-to-end UI -> host -> notion flow from Cloud Run.

### Incremental Delivery

1. Add US2 to secure secrets and configuration.
2. Add US3 for repeatable CLI automation and idempotency.
3. Add US4 for IAM-locked backend access.
4. Finish with polish and documentation updates.

### Team Parallel Strategy

1. Engineer A: Dockerfiles and build/deploy flow (US1).
2. Engineer B: Secret Manager + IAM role wiring (US2/US4 IAM tasks).
3. Engineer C: Script UX/idempotency + docs (US3 + Polish).

At merge time, run a full deploy validation from `specs/003-gcp-cloudrun-deploy/quickstart.md`.