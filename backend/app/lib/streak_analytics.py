from __future__ import annotations

from typing import Any, Dict, List


def build_streak_rows(trades_ordered: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """
    Returns rows like:
    { prior: "win"|"loss"|"breakeven", total: int, wins: int, winRate: float }
    """
    buckets = {
        "win": {"prior": "win", "total": 0, "wins": 0},
        "loss": {"prior": "loss", "total": 0, "wins": 0},
        "breakeven": {"prior": "breakeven", "total": 0, "wins": 0},
    }

    prev = None
    for t in trades_ordered:
        if prev is None:
            prev = t
            continue
        prior_res = prev.get("result")
        if prior_res in buckets:
            buckets[prior_res]["total"] += 1
            if t.get("result") == "win":
                buckets[prior_res]["wins"] += 1
        prev = t

    rows = []
    for k in ["win", "loss", "breakeven"]:
        total = buckets[k]["total"]
        wins = buckets[k]["wins"]
        rows.append(
            {
                "prior": buckets[k]["prior"],
                "total": total,
                "wins": wins,
                "winRate": (wins / total) if total else 0.0,
            }
        )
    return rows
