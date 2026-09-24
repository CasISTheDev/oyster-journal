from __future__ import annotations

from typing import Iterable, Optional

from app.models import Trade


def normalize_setup_key(value: str) -> str:
    return " ".join(value.strip().split()).lower()


def format_setup_name(value: str) -> str:
    return " ".join(word[:1].upper() + word[1:].lower() for word in value.strip().split())


def resolve_setup_name(value: Optional[str], existing_trades: Iterable[Trade]) -> Optional[str]:
    if value is None:
        return None
    trimmed = value.strip()
    if not trimmed:
        return None
    key = normalize_setup_key(trimmed)
    for trade in existing_trades:
        if trade.setup and normalize_setup_key(trade.setup) == key:
            return trade.setup
    return format_setup_name(trimmed)

