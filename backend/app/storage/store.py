'''
File exists to provide a single point of entry for the trade store.
'''
from __future__ import annotations #This is used to make the code compatible with Python 3.7 and above
from typing import List, Optional, Protocol, runtime_checkable
from app.models import Trade, TradeCreate, Stats
from app.storage.json_trade_store import JsonTradeStore

@runtime_checkable #This is used to make the code compatible with Python 3.7 and above
class TradeStore(Protocol): #Protocol is a type that defines a set of methods that a class must implement
    def load(self) -> None: ... #... is used to indicate that the method is not implemented
    def list_trades(
        self,
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
    ) -> List[Trade]: ...
    def get_trade_by_id(self, trade_id: str) -> Optional[Trade]: ...
    def create_trade(self, trade: TradeCreate) -> Trade: ...
    def calculate_stats(self, trades: Optional[List[Trade]] = None) -> Stats: ...

    def update_trade(self, trade_id: str, patch: dict) -> Optional[Trade]: ...
    def delete_trade(self, trade_id: str) -> bool: ...

_store: Optional[TradeStore] = None #This is used to store the trade store instance

def get_store() -> TradeStore:
    '''
    Single store instance for the app.
    For Block 2, we default to JSON implementation
    In Block 3, we will swap to SQLite without touching routes
    '''
    global _store #This is used to store the trade store instance
    if _store is None:
        try:
            from app.storage.db.migrate_from_json import migrate_json_to_sqlite
            from app.storage.sqlite_trade_store import SqliteTradeStore

            _store = SqliteTradeStore()
            _store.load()
            migrate_json_to_sqlite()
        except Exception:
            from app.storage.json_trade_store import JsonTradeStore
            _store = JsonTradeStore()
            _store.load()
        _store.load() #Load the trades from the file
    return _store
