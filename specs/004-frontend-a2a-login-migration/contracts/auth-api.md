# Contract: Frontend Authentication API

**Feature**: 004-frontend-a2a-login-migration  
**Date**: 2026-03-08  
**Type**: HTTP API contract (`frontend/app/api/auth/*`)

## Overview

Defines the password-based authentication interface required before users can access protected chat routes in the new frontend app.

## Environment Contract

- `AUTH_PASSWORD` (required in production): expected login password.
- If unset, `POST /api/auth/login` returns `500` with environment-missing error.

## Endpoint: `POST /api/auth/login`

### Request

Content-Type: `application/json`

```json
{
  "password": "string"
}
```

### Success Response

Status: `200 OK`

```json
{
  "success": true
}
```

Response side effects:
- Sets cookie `agent-auth=authenticated`
- Cookie attributes:
  - `HttpOnly=true`
  - `SameSite=lax`
  - `Path=/`
  - `Max-Age=604800` (7 days)
  - `Secure=true` in production

### Error Responses

Status: `400 Bad Request`

```json
{
  "error": "Senha obrigatoria"
}
```

Status: `401 Unauthorized`

```json
{
  "error": "Senha incorreta"
}
```

Status: `500 Internal Server Error`

```json
{
  "error": "AUTH_PASSWORD nao configurada"
}
```

or (unexpected runtime error):

```json
{
  "error": "Erro interno do servidor"
}
```

## Endpoint: `POST /api/auth/logout`

### Request

No body required.

### Success Response

Status: `200 OK`

```json
{
  "success": true
}
```

Response side effects:
- Deletes cookie `agent-auth`.

## Route Protection Contract

Middleware behavior:
- Protected routes: `/chat/*`
- Auth route: `/login`

Rules:
- If user is unauthenticated and accesses `/chat/*`, redirect to `/login`.
- If user is authenticated and accesses `/login`, redirect to `/chat`.
