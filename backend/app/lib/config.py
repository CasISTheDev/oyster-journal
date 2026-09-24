"""Shared app config (e.g. Pro mode)."""
from __future__ import annotations

import os


def is_pro() -> bool:
    """True if Pro mode is on: lifts the daily AI limits.

    This is a local toggle for your own machine, not a license check.
    OYSTER_LICENSE_KEY is kept only for older .env files.
    """
    return (
        os.getenv("OYSTER_PRO_MODE", "").lower() in ("1", "true", "yes")
        or bool(os.getenv("OYSTER_LICENSE_KEY"))
    )
