"""
Institutional-style risk metrics: Risk of Ruin (Balsara), Expectancy, Consistency (std dev).
Uses direction-aware PnL from trade entry/exit.
"""
from __future__ import annotations

import math
from typing import List

from app.models import Trade
from app.lib.pnl import pnl_points


def _trade_pnl(t: Trade) -> float:
    """Direction-aware PnL per trade: (exit − entry) × quantity (long) or (entry − exit) × quantity (short)."""
    return pnl_points(t)


def get_pnl_list(trades: List[Trade]) -> List[float]:
    """List of per-trade PnL (direction-aware) for the given trades."""
    return [_trade_pnl(t) for t in trades]


def average_win_amount(trades: List[Trade]) -> float | None:
    """Average PnL among winning trades. None if no wins."""
    wins = [t for t in trades if t.result == "win"]
    if not wins:
        return None
    return sum(_trade_pnl(t) for t in wins) / len(wins)


def average_loss_amount(trades: List[Trade]) -> float | None:
    """Average PnL among losing trades (negative). None if no losses."""
    losses = [t for t in trades if t.result == "loss"]
    if not losses:
        return None
    return sum(_trade_pnl(t) for t in losses) / len(losses)


def payoff_ratio(trades: List[Trade]) -> float | None:
    """R = avg_win / |avg_loss|. None if no losses or zero avg loss."""
    avg_win = average_win_amount(trades)
    avg_loss = average_loss_amount(trades)
    if avg_loss is None or avg_win is None:
        return None
    abs_loss = abs(avg_loss)
    if abs_loss < 1e-9:
        return None
    return abs(avg_win) / abs_loss


def risk_of_ruin(
    win_rate: float,
    loss_rate: float,
    payoff_ratio_val: float,
    risk_fraction: float,
) -> float:
    """
    Balsara-style risk of ruin: probability of depleting bankroll with fixed fraction risked per trade.
    win_rate, loss_rate: 0..1 (breakevens can be folded into loss for a conservative view, or excluded).
    payoff_ratio_val: R = avg_win / |avg_loss|.
    risk_fraction: fraction of bankroll risked per trade (e.g. 0.01 = 1%).
    Returns RoR in 0..1. Edge = W*R - L; if edge <= 0, returns 1.0.
    """
    if risk_fraction <= 0 or risk_fraction >= 1:
        return 1.0
    # Edge in "units of one loss": W*R - L
    edge = win_rate * payoff_ratio_val - loss_rate
    if edge <= 0:
        return 1.0
    # Number of "units" of bankroll (how many max losses we can take)
    n = 1.0 / risk_fraction
    # RoR = ((1 - edge) / (1 + edge))^n (simplified form)
    ratio = (1 - edge) / (1 + edge)
    if ratio <= 0:
        return 0.0
    return min(1.0, math.pow(ratio, n))


def expectancy_per_trade_currency(
    trades: List[Trade],
) -> tuple[float | None, float | None, float | None]:
    """
    Expectancy in currency: W*avg_win - L*avg_loss.
    Returns (expectancy, avg_win, avg_loss). Any None if insufficient data.
    """
    if not trades:
        return None, None, None
    wins = [t for t in trades if t.result == "win"]
    losses = [t for t in trades if t.result == "loss"]
    total = len(trades)
    w_rate = len(wins) / total
    l_rate = len(losses) / total
    avg_win = sum(_trade_pnl(t) for t in wins) / len(wins) if wins else 0.0
    avg_loss = sum(_trade_pnl(t) for t in losses) / len(losses) if losses else 0.0
    expectancy = w_rate * avg_win + l_rate * avg_loss  # l_rate * avg_loss is already negative
    return expectancy, (avg_win if wins else None), (avg_loss if losses else None)


def expectancy_per_trade_units(
    win_rate: float,
    loss_rate: float,
    payoff_ratio_val: float,
) -> float:
    """Expectancy in units of average loss: (W*R) - L."""
    return win_rate * payoff_ratio_val - loss_rate


def std_dev_pnl(trades: List[Trade]) -> float | None:
    """Standard deviation of per-trade PnL. None if fewer than 2 trades."""
    pnls = get_pnl_list(trades)
    if len(pnls) < 2:
        return None
    n = len(pnls)
    mean = sum(pnls) / n
    variance = sum((x - mean) ** 2 for x in pnls) / (n - 1)
    return math.sqrt(max(0, variance))


def consistency_score(trades: List[Trade]) -> float | None:
    """
    0..100 score: higher = more consistent (lower coefficient of variation).
    Uses mean and std dev of PnL; if mean is 0, returns 0.
    """
    pnls = get_pnl_list(trades)
    if len(pnls) < 2:
        return None
    n = len(pnls)
    mean = sum(pnls) / n
    variance = sum((x - mean) ** 2 for x in pnls) / (n - 1)
    std = math.sqrt(max(0, variance))
    if std < 1e-9:
        return 100.0  # no variance
    cv = std / abs(mean) if mean != 0 else float("inf")
    # Map CV to 0-100: high CV -> low score. 1/(1+cv) in 0..1, then * 100
    score = 100.0 / (1.0 + min(cv, 10.0))
    return round(score, 2)


def compute_risk_metrics(
    trades: List[Trade],
    risk_fraction: float = 0.01,
) -> dict:
    """
    Returns a dict with risk_of_ruin_pct, expectancy_per_trade, expectancy_over_1000,
    payoff_ratio, std_dev_pnl, mean_pnl, consistency_score, win_rate, loss_rate.
    """
    result = {
        "risk_of_ruin_pct": None,
        "expectancy_per_trade": None,
        "expectancy_over_1000": None,
        "payoff_ratio": None,
        "std_dev_pnl": None,
        "mean_pnl": None,
        "consistency_score": None,
        "win_rate": None,
        "loss_rate": None,
        "total_trades": len(trades),
    }
    if not trades:
        return result

    total = len(trades)
    wins = sum(1 for t in trades if t.result == "win")
    losses = sum(1 for t in trades if t.result == "loss")
    win_rate = wins / total
    loss_rate = losses / total

    result["win_rate"] = round(win_rate, 4)
    result["loss_rate"] = round(loss_rate, 4)

    pnls = get_pnl_list(trades)
    result["mean_pnl"] = round(sum(pnls) / len(pnls), 4)
    result["std_dev_pnl"] = round(std_dev_pnl(trades), 4) if std_dev_pnl(trades) is not None else None
    result["consistency_score"] = consistency_score(trades)

    r = payoff_ratio(trades)
    result["payoff_ratio"] = round(r, 4) if r is not None else None

    exp_currency, avg_win, avg_loss = expectancy_per_trade_currency(trades)
    result["expectancy_per_trade"] = round(exp_currency, 4) if exp_currency is not None else None
    if exp_currency is not None:
        result["expectancy_over_1000"] = round(exp_currency * 1000, 2)

    if r is not None and r > 0:
        ror = risk_of_ruin(win_rate, loss_rate, r, risk_fraction)
        result["risk_of_ruin_pct"] = round(ror * 100, 2)

    return result
