<!--
SYNC IMPACT REPORT
==================
Version change: (none) → 1.0.0
Modified principles: N/A (initial ratification)
Added sections: Core Principles, Technology Stack, Development Workflow, Governance
Removed sections: N/A
Templates requiring updates:
  ✅ .specify/templates/plan-template.md — Constitution Check gates verified; no conflict
  ✅ .specify/templates/spec-template.md — Scope/requirement sections align with principles
  ✅ .specify/templates/tasks-template.md — Task categories align with agent-first and test principles
Follow-up TODOs: None — all placeholders resolved.
-->

# ADK A2A Notion-ElevenLabs Integration Constitution

## Core Principles

### I. Agent-First Design

Every feature MUST be implemented as a self-contained agent with a single, well-defined
responsibility. Agents are independently startable, independently testable, and independently
deployable units. No agent module MAY import directly from another agent module. Shared
utilities belong in top-level packages (`utils/`, `config.py`), not inside agent directories.

### II. A2A Protocol for Inter-Agent Communication

All communication between agents MUST use the A2A (Agent-to-Agent) protocol over HTTP.
No direct function calls or shared in-process state between agents is permitted. Each agent
MUST expose a standard A2A-compliant JSON endpoint (default ports: HostAgent 8001,
NotionAgent 8002, ElevenLabsAgent 8003). Protocol deviations MUST be explicitly justified
and documented.

### III. MCP for External Service Integration

All integrations with external APIs (Notion, ElevenLabs) MUST be mediated via MCP
(Model Context Protocol) servers. Agents MUST NOT call third-party API client libraries
directly inside agent logic. MCP server references are declared in `config.py` and kept
independently configurable via environment variables.

### IV. Test-First — Independent Agent Testing (NON-NEGOTIABLE)

Every agent MUST ship with a `test_client.py` that exercises its A2A interface in
isolation. Integration tests under `tests/` MUST use `pytest` and MUST automate
agent startup, request execution, and assertion. Tests MUST be runnable per-agent
without requiring the full system to be up. No agent feature is considered complete
until its corresponding test passes independently.

### V. Observability & Simplicity

Agents MUST write structured logs to the `logs/` directory. Each agent response MUST
be traceable to its originating request. Follow YAGNI: prefer the simplest design that
satisfies current requirements. Complexity MUST be justified — if a simpler alternative
exists, it MUST be preferred. Premature abstraction is treated as a defect.

## Technology Stack

- **Language**: Python 3.13+
- **Agent Framework**: Google ADK (Agent Development Kit)
- **LLM Model**: Gemini 2.0 Flash (configurable via `ADK_MODEL` env var)
- **Inter-Agent Transport**: A2A protocol over HTTP/JSON
- **External Service Integration**: MCP (Model Context Protocol) servers
- **UI**: Streamlit (two modes: embedded runner and decoupled A2A client)
- **Testing**: pytest for integration tests; per-agent `test_client.py` for standalone tests
- **Package Manager**: `uv` (recommended); `pip` supported
- **Configuration**: `config.py` as the single source of truth; `.env` for secrets

All technology choices MUST be documented in `config.py` or `pyproject.toml`.
Introducing a new runtime dependency requires updating `pyproject.toml` and `README.md`.

## Development Workflow

1. **Local setup**: `uv pip install -e ".[dev]"` from repo root after creating `.venv`.
2. **Running the system**: `python scripts/start_agents.py` starts all agents; logs go to `logs/`.
3. **Agent isolation testing**: Start a single agent (`python -m <agent> --port <PORT>`)
   and run its `test_client.py` in a separate terminal.
4. **Automated integration tests**: `pytest -v` from repo root. Tests manage agent
   lifecycle automatically.
5. **UI**: `streamlit run ui/a2a_app.py --server.port 8080` (A2A client UI, recommended)
   or `streamlit run ui/app.py --server.port 8080` (embedded runner UI).
6. **Stopping services**: `pkill -f "_agent"`.

All new features MUST pass the Constitution Check in `plan.md` before implementation begins.
Code review MUST verify that A2A boundaries, MCP mediation, and test coverage are maintained.

## Governance

This constitution supersedes all other design guidance for this repository. Amendments
require: (1) a documented rationale, (2) a version bump following semantic versioning
(MAJOR for principle removals/redefinitions, MINOR for additions, PATCH for clarifications),
(3) an updated Sync Impact Report prepended as an HTML comment, and (4) propagation to
all dependent templates and docs listed in the report.

All pull requests MUST verify compliance with Core Principles before merge. Complexity
violations MUST be justified in the `Complexity Tracking` section of `plan.md`. The
`README.md` is the authoritative runtime guidance document for this project.

**Version**: 1.0.0 | **Ratified**: 2026-03-06 | **Last Amended**: 2026-03-06
