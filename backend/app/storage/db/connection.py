import sqlite3
from pathlib import Path # For the database file path

DB_FILE = Path(__file__).parent / "trades.db"

def get_db_connection():
    conn = sqlite3.connect(DB_FILE)
    conn.row_factory = sqlite3.Row
    return conn
