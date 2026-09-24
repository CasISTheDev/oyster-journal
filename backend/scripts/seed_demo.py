"""Fill a fresh local database with made-up demo trades so the dashboard has something to show.

Run from backend/:  python -m scripts.seed_demo
"""
import random
from datetime import datetime, timedelta, timezone

from app.models import TradeCreate
from app.routes.trades import compute_result
from app.storage.db.init_db import init_db
from app.storage.store import get_store

SYMBOLS = ["AAPL", "NVDA", "TSLA", "SPY", "QQQ", "AMD", "MSFT"]
SETUPS = ["Opening Range", "Breakout", "Reversal", "VWAP Reclaim"]
NOTES = [
    "Waited for the first 5-minute candle to close and entered on the retest. Followed the plan.",
    "Chased the move after missing the first entry. Should have let it go.",
    "Clean setup, sized down because of news risk. Took partials at the first target.",
    "Entered early before confirmation. Stop was too tight for the volatility.",
    "Held through a pullback instead of cutting it. Worked out but broke my rules.",
]


def main(count: int = 40, seed: int = 7) -> None:
    random.seed(seed)
    init_db()
    store = get_store()
    store.load()
    start = datetime.now(timezone.utc) - timedelta(days=30)
    for i in range(count):
        entry = round(random.uniform(50, 500), 2)
        direction = random.choice(["long", "short"])
        move = random.gauss(0.004, 0.012)
        exit_ = round(entry * (1 + move if direction == "long" else 1 - move), 2)
        trade = TradeCreate(
            symbol=random.choice(SYMBOLS),
            direction=direction,
            entry_price=entry,
            exit_price=exit_,
            quantity=random.choice([10, 25, 50]),
            timestamp=start + timedelta(hours=i * 17 + random.randint(0, 5)),
            setup=random.choice(SETUPS),
            notes=random.choice(NOTES),
            account_type="demo",
        )
        store.create_trade(trade.model_copy(update={"result": compute_result(direction, entry, exit_)}))
    print(f"Added {count} demo trades.")


if __name__ == "__main__":
    main()
