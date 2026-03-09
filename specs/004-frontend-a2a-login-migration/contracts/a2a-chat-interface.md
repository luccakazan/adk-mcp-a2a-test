# Contract: Frontend-to-Host Agent A2A Interface

**Feature**: 004-frontend-a2a-login-migration  
**Date**: 2026-03-08  
**Type**: Integration contract (frontend -> host-agent)

## Overview

Defines how the new frontend communicates with the host agent while preserving A2A behavior used by the legacy UI flow.

## Transport

- Protocol: HTTP/JSON with optional SSE for streaming task updates.
- Primary target: `HOST_AGENT_URL` or `NEXT_PUBLIC_HOST_AGENT_URL`.
- Optional auth header: `Authorization: Bearer <HOST_AGENT_API_KEY>` when configured.

## Frontend Interface Options

1. Direct client route via `frontend/lib/hostAgentClient.ts`
- POST to host agent base URL.
- Optional stream subscription at `/stream?taskId=<id>`.
- Polling fallback at `/tasks/<taskId>/events`.

Browser execution mode:
- Uses same-origin proxy `POST /api/chat` for send operations.
- Uses same-origin proxy `GET /api/chat?taskId=<id>` for polling operations.
- Avoids cross-origin browser calls to host-agent directly.

2. Server proxy route via `POST /api/chat`
- Frontend sends payload to `/api/chat`.
- Handler forwards payload to host agent URL.
- Returns JSON or forwards SSE stream response.

## Request Contract (minimum)

The frontend must send a JSON payload accepted by host agent A2A entrypoint. Minimal compatibility shape:

```json
{
  "type": "message",
  "content": "user text"
}
```

Implementations may include additional A2A task/message metadata fields.

Legacy-compatible payload normalization:

```json
{
  "type": "message",
  "content": "user text",
  "contextId": "optional-context-id",
  "taskId": "optional-task-id",
  "message": {
    "role": "user",
    "parts": [{ "text": "user text" }],
    "contextId": "optional-context-id",
    "taskId": "optional-task-id"
  }
}
```

## Response Contract

Host agent response may be:
- Immediate JSON result with message content, and/or
- Task-oriented result including `taskId`, and/or
- SSE event stream for incremental updates.

Expected response fields (when available):
- `taskId`: string
- `message` or `content`: string
- `audioUrl`: optional string
- `status`: optional string
- `events`: optional array

## Failure Contract

If host agent request fails:
- Preserve HTTP status when possible.
- Return JSON error payload:

```json
{
  "error": "Host Agent error: <status> - <details>",
  "code": "HOST_AGENT_ERROR"
}
```

If unexpected runtime failure occurs in proxy:

```json
{
  "error": "<message>",
  "code": "CHAT_PROXY_ERROR"
}
```

with HTTP `500`.

## Migration Compatibility Rules

- Existing A2A semantics from legacy `ui/a2a_app.py` must remain valid.
- Chat interactions require successful auth gate before request dispatch.
- Agent orchestration chain (`frontend -> host-agent -> worker agents`) remains unchanged in responsibility boundaries.
