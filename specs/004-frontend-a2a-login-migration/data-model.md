# Data Model: Frontend A2A Migration with Password Gate

**Feature**: 004-frontend-a2a-login-migration  
**Date**: 2026-03-08

## Overview

This feature adds no persistent database schema. The model is runtime/session-oriented across frontend auth state and A2A chat interactions.

## Entities

### 1. Authentication Attempt

**Purpose**: Represents one login request submitted by a user.

**Fields**:
- `submittedPassword`: string (input only, never persisted)
- `outcome`: enum (`success`, `invalid_password`, `missing_password`, `error`)
- `timestamp`: datetime
- `sourceIp`: optional string (if available from platform headers)

**Validation Rules**:
- Password must be present and non-empty.
- Comparison must be made against server-side env-configured password.

**State Transitions**:
- `received` -> `validated` -> (`success` | `invalid_password` | `error`)

### 2. Authenticated Session

**Purpose**: Represents the user's authorized access state in the frontend.

**Fields**:
- `cookieName`: fixed string (`agent-auth`)
- `cookieValue`: fixed string (`authenticated`)
- `issuedAt`: datetime
- `expiresAt`: datetime (7-day max age)
- `isHttpOnly`: boolean
- `isSecure`: boolean (true in production)

**Validation Rules**:
- Protected routes require a valid cookie.
- Missing/invalid cookie redirects user to `/login`.

**State Transitions**:
- `unauthenticated` -> `authenticated` (successful login)
- `authenticated` -> `unauthenticated` (logout, expiry, or cookie invalidation)

### 3. Agent Endpoint

**Purpose**: Represents a reachable A2A-capable service target.

**Fields**:
- `agentId`: string (`host-agent`, `notion-agent`, `elevenlabs-agent`)
- `baseUrl`: URL (env-driven)
- `transport`: fixed (`HTTP/JSON`, optional SSE stream)
- `availability`: enum (`unknown`, `healthy`, `unavailable`)

**Validation Rules**:
- URL must be non-empty and valid.
- Requests to unavailable endpoints must return actionable UI errors.

### 4. Conversation Context

**Purpose**: Represents a chat interaction lifecycle between an authenticated user and an agent via A2A.

**Fields**:
- `contextId`: optional string (continuity across messages)
- `taskId`: optional string (returned by A2A task creation)
- `userMessage`: string
- `agentResponse`: string or stream of events
- `status`: enum (`pending`, `in_progress`, `completed`, `failed`, `timeout`)

**Validation Rules**:
- User must be authenticated to create/update a conversation context.
- A2A response payload must include either immediate output or a pollable/streamable task reference.

**State Transitions**:
- `pending` -> `in_progress` -> (`completed` | `failed` | `timeout`)

## Relationships

- One `Authenticated Session` may have many `Conversation Context` records during its lifetime.
- Each `Conversation Context` targets one `Agent Endpoint` at a time.
- Each `Conversation Context` can include one or more `Authentication Attempt` events before entering active chat state.

## Non-Goals for This Feature

- No user profile entity.
- No multi-tenant authorization model.
- No persistent chat history storage requirement.
