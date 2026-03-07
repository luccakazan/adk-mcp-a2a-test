# Spec Readiness Checklist: Streamlit Login & Access Protection

**Purpose**: Pre-implementation gate — validate requirement quality across security/code and GCP deployment dimensions before coding starts
**Created**: 2026-03-06
**Audience**: Feature author
**Feature**: [spec.md](../spec.md) · [plan.md](../plan.md) · [contracts/env-vars.md](../contracts/env-vars.md)

---

## Requirement Completeness

- [ ] CHK001 — Are the visual requirements for the login screen (form layout, button labels, error message text) defined beyond "a password input and submit button"? [Completeness, Gap — Spec §FR-001]
- [ ] CHK002 — Are requirements defined for where the "Logout" button appears (sidebar, header, dedicated section)? [Completeness, Gap — Spec §FR-005]
- [ ] CHK003 — Is there a requirement for what happens to in-progress chat state when the user logs out (conversation history cleared vs. preserved)? [Completeness, Gap — Spec §FR-005]
- [ ] CHK004 — Are requirements specified for the behaviour at the **second browser tab** edge case beyond "both tabs have access"? [Completeness, Spec §Edge Cases]
- [ ] CHK005 — Is the error message copy for blank-password submission and for misconfigured app distinct and separately specified? [Completeness, Spec §Edge Cases, Spec §FR-007]

---

## Requirement Clarity

- [ ] CHK006 — Is "clear, non-technical error message" in FR-003 defined with the actual message text or at minimum a content constraint (e.g., "must not reveal whether the password exists")? [Clarity, Spec §FR-003]
- [ ] CHK007 — Is "persist the authenticated state within a browser session" in FR-004 clarified to specify the concrete mechanism (`st.session_state`) or is it intentionally technology-agnostic? [Clarity, Spec §FR-004]
- [ ] CHK008 — Is "visible Logout button" in FR-005 measurable? Does the spec define what "visible" means (always present, only after login, minimum size/contrast)? [Clarity, Spec §FR-005]
- [ ] CHK009 — Is "clear misconfiguration error" in FR-007 specific enough that two developers would independently produce the same error UX? [Clarity, Spec §FR-007]
- [ ] CHK010 — Is the term "fail safely" in User Story 3 defined precisely — does it mean block all access, show error and exit, or log-and-continue in degraded mode? [Clarity, Spec §US3]

---

## Requirement Consistency

- [ ] CHK011 — Is FR-007 (app blocks access if `STREAMLIT_APP_PASSWORD` is missing) consistent with User Story 3's phrasing "refuses to start (or logs a warning and fails safely)"? The parenthetical "or logs a warning" may allow a weaker behaviour. [Consistency, Spec §FR-007 vs §US3]
- [ ] CHK012 — Is the rejection of browser back-button access (US2 scenario 2) consistent with how `st.session_state` works? Does the spec account for the fact that Streamlit re-runs the script on back-navigation, which would re-evaluate the auth gate? [Consistency, Spec §US2, data-model.md §AuthSession]
- [ ] CHK013 — Does FR-006 (password exclusively from env var, never hardcoded) align with the contract, which specifies Secret Manager for Cloud Run but `.env` file for local? Is the distinction between "env var source" and "env var delivery mechanism" clear in the spec? [Consistency, Spec §FR-006 vs contracts/env-vars.md]

---

## Acceptance Criteria Quality

- [ ] CHK014 — Are acceptance scenarios for US1 measurable without implementation knowledge? Specifically, can "chat interface remains hidden" be verified by a reviewer who hasn't read the code? [Measurability, Spec §US1]
- [ ] CHK015 — Is "login check completes in <10ms" from the plan's Performance Goals traceable to a requirement or success criterion in spec.md? If it matters, it should be in FR or SC. [Traceability, Plan §Technical Context vs Spec §Success Criteria]
- [ ] CHK016 — Do the success criteria SC-001–SC-005 collectively verify all three user stories? Is there a measurable SC covering US2 (logout)? [Coverage, Spec §Success Criteria]

---

## Security Requirement Coverage

- [ ] CHK017 — Is there a requirement mandating that the password value MUST NOT appear in application logs, error outputs, or stack traces? [Coverage, contracts/env-vars.md §Logged: Never — Gap in spec.md]
- [ ] CHK018 — Is the choice of `hmac.compare_digest` over plain string equality documented as a requirement (timing-safe comparison) or only as an implementation decision in research.md? Should it be elevated to a non-functional requirement? [Clarity, research.md §Decision 2 — Gap in Spec §Requirements]
- [ ] CHK019 — Are there requirements for failed-attempt behaviour (rate-limiting, lockout, no-op)? The spec explicitly scopes these out — is that exclusion documented in Assumptions rather than silently omitted? [Coverage, Spec §Assumptions]
- [ ] CHK020 — Is there a requirement defining the minimum acceptable password strength or length for `STREAMLIT_APP_PASSWORD`? [Gap — not in spec.md, contracts, or plan]

---

## Deployment Requirement Coverage

- [ ] CHK021 — Are required GCP APIs (`secretmanager.googleapis.com`) listed as a deployment prerequisite in the spec or contract, so the implementer knows to enable them before the first deploy attempt? [Completeness, quickstart.md §3.2 — Gap in contracts/env-vars.md]
- [ ] CHK022 — Is the requirement that `--set-env-vars` MUST NOT be used for `STREAMLIT_APP_PASSWORD` on Cloud Run stated as a constraint in the spec or plan (not only in contracts/env-vars.md)? [Completeness, contracts/env-vars.md — Gap in plan.md §Constraints]
- [ ] CHK023 — Are IAM requirements for the Cloud Run service account specified? Specifically, is the `roles/secretmanager.secretAccessor` binding documented as a deployment requirement, not just a quickstart step? [Completeness, quickstart.md §3.5 — Gap in contracts/env-vars.md §Deployment]
- [ ] CHK024 — Is the Dockerfile a documented deliverable in the spec's project structure? (It appears in plan.md's source layout but not in spec.md's scope.) [Consistency, plan.md §Project Structure — Gap in spec.md]
- [ ] CHK025 — Are requirements defined for what happens to the Cloud Run service if the Secret Manager secret is deleted or access is revoked post-deploy? [Edge Case, Gap]

---

## Scenario & Edge Case Coverage

- [ ] CHK026 — Are requirements defined for concurrent requests from the same browser session during login (e.g., double-click on submit)? [Coverage, Edge Case — Gap]
- [ ] CHK027 — Is the Cloud Run cold-start scenario addressed — does the spec define acceptable behaviour when the container restarts mid-session and `st.session_state` is lost? [Coverage, Edge Case — data-model.md §AuthSession lifecycle step 4]
- [ ] CHK028 — Are requirements specified for the behaviour when the host agent service is unreachable after successful login (not a login concern, but is the scope boundary between this feature and the chat feature explicitly stated)? [Scope, Gap — Spec §Assumptions]

---

## Dependencies & Assumptions

- [ ] CHK029 — Is the assumption that `python-dotenv` is already a dependency and `load_dotenv()` is already called validated against the current `requirements.txt`? Is it safe to rely on this for local secret loading? [Assumption, contracts/env-vars.md §Local Development]
- [ ] CHK030 — Is the assumption that GCP billing is enabled documented as a prerequisite in the spec or contract, given that Secret Manager has usage-based billing (even though free tier is sufficient)? [Assumption, quickstart.md §Prerequisites — Gap in contracts]

---

## Traceability

- [ ] CHK031 — Are all seven functional requirements (FR-001–007) traceable to at least one acceptance scenario in a user story? [Traceability, Spec §Requirements]
- [ ] CHK032 — Are all five success criteria (SC-001–005) traceable to a functional requirement? SC-003 (password change requires only env var update) maps to FR-006 — is this link explicit? [Traceability, Spec §Success Criteria]

---

## Notes

- Items marked `[Gap]` identify requirements that are **absent** from the spec/plan and may need to be added or explicitly scoped out before implementation begins.
- Items marked `[Consistency]` identify potential contradictions between two existing documents.
- All items test the **quality of the written requirements**, not whether the implementation is correct.
- Suggested resolution for any failed item: either add the missing requirement to `spec.md` or add an explicit out-of-scope note to `spec.md §Assumptions`.
