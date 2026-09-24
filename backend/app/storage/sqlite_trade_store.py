from __future__ import annotations

from typing import List, Optional

from app.models import Trade, TradeCreate, Stats
from app.storage.setup_utils import resolve_setup_name
from app.storage.db.connection import get_db_connection, DB_FILE
from app.storage.db.init_db import init_db

SQLITE_DB_PATH = str(DB_FILE)


class SqliteTradeStore:
    '''
    SQLite-based implementation of TradeStore.
    '''
    def load(self) -> None:
        #DB schema is initialized by init_db
        #No need to load anything from file
        return

    def _ensure_schema(self) -> None:
        # Recreate tables if the DB file was deleted while the server is running.
        init_db()
    
    def list_trades(
        self,
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
    ) -> List[Trade]:
        self._ensure_schema()
        conn = get_db_connection()
        if start_date or end_date:
            # Filter in SQL so we only load the date range we need
            sql = '''
            SELECT id, symbol, direction, entry_price, exit_price, quantity, timestamp,
            result, notes, screenshot_url, setup, account_type FROM trades
            WHERE 1=1
            '''
            params: list = []
            if start_date:
                sql += ' AND date(timestamp) >= date(?)'
                params.append(start_date)
            if end_date:
                sql += ' AND date(timestamp) <= date(?)'
                params.append(end_date)
            rows = conn.execute(sql, params).fetchall()
        else:
            rows = conn.execute(
                '''
                SELECT id, symbol, direction, entry_price, exit_price, quantity, timestamp,
                result, notes, screenshot_url, setup, account_type FROM trades
                '''
            ).fetchall()
        conn.close()

        trades: List[Trade] = []
        for r in rows:
            acct = r['account_type'] if r['account_type'] else "live"
            qty = r['quantity'] if 'quantity' in r.keys() else 1.0
            try:
                qty = float(qty) if qty is not None else 1.0
            except (TypeError, ValueError):
                qty = 1.0
            if qty <= 0:
                qty = 1.0
            trades.append(
                Trade(
                    id=str(r['id']),
                    symbol=r['symbol'],
                    direction=r['direction'],
                    entry_price=r['entry_price'],
                    exit_price=r['exit_price'],
                    quantity=qty,
                    timestamp=r['timestamp'],
                    result=r['result'],
                    notes=r['notes'],
                    screenshot_url=r['screenshot_url'],
                    setup=r['setup'],
                    account_type=acct,
                )
            )
        return trades
    
    def get_trade_by_id(self, trade_id: str) -> Optional[Trade]: #Returns the trade by id
        self._ensure_schema()
        try:
            trade_id_int = int(trade_id)
        except Exception:
            return None
        conn = get_db_connection()
        row = conn.execute(
            '''
            SELECT id, symbol, direction, entry_price, exit_price, quantity, timestamp,
            result, notes, screenshot_url, setup, account_type FROM trades
            WHERE id = ?
            ''',
            (trade_id_int,),
        ).fetchone()
        conn.close()
        if row is None:
            return None
        acct = row['account_type'] if 'account_type' in row.keys() else "live"
        qty = row['quantity'] if 'quantity' in row.keys() else 1.0
        try:
            qty = float(qty) if qty is not None else 1.0
        except (TypeError, ValueError):
            qty = 1.0
        if qty <= 0:
            qty = 1.0
        return Trade(
            id=str(row['id']),
            symbol=row['symbol'],
            direction=row['direction'],
            entry_price=row['entry_price'],
            exit_price=row['exit_price'],
            quantity=qty,
            timestamp=row['timestamp'],
            result=row['result'],
            notes=row['notes'],
            screenshot_url=row['screenshot_url'],
            setup=row['setup'],
            account_type=acct,
        )

    def create_trade(self, payload: TradeCreate) -> Trade:
        self._ensure_schema()
        conn = get_db_connection()
        canonical_setup = resolve_setup_name(payload.setup, self.list_trades())
        timestamp_str = payload.timestamp.isoformat() if hasattr(payload.timestamp, 'isoformat') else str(payload.timestamp)
        account_type = (payload.account_type or "live").lower()
        if account_type not in ("demo", "live"):
            account_type = "live"
        qty = float(getattr(payload, "quantity", 1.0) or 1.0)
        if qty <= 0:
            qty = 1.0
        cursor = conn.execute(
            '''
            INSERT INTO trades (
            symbol, direction, entry_price, exit_price, quantity, timestamp,
            result, notes, screenshot_url, setup, account_type)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ''',
            (
                payload.symbol,
                payload.direction,
                float(payload.entry_price),
                float(payload.exit_price),
                qty,
                timestamp_str,
                payload.result,
                payload.notes,
                payload.screenshot_url,
                canonical_setup,
                account_type,
            ),
        )
        conn.commit()
        new_id = cursor.lastrowid
        conn.close()

        return Trade(
            id=str(new_id),
            symbol=payload.symbol,
            direction=payload.direction,
            entry_price=float(payload.entry_price),
            exit_price=float(payload.exit_price),
            quantity=qty,
            timestamp=payload.timestamp,
            result=payload.result,
            notes=payload.notes,
            screenshot_url=payload.screenshot_url,
            setup=canonical_setup,
            account_type=account_type,
        )
    
    def calculate_stats(self, trades: Optional[List[Trade]] = None) -> Stats:
        #Id caller passes a list, compute in Python(used for "view stats" compatibility)
        items = trades if trades is not None else self.list_trades()
        total = len(items)
        wins = sum(1 for item in items if item.result == "win")
        losses = sum(1 for item in items if item.result == "loss")
        break_even = sum(1 for item in items if item.result == "break-even")
        
        def rate(x: int) -> float: #Returns the rate of the trades
            return x / total if total > 0 else 0

        from app.lib.pnl import pnl_points
        total_pnl = sum(pnl_points(item) for item in items)
        average_profit = total_pnl / total if total > 0 else 0.0

        return Stats(
            total_trades=total,
            win_rate=round(rate(wins) * 100, 2),
            wins=wins,
            losses=losses,
            loss_rate=round(rate(losses) * 100, 2),
            average_profit=round(average_profit, 2),
            total_pnl=round(total_pnl, 2),
            break_even_rate=round(rate(break_even) * 100, 2),
        )
    def update_trade(self, trade_id: str, patch: dict) -> Optional[Trade]:
        self._ensure_schema()
        try:
            trade_id_int = int(trade_id)
        except Exception:
            return None

        allowed = {
            "symbol",
            "direction",
            "entry_price",
            "exit_price",
            "quantity",
            "timestamp",
            "result",
            "notes",
            "screenshot_url",
            "setup",
            "account_type",
        }
        updates = {k: v for k, v in patch.items() if k in allowed} #Updates checks if the key is in the allowed list
        if not updates:
            return self.get_trade_by_id(trade_id) #If not in updates, return the trade by id

        if "setup" in updates:
            other_trades = [t for t in self.list_trades() if t.id != trade_id]
            updates["setup"] = resolve_setup_name(updates["setup"], other_trades)
        if "account_type" in updates and updates["account_type"] not in ("demo", "live"):
            updates["account_type"] = "live"

        cols = []
        params = []
        for k, v in updates.items():
            cols.append(f"{k} = ?")
            params.append(v)

        params.append(trade_id_int) #Append the trade_id to the parameters list

        #Execute the SQL update statement
        conn = get_db_connection()
        cursor = conn.execute(
            f"UPDATE trades SET {', '.join(cols)} WHERE id = ?",
            tuple(params) #Tuple is used to ensure the parameters are passed as a tuple
        )
        conn.commit()
        conn.close()
        
        if cursor.rowcount == 0:
            return None
        return self.get_trade_by_id(trade_id)

    def delete_trade(self, trade_id: str) -> bool:
        self._ensure_schema()
        try:
            trade_id_int = int(trade_id)
        except Exception:
            return False
        conn = get_db_connection()
        cursor = conn.execute(
            "DELETE FROM trades WHERE id = ?",
            (trade_id_int,)
        )
        conn.commit()
        conn.close()
        return cursor.rowcount > 0 #Checks if the rowcount is greater than 0