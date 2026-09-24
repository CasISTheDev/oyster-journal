from __future__ import annotations

from pathlib import Path
import sqlite3


def ensure_ai_usage_table(db_path: str) -> None:
    Path(db_path).parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(db_path)
    try:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS ai_usage (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              key TEXT NOT NULL,
              endpoint TEXT NOT NULL,
              window_start TEXT NOT NULL,
              count INTEGER NOT NULL DEFAULT 0,
              last_used TEXT NOT NULL
            );
            """
        )
        conn.execute(
            """
            CREATE UNIQUE INDEX IF NOT EXISTS idx_ai_usage_key_endpoint_window
            ON ai_usage(key, endpoint, window_start);
            """
        )
        conn.commit()
    finally:
        conn.close()


def ensure_ai_cache_table(db_path: str) -> None:
    Path(db_path).parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(db_path)
    try:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS ai_cache (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              key TEXT NOT NULL,
              endpoint TEXT NOT NULL,
              range_start TEXT NOT NULL,
              range_end TEXT NOT NULL,
              response_json TEXT NOT NULL,
              created_at TEXT NOT NULL
            );
            """
        )
        conn.execute(
            """
            CREATE UNIQUE INDEX IF NOT EXISTS idx_ai_cache_key_endpoint_range
            ON ai_cache(key, endpoint, range_start, range_end);
            """
        )
        conn.commit()
    finally:
        conn.close()
