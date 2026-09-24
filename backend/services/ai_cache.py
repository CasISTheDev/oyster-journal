from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
import sqlite3
from typing import Any, Optional

from app.storage.sqlite_migrations import ensure_ai_cache_table


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def get_cached_weekly_summary(
    *, db_path: str, key: str, endpoint: str, start: str, end: str, ttl_minutes: int
) -> Optional[dict]:
    ensure_ai_cache_table(db_path)
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    try:
        row = conn.execute(
            """
            SELECT response_json, created_at
            FROM ai_cache
            WHERE key = ? AND endpoint = ? AND range_start = ? AND range_end = ?
            """,
            (key, endpoint, start, end),
        ).fetchone()
        if not row:
            return None
        created_at = datetime.fromisoformat(row["created_at"])
        if _utc_now() - created_at > timedelta(minutes=ttl_minutes):
            return None
        return json.loads(row["response_json"])
    finally:
        conn.close()


def set_cached_weekly_summary(
    *, db_path: str, key: str, endpoint: str, start: str, end: str, payload: dict
) -> None:
    ensure_ai_cache_table(db_path)
    conn = sqlite3.connect(db_path)
    try:
        conn.execute(
            """
            INSERT OR REPLACE INTO ai_cache
            (key, endpoint, range_start, range_end, response_json, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (key, endpoint, start, end, json.dumps(payload), _utc_now().isoformat()),
        )
        conn.commit()
    finally:
        conn.close()


def get_cached_trade_review(
    *, db_path: str, key: str, endpoint: str, trade_id: str, ttl_minutes: int
) -> Optional[dict]:
    ensure_ai_cache_table(db_path)
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    try:
        row = conn.execute(
            """
            SELECT response_json, created_at
            FROM ai_cache
            WHERE key = ? AND endpoint = ? AND range_start = ? AND range_end = ?
            """,
            (key, endpoint, trade_id, trade_id),
        ).fetchone()
        if not row:
            return None
        created_at = datetime.fromisoformat(row["created_at"])
        if _utc_now() - created_at > timedelta(minutes=ttl_minutes):
            return None
        return json.loads(row["response_json"])
    finally:
        conn.close()


def set_cached_trade_review(
    *, db_path: str, key: str, endpoint: str, trade_id: str, payload: dict
) -> None:
    ensure_ai_cache_table(db_path)
    conn = sqlite3.connect(db_path)
    try:
        conn.execute(
            """
            INSERT OR REPLACE INTO ai_cache
            (key, endpoint, range_start, range_end, response_json, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (key, endpoint, trade_id, trade_id, json.dumps(payload), _utc_now().isoformat()),
        )
        conn.commit()
    finally:
        conn.close()
