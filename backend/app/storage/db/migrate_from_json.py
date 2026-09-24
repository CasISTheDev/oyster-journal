from __future__ import annotations #For type hints


from typing import List, Optional

from app.models import Trade, TradeCreate, Stats
from app.storage.db.connection import get_db_connection
from app.storage.json_trade_store import JsonTradeStore

def db_has_trades() -> bool:
    conn = get_db_connection()
    row = conn.execute(
        '''
        SELECT COUNT(*) as total FROM trades
        '''
    ).fetchone() #Fetch the row from the database
    conn.close()
    return int(row['total'] or 0) > 0

def migrate_json_to_sqlite() -> None:
    '''
    If SQLite is empty but JSON has data, migrate once,
    Preserves IDs by inserting explicit id values
    '''
    if db_has_trades():
        return
    json_store = JsonTradeStore()
    json_store.load()
    trades: List[Trade] = json_store.list_trades()
    if not trades:
        return
    conn = get_db_connection()
    #Preserve IDs by inserting explicit id values, otherwise SQLite will generate its own
    
    for trade in trades:
        try:
            explicit_id = int(trade.id)
        except Exception:
            explicit_id = None

        if explicit_id is None:
            conn.execute(
                '''
                INSERT INTO trades 
                (symbol, direction, 
                entry_price, exit_price, 
                timestamp, result, notes, 
                screenshot_url, setup) 
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                ''',
                (
                    trade.symbol, 
                    trade.direction, 
                    trade.entry_price, 
                    trade.exit_price, 
                    trade.timestamp, 
                    trade.result, 
                    trade.notes, 
                    trade.screenshot_url, 
                    trade.setup))
        else:
            conn.execute(
                '''
                INSERT INTO trades 
                (id, symbol, 
                direction, 
                entry_price, 
                exit_price,
                 timestamp, 
                 result, 
                 notes, 
                 screenshot_url, 
                 setup) 
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ''',
                (explicit_id, 
                trade.symbol, 
                trade.direction, 
                trade.entry_price, 
                trade.exit_price, 
                trade.timestamp, 
                trade.result, 
                trade.notes, 
                trade.screenshot_url, 
                trade.setup))
    conn.commit()
    conn.close()

