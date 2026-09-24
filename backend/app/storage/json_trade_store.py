'''
JSON-based implementation of TradeStore.
'''
from __future__ import annotations

import json 
from pathlib import Path
from re import I
from typing import List, Optional

from app.models import Trade, TradeCreate, Stats
from app.storage.setup_utils import resolve_setup_name

class JsonTradeStore:
    """JSON-based implementation of TradeStore."""
    
    def __init__(self, file_path: Optional[Path] = None):
        '''
        Initialize the JSON trade store.
        
        Args:
            file_path: The path to the JSON file. If not provided, defaults to "trades.json" in the same directory.
        '''
        self.file_path = file_path or Path(__file__).parent / "trades.json"
        self._trades: List[Trade] = []
        self._next_id: int = 1
    
    def load(self) -> None:
        """Load trades from JSON file."""
        if not self.file_path.exists():
            self._trades = []
            self._next_id = 1
            return
        raw = json.loads(self.file_path.read_text() or "[]") #Loads the trades from the file
        self._trades = [Trade.model_validate(trade) for trade in raw]#Converts the trades from the file to Trade objects

        #Maintain incrementing IDs across restarts
        max_id = 0
        for trade in self._trades:
            try:
                max(max_id, int(trade.id))
            except Exception:
                pass
        self._next_id = max_id + 1

    def _persist(self) -> None:
        '''
        Persist the trades to the JSON file.
        '''
        data = [trade.model_dump() for trade in self._trades]
        self.file_path.write_text(json.dumps(data, indent=2))#Writes the trades to the file
    
    def list_trades(
        self,
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
    ) -> List[Trade]:
        out = list(self._trades)
        if start_date or end_date:
            def trade_date(t: Trade) -> str:
                ts = t.timestamp
                if hasattr(ts, "date"):
                    return ts.date().isoformat()
                return str(ts)[:10]

            def in_range(t: Trade) -> bool:
                d = trade_date(t)
                if start_date and d < start_date:
                    return False
                if end_date and d > end_date:
                    return False
                return True
            out = [t for t in out if in_range(t)]
        return out
    
    def get_trade_by_id(self, trade_id: str) -> Optional[Trade]:
        for t in self._trades:
            if t.id == trade_id:
                return t
        return None
    
    
    def create_trade(self, payload: TradeCreate) -> Trade:
        canonical_setup = resolve_setup_name(payload.setup, self._trades)
        account_type = (payload.account_type or "live").lower()
        if account_type not in ("demo", "live"):
            account_type = "live"
        qty = float(getattr(payload, "quantity", 1.0) or 1.0)
        if qty <= 0:
            qty = 1.0
        trade = Trade(
            id=str(self._next_id),
            symbol=payload.symbol,
            direction=payload.direction,
            entry_price=payload.entry_price,
            exit_price=payload.exit_price,
            quantity=qty,
            timestamp=payload.timestamp,
            result=payload.result,
            notes=payload.notes,
            screenshot_url=payload.screenshot_url,
            setup=canonical_setup,
            account_type=account_type,
        )
        self._trades.append(trade)
        self._next_id += 1
        self._persist()
        return trade
    
    def calculate_stats(self, trades: Optional[List[Trade]] = None) -> Stats:
        '''
        Calculate statistics for the trades.
        '''
        items = trades if trades is not None else self._trades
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
            average_profit=round(average_profit, 2),
            total_pnl=round(total_pnl, 2),
            loss_rate=round(rate(losses) * 100, 2),
            break_even_rate=round(rate(break_even) * 100, 2),
        )

    def update_trade(self, trade_id: str, patch: dict) -> Optional[Trade]:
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
        updates = {k: v for k, v in patch.items() if k in allowed}
        if not updates:
            return self.get_trade_by_id(trade_id)
        if "account_type" in updates and updates["account_type"] not in ("demo", "live"):
            updates["account_type"] = "live"

        for idx, trade in enumerate(self._trades):
            if trade.id != trade_id:
                continue

            if "setup" in updates:
                other_trades = [t for t in self._trades if t.id != trade_id]
                updates["setup"] = resolve_setup_name(updates["setup"], other_trades)

            data = trade.model_dump()
            data.update(updates)
            updated = Trade.model_validate(data)
            self._trades[idx] = updated
            self._persist()
            return updated
        return None

    def delete_trade(self, trade_id: str) -> bool:
        for idx, trade in enumerate(self._trades):
            if trade.id == trade_id:
                del self._trades[idx]
                self._persist()
                return True
        return False