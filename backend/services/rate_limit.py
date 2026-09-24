from __future__ import annotations

import os
import sqlite3
from datetime import datetime, timedelta, timezone
from typing import Optional, Tuple

from app.storage.sqlite_migrations import ensure_ai_usage_table

# Endpoint keys
EP_TRADE_REVIEW = "trade_ai_review"
EP_WEEKLY_SUMMARY = "weekly_summary"

DEFAULT_DAILY_TRADE_REVIEW_LIMIT = int(os.getenv("AI_DAILY_TRADE_REVIEW_LIMIT", "3"))
DEFAULT_WEEKLY_SUMMARY_COOLDOWN_DAYS = int(os.getenv("AI_WEEKLY_SUMMARY_COOLDOWN_DAYS", "7"))


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _day_window_start(dt: datetime) -> str:
    return dt.replace(hour=0, minute=0, second=0, microsecond=0).isoformat()


def _cooldown_window_start(dt: datetime, days: int) -> str:
    # bucket by the day; enforce "once every N days" by looking back
    return _day_window_start(dt)


def _connect(db_path: str) -> sqlite3.Connection:
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    return conn


def check_and_increment(
    *,
    db_path: str,
    key: str,
    endpoint: str,
    now: Optional[datetime] = None,
    increment: bool = True,
) -> Tuple[bool, Optional[str]]:
    """
    Returns (allowed, retry_after_iso)
    """
    ensure_ai_usage_table(db_path)
    now = now or _utc_now()

    if endpoint == EP_TRADE_REVIEW:
        limit = DEFAULT_DAILY_TRADE_REVIEW_LIMIT
        window_start = _day_window_start(now)
        window_end = (now.replace(hour=0, minute=0, second=0, microsecond=0) + timedelta(days=1))
    elif endpoint == EP_WEEKLY_SUMMARY:
        # Enforce cooldown: 1 call per N days
        days = DEFAULT_WEEKLY_SUMMARY_COOLDOWN_DAYS
        limit = 1
        window_start = _cooldown_window_start(now, days)
        window_end = now + timedelta(days=days)
    else:
        # Unknown endpoint: default deny for safety
        return (False, now.isoformat())

    conn = _connect(db_path)
    try:
        # Take the write lock up front so two requests can't both read the same count.
        conn.execute("BEGIN IMMEDIATE")
        cur = conn.execute(
            """
            SELECT id, count, window_start, last_used
            FROM ai_usage
            WHERE key = ? AND endpoint = ? AND window_start = ?
            """,
            (key, endpoint, window_start),
        )
        row = cur.fetchone()

        if row is None:
            if not increment:
                return (True, None)
            conn.execute(
                """
                INSERT INTO ai_usage (key, endpoint, window_start, count, last_used)
                VALUES (?, ?, ?, 1, ?)
                """,
                (key, endpoint, window_start, now.isoformat()),
            )
            conn.commit()
            return (True, None)

        count = int(row["count"])
        if count >= limit:
            # for trade review, retry at next midnight; for weekly, at last_used + cooldown
            if endpoint == EP_TRADE_REVIEW:
                retry_after = window_end.isoformat()
            else:
                # weekly: last_used + cooldown days
                last_used = datetime.fromisoformat(row["last_used"])
                retry_after = (last_used + timedelta(days=DEFAULT_WEEKLY_SUMMARY_COOLDOWN_DAYS)).isoformat()
            return (False, retry_after)

        if not increment:
            return (True, None)

        conn.execute(
            """
            UPDATE ai_usage
            SET count = count + 1, last_used = ?
            WHERE id = ?
            """,
            (now.isoformat(), row["id"]),
        )
        conn.commit()
        return (True, None)
    finally:
        conn.close()


def get_usage(
    *,
    db_path: str,
    key: str,
    endpoint: str,
    now: Optional[datetime] = None,
) -> dict:
    ensure_ai_usage_table(db_path)
    now = now or _utc_now()

    if endpoint == EP_TRADE_REVIEW:
        limit = DEFAULT_DAILY_TRADE_REVIEW_LIMIT
        window_start = _day_window_start(now)
        window_end = (now.replace(hour=0, minute=0, second=0, microsecond=0) + timedelta(days=1))
    elif endpoint == EP_WEEKLY_SUMMARY:
        limit = 1
        window_start = _cooldown_window_start(now, DEFAULT_WEEKLY_SUMMARY_COOLDOWN_DAYS)
        window_end = now + timedelta(days=DEFAULT_WEEKLY_SUMMARY_COOLDOWN_DAYS)
    else:
        return {"limit": 0, "remaining": 0, "reset_at": now.isoformat()}

    conn = _connect(db_path)
    try:
        row = conn.execute(
            """
            SELECT count FROM ai_usage
            WHERE key = ? AND endpoint = ? AND window_start = ?
            """,
            (key, endpoint, window_start),
        ).fetchone()
        count = int(row["count"]) if row else 0
        remaining = max(limit - count, 0)
        return {"limit": limit, "remaining": remaining, "reset_at": window_end.isoformat()}
    finally:
        conn.close()


def get_weekly_usage(
    *,
    db_path: str,
    key: str,
    now: Optional[datetime] = None,
) -> dict:
    return get_usage(db_path=db_path, key=key, endpoint=EP_WEEKLY_SUMMARY, now=now)
