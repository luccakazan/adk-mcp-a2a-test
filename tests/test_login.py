"""Unit tests for check_password() — pure function, no Streamlit dependency."""
import sys
import os

# Ensure the repo root is on the path so ui.a2a_app can be imported
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from ui.a2a_app import check_password


# --- User Story 1 tests (T004, T005, T006) ---

def test_check_password_correct():
    assert check_password("secret", "secret") is True


def test_check_password_wrong():
    assert check_password("wrong", "secret") is False


def test_check_password_empty_submitted():
    assert check_password("", "secret") is False


# --- User Story 3 test (T010) ---

def test_check_password_blank_expected():
    assert check_password("anything", "") is False
