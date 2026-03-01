#!/usr/bin/env python3
"""Quick checker to validate key imports used by the project.

Run with:
  source .venv/bin/activate
  python scripts/check_imports.py
"""
import sys

modules = [
    "google.adk",
    "google.adk.agents",
    "google.adk.tools.mcp_tool",
    "mcp",
]

all_ok = True
for m in modules:
    try:
        __import__(m)
        print(f"OK: {m}")
    except Exception as e:
        print(f"FAIL: {m} -> {e}", file=sys.stderr)
        all_ok = False

if not all_ok:
    sys.exit(1)

print("All imports OK")
