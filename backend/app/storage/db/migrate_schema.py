"""
Idempotent schema migration for existing DBs.
Run after schema creation so new installs get columns from schema.sql,
and old installs get them from ALTER.
"""
from __future__ import annotations

from app.storage.db.connection import get_db_connection


def migrate_schema() -> None:
    conn = get_db_connection()
    try:
        cursor = conn.execute("PRAGMA table_info(trades)")
        columns = [row[1] for row in cursor.fetchall()]
        if "account_type" not in columns:
            conn.execute(
                "ALTER TABLE trades ADD COLUMN account_type TEXT DEFAULT 'live'"
            )
            conn.commit()
        if "quantity" not in columns:
            conn.execute(
                "ALTER TABLE trades ADD COLUMN quantity REAL NOT NULL DEFAULT 1"
            )
            conn.commit()
        # Index for fast date-range queries on list_trades
        conn.execute("CREATE INDEX IF NOT EXISTS idx_trades_timestamp ON trades(timestamp)")
        conn.commit()
    finally:
        conn.close()
