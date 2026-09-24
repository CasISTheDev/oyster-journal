"""P&L = (exit − entry) × quantity for long; (entry − exit) × quantity for short.

Units: same as entry/exit price (e.g. $ per share). Total P/L = sum of per-trade P&L.
"""


def pnl_points(trade) -> float:
    """Return per-trade P&L: (exit − entry) × quantity (long) or (entry − exit) × quantity (short)."""
    try:
        entry = float(trade.entry_price)
        exit_ = float(trade.exit_price)
        qty = float(getattr(trade, "quantity", None) or 1.0)
        if qty <= 0:
            qty = 1.0
    except (TypeError, ValueError):
        return 0.0
    price_diff = exit_ - entry
    points = price_diff if (getattr(trade, "direction", None) or "long") == "long" else -price_diff
    return points * qty
