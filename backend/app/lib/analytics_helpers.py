from __future__ import annotations

from datetime import datetime, timezone
import re
from typing import List, Tuple

from app.models import Trade, Stats
from app.storage.sqlite_trade_store import SqliteTradeStore
from app.lib.streak_analytics import build_streak_rows


def _parse_iso_date(value) -> datetime:
    if isinstance(value, datetime):
        return value if value.tzinfo is not None else value.replace(tzinfo=timezone.utc)
    normalized = str(value).replace("Z", "+00:00")
    dt = datetime.fromisoformat(normalized)
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def _in_range(ts, start: str, end: str) -> bool:
    try:
        dt = _parse_iso_date(ts)
    except Exception:
        # Fallback to date-only parsing if timestamp is irregular
        try:
            date_part = str(ts)[:10]
            dt = _parse_iso_date(f"{date_part}T00:00:00+00:00")
        except Exception:
            return False
    start_dt = _parse_iso_date(f"{start}T00:00:00+00:00")
    end_dt = _parse_iso_date(f"{end}T23:59:59+00:00")
    return start_dt <= dt <= end_dt


def compact_trades_for_ai(trades: List[Trade]) -> List[dict]:
    def scrub_notes(text: str) -> str:
        if not text:
            return ""
        text = re.sub(r"[\w.+-]+@[\w-]+\.[\w.-]+", "[redacted_email]", text)
        text = re.sub(r"\b\d{3}[-.\s]?\d{3}[-.\s]?\d{4}\b", "[redacted_phone]", text)
        return text

    return [
        {
            "id": t.id,
            "symbol": t.symbol,
            "direction": t.direction,
            "entry_price": t.entry_price,
            "exit_price": t.exit_price,
            "result": t.result,
            "setup": t.setup,
            "notes": scrub_notes(t.notes or "")[:600],
            "timestamp": t.timestamp.isoformat()
            if isinstance(t.timestamp, datetime)
            else str(t.timestamp),
        }
        for t in trades
    ]


def compute_weekly_stats_and_streaks(start_date: str, end_date: str) -> Tuple[List[Trade], Stats, List[dict]]:
    store = SqliteTradeStore()
    filtered = store.list_trades(start_date=start_date, end_date=end_date)
    stats = store.calculate_stats(filtered)
    ordered = sorted(filtered, key=lambda t: t.timestamp)
    streak_rows = build_streak_rows(
        [{"timestamp": t.timestamp, "result": t.result} for t in ordered]
    )
    return filtered, stats, streak_rows
