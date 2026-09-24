CREATE TABLE IF NOT EXISTS trades (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    symbol TEXT NOT NULL,
    direction TEXT CHECK(direction IN ('long', 'short')),
    entry_price REAL NOT NULL CHECK(entry_price > 0),
    exit_price REAL NOT NULL CHECK(exit_price > 0),
    quantity REAL NOT NULL DEFAULT 1 CHECK(quantity > 0),
    timestamp TEXT NOT NULL,
    result TEXT NOT NULL CHECK(result IN ('win', 'loss', 'break-even')),
    notes TEXT,
    screenshot_url TEXT,
    setup TEXT,
    account_type TEXT DEFAULT 'live'
);