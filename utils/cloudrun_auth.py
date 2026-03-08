"""Utilities for Cloud Run service-to-service authentication."""

from __future__ import annotations

import os
from typing import Dict


def is_cloud_run() -> bool:
    """Return True when running inside Cloud Run."""
    return bool(os.getenv("K_SERVICE"))


def get_authorization_headers(target_audience: str) -> Dict[str, str]:
    """Return Authorization headers for a Cloud Run target when available.

    For local development, this returns an empty dict so existing localhost
    workflows continue to work without credentials.
    """
    if not target_audience or not is_cloud_run():
        return {}

    try:
        from google.auth.transport.requests import Request
        from google.oauth2.id_token import fetch_id_token

        token = fetch_id_token(Request(), target_audience)
        if token:
            return {"Authorization": f"Bearer {token}"}
    except Exception:
        # Fallback to unauthenticated headers. The caller handles remote failures.
        return {}

    return {}
