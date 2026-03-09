# Tasks: Frontend A2A Migration with Password Gate

**Input**: Design documents from `/specs/004-frontend-a2a-login-migration/`  
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: No explicit TDD requirement in the feature spec; this task list prioritizes implementation and validation tasks.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Establish migration scaffolding and shared configuration files.

- [x] T001 Create frontend environment template with login and agent URL variables in `frontend/.env.example`
- [x] T002 Update feature quickstart command flow for Next.js-first local startup in `specs/004-frontend-a2a-login-migration/quickstart.md`
- [x] T003 [P] Add migration overview section describing new frontend primary entrypoint in `README.md`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Implement shared auth and endpoint configuration required by all user stories.

**⚠️ CRITICAL**: No user story work starts before this phase is complete.

- [x] T004 Create shared auth constants/utilities for cookie and password env names in `frontend/lib/auth-config.ts`
- [x] T005 [P] Create shared host-agent endpoint resolver for server/client usage in `frontend/lib/agent-config.ts`
- [x] T006 Refactor route protection middleware to use shared auth config in `frontend/middleware.ts`
- [x] T007 [P] Refactor login API to use shared auth config and explicit missing-env handling in `frontend/app/api/auth/login/route.ts`
- [x] T008 [P] Refactor logout API to use shared auth config and centralized cookie key in `frontend/app/api/auth/logout/route.ts`
- [x] T009 Refactor chat proxy to use shared endpoint config and normalized failure payloads in `frontend/app/api/chat/route.ts`

**Checkpoint**: Foundation complete; user stories can now proceed.

---

## Phase 3: User Story 1 - Access New Unified Chat App (Priority: P1) 🎯 MVP

**Goal**: Users authenticate with password and chat with agents through preserved A2A flow.

**Independent Test**: Open frontend, confirm `/chat` redirects to `/login`, login with valid password, send a message and receive agent response.

### Implementation for User Story 1

- [x] T010 [US1] Improve login form validation and backend error rendering for empty/invalid password in `frontend/components/auth/login-form.tsx`
- [x] T011 [US1] Implement root route redirect based on auth state to `/login` or `/chat` in `frontend/app/page.tsx`
- [x] T012 [P] [US1] Align login page copy/metadata with restricted-access behavior in `frontend/app/login/page.tsx`
- [x] T013 [US1] Harden chat shell send flow for immediate content, taskId, and missing-response branches in `frontend/components/chat/chat-shell.tsx`
- [x] T014 [P] [US1] Harden host agent client request/stream/poll parsing and timeout behavior in `frontend/lib/hostAgentClient.ts`
- [x] T015 [US1] Add explicit unavailable-agent and timeout UI states in `frontend/components/chat/message-list.tsx`
- [x] T016 [US1] Add US1 acceptance validation steps for auth + chat flow in `specs/004-frontend-a2a-login-migration/quickstart.md`

**Checkpoint**: User Story 1 is independently functional and testable.

---

## Phase 4: User Story 2 - Migrate Legacy Agent Entry Points (Priority: P2)

**Goal**: Remove dependency on legacy `ui/a2a_app.py` for user-facing operations and preserve agent workflow parity in frontend.

**Independent Test**: Execute all previously supported user-facing agent flows from frontend without opening legacy Streamlit UI.

### Implementation for User Story 2

- [x] T017 [US2] Create migration parity matrix mapping legacy UI behavior to frontend routes/components in `specs/004-frontend-a2a-login-migration/research.md`
- [x] T018 [US2] Add context/task continuity support in frontend request payload assembly in `frontend/components/chat/chat-shell.tsx`
- [x] T019 [P] [US2] Extend hook-level lifecycle controls (subscription cleanup and cancel-safe behavior) in `frontend/hooks/useAgentClient.ts`
- [x] T020 [P] [US2] Align host-agent client payload and event normalization with legacy A2A semantics in `frontend/lib/hostAgentClient.ts`
- [x] T021 [US2] Update repository run instructions to make frontend the default UI path in `README.md`
- [x] T022 [US2] Mark `ui/a2a_app.py` as fallback-only and document deprecation in `ui/README.md`
- [x] T023 [US2] Add migration verification checklist for “no legacy UI required” in `specs/004-frontend-a2a-login-migration/quickstart.md`

**Checkpoint**: User Story 2 is independently functional and testable.

---

## Phase 5: User Story 3 - Secure and Reliable Deployment Path (Priority: P3)

**Goal**: Deploy migrated frontend flow with password gate and stable A2A connectivity in hosted runtime.

**Independent Test**: Deploy to Cloud Run with required env vars, validate login enforcement, and complete end-to-end authenticated chat.

### Implementation for User Story 3

- [x] T024 [US3] Add frontend Cloud Run service runtime env mapping for `AUTH_PASSWORD` and host-agent URL in `deploy/deploy.sh`
- [x] T025 [P] [US3] Add Next.js frontend container definition for production deployment in `deploy/Dockerfile.frontend`
- [x] T026 [US3] Add Cloud Build config for frontend image build/push in `deploy/cloudbuild.frontend.yaml`
- [x] T027 [US3] Update deployment orchestration to support frontend service build/deploy path in `deploy/deploy.sh`
- [x] T028 [P] [US3] Document deployment env contract changes (`AUTH_PASSWORD` mapping) in `README.md`
- [x] T029 [US3] Add hosted smoke validation steps for auth gate and A2A chat chain in `specs/004-frontend-a2a-login-migration/quickstart.md`

**Checkpoint**: User Story 3 is independently functional and testable.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Final hardening and cross-story quality checks.

- [x] T030 [P] Normalize auth and chat contract wording with implemented behavior in `specs/004-frontend-a2a-login-migration/contracts/auth-api.md`
- [x] T031 [P] Normalize A2A integration contract examples and failure semantics in `specs/004-frontend-a2a-login-migration/contracts/a2a-chat-interface.md`
- [x] T032 Record final end-to-end validation evidence and rollout notes in `specs/004-frontend-a2a-login-migration/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: No dependencies.
- **Phase 2 (Foundational)**: Depends on Phase 1; blocks all user stories.
- **Phase 3 (US1)**: Depends on Phase 2; MVP slice.
- **Phase 4 (US2)**: Depends on Phase 2 and integrates with US1 chat/auth baseline.
- **Phase 5 (US3)**: Depends on Phase 2 and requires US1 auth/chat behavior for deploy validation.
- **Phase 6 (Polish)**: Depends on completion of target user stories.

### User Story Dependencies

- **US1 (P1)**: Starts after Foundational.
- **US2 (P2)**: Starts after Foundational; relies on US1 baseline but remains independently testable.
- **US3 (P3)**: Starts after Foundational; validates deployed behavior of migrated frontend.

### Within Each User Story

- Shared config first, then UI/API behavior, then validation/documentation updates.
- Tasks touching the same file are sequenced; tasks on separate files marked `[P]` can run in parallel.

### Parallel Opportunities

- Setup: `T003` can run with `T001-T002`.
- Foundational: `T005`, `T007`, `T008` can run concurrently after `T004`.
- US1: `T012` and `T014` can run in parallel with `T010-T011`.
- US2: `T019` and `T020` can run in parallel with `T017-T018`.
- US3: `T025` and `T028` can run in parallel with `T024`.
- Polish: `T030` and `T031` can run in parallel before `T032`.

---

## Parallel Example: User Story 1

```bash
# Parallel task batch for US1
Task: "T012 [US1] Align login page copy/metadata in frontend/app/login/page.tsx"
Task: "T014 [US1] Harden host agent client in frontend/lib/hostAgentClient.ts"
```

## Parallel Example: User Story 2

```bash
# Parallel task batch for US2
Task: "T019 [US2] Extend hook lifecycle controls in frontend/hooks/useAgentClient.ts"
Task: "T020 [US2] Align A2A event normalization in frontend/lib/hostAgentClient.ts"
```

## Parallel Example: User Story 3

```bash
# Parallel task batch for US3
Task: "T025 [US3] Add deploy/Dockerfile.frontend"
Task: "T028 [US3] Update deployment env docs in README.md"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1 and Phase 2.
2. Complete Phase 3 (US1).
3. Validate login gate + authenticated A2A chat as MVP.

### Incremental Delivery

1. Deliver US1 for immediate user value.
2. Deliver US2 to complete migration away from legacy UI.
3. Deliver US3 to finalize Cloud Run deployment path.
4. Finish with Polish tasks.

### Parallel Team Strategy

1. Team completes Setup + Foundational together.
2. After Foundation checkpoint:
- Engineer A drives US1 UI/auth.
- Engineer B drives US2 migration parity.
- Engineer C drives US3 deployment updates.
3. Consolidate with Phase 6 cross-cutting validation.

---

## Notes

- All tasks follow required checklist format: `- [ ] T### [P?] [US?] Description with file path`.
- `[US#]` labels are used only in user story phases.
- Tasks are intentionally specific to be directly executable by an LLM or engineer.
