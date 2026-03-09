# mcp-a2a-adk-test-agent Development Guidelines

Auto-generated from all feature plans. Last updated: 2026-03-06

## Active Technologies
- Python 3.13+ + Streamlit 1.45.1 (already installed), `hmac` (Python stdlib) (001-streamlit-login)
- N/A — authentication state lives in `st.session_state` (in-memory, per browser session) (001-streamlit-login)
- Python 3.13+ (runtime), Python 3.11-slim (Docker base) + google-adk 1.5.0, a2a-sdk 0.2.5, fastapi 0.115.12, uvicorn 0.34.3, streamlit 1.45.1, httpx 0.28.1, python-dotenv 1.1.0, litellm 1.72.0, google-auth (new — for ID token generation) (003-gcp-cloudrun-deploy)
- N/A (all state is in-memory; Notion is accessed via MCP) (003-gcp-cloudrun-deploy)
- Python 3.13+ (agents), TypeScript 5 + Next.js 16 (frontend) + google-adk 1.5.0, a2a-sdk 0.2.5, FastAPI/uvicorn stack for agents, Next.js 16, React 19, Radix UI components (004-frontend-a2a-login-migration)
- N/A for persistent app data (session/auth state cookie-based; agent tasks in memory) (004-frontend-a2a-login-migration)

- (001-streamlit-login)

## Project Structure

```text
src/
tests/
```

## Commands

# Add commands for 

## Code Style

: Follow standard conventions

## Recent Changes
- 004-frontend-a2a-login-migration: Added Python 3.13+ (agents), TypeScript 5 + Next.js 16 (frontend) + google-adk 1.5.0, a2a-sdk 0.2.5, FastAPI/uvicorn stack for agents, Next.js 16, React 19, Radix UI components
- 003-gcp-cloudrun-deploy: Added Python 3.13+ (runtime), Python 3.11-slim (Docker base) + google-adk 1.5.0, a2a-sdk 0.2.5, fastapi 0.115.12, uvicorn 0.34.3, streamlit 1.45.1, httpx 0.28.1, python-dotenv 1.1.0, litellm 1.72.0, google-auth (new — for ID token generation)
- 001-streamlit-login: Added Python 3.13+ + Streamlit 1.45.1 (already installed), `hmac` (Python stdlib)


<!-- MANUAL ADDITIONS START -->
<!-- MANUAL ADDITIONS END -->
