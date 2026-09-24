import logging
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, HTTPException, Request, Query

import os

from app.lib.config import is_pro
from app.storage.sqlite_trade_store import SQLITE_DB_PATH, SqliteTradeStore
from app.lib.analytics_helpers import compact_trades_for_ai, compute_weekly_stats_and_streaks
from services.rate_limit import check_and_increment, EP_WEEKLY_SUMMARY, get_weekly_usage
from services.ai_cache import get_cached_weekly_summary, set_cached_weekly_summary
from services.ai_weekly_summary import generate_weekly_summary
from services.risk_math import compute_risk_metrics

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/analytics", tags=["analytics"])


def _default_range() -> tuple[str, str]:
    now = datetime.now(timezone.utc)
    end = now
    start = now - timedelta(days=7)
    return start.date().isoformat(), end.date().isoformat()


def _ip_key(request: Request) -> str:
    # Single-user local app: one shared bucket for AI limits and caching.
    return "local"


def _filter_trades_by_date_range(trades, start: str | None, end: str | None):
    """Filter trades to start..end (inclusive). Dates as YYYY-MM-DD."""
    if not start and not end:
        return trades
    out = []
    for t in trades:
        ts = t.timestamp
        if hasattr(ts, "date"):
            d = ts.date().isoformat()
        else:
            s = str(ts)
            d = s[:10] if len(s) >= 10 else s
        if start and d < start:
            continue
        if end and d > end:
            continue
        out.append(t)
    return out


@router.get("/risk-metrics")
def risk_metrics(
    start: Optional[str] = Query(default=None, description="ISO date YYYY-MM-DD"),
    end: Optional[str] = Query(default=None, description="ISO date YYYY-MM-DD"),
    risk_fraction: float = Query(default=0.01, ge=0.001, le=0.5, description="Fraction of bankroll risked per trade (e.g. 0.01 = 1%%)"),
):
    """Institutional-style risk metrics: Risk of Ruin, Expectancy, Consistency (std dev)."""
    store = SqliteTradeStore()
    trades = store.list_trades(start_date=start, end_date=end)
    return compute_risk_metrics(trades, risk_fraction=risk_fraction)


@router.get("/weekly-summary")
def weekly_summary(request: Request, start: Optional[str] = None, end: Optional[str] = None):
    if not os.getenv("OPENAI_API_KEY"):
        raise HTTPException(
            status_code=503,
            detail={"message": "AI is not configured on this server."},
        )
    start = start or _default_range()[0]
    end = end or _default_range()[1]

    # compute data from DB (backend truth)
    trades, stats, streak_rows = compute_weekly_stats_and_streaks(start_date=start, end_date=end)

    # fail fast to avoid waste
    if len(trades) < 5:
        raise HTTPException(
            status_code=400,
            detail={
                "message": "Not enough trades in this range for a meaningful weekly summary. Minimum: 5.",
                "found": len(trades),
                "range": {"start": start, "end": end},
            },
        )

    cache = get_cached_weekly_summary(
        db_path=SQLITE_DB_PATH,
        key=_ip_key(request),
        endpoint=EP_WEEKLY_SUMMARY,
        start=start,
        end=end,
        ttl_minutes=1440,
    )
    if cache:
        return cache

    if not is_pro():
        allowed, retry_after = check_and_increment(
            db_path=SQLITE_DB_PATH,
            key=_ip_key(request),
            endpoint=EP_WEEKLY_SUMMARY,
            increment=True,
        )
        if not allowed:
            raise HTTPException(
                status_code=429,
                detail={"message": "Weekly summary cooldown active.", "retry_after": retry_after},
            )

    trades_compact = compact_trades_for_ai(trades)

    # AI interpreter layer
    try:
        result = generate_weekly_summary(
            start_iso=start,
            end_iso=end,
            trades_compact=trades_compact,
            streak_rows=streak_rows,
            stats=stats,
        )
    except Exception:
        logger.exception("Weekly summary failed")
        raise HTTPException(
            status_code=500,
            detail={"message": "AI service failed. Try again later."},
        )
    if not isinstance(result, dict) or "error" in result or "raw_response" in result:
        raise HTTPException(
            status_code=502,
            detail={"message": "Weekly summary generation failed."},
        )
    set_cached_weekly_summary(
        db_path=SQLITE_DB_PATH,
        key=_ip_key(request),
        endpoint=EP_WEEKLY_SUMMARY,
        start=start,
        end=end,
        payload=result,
    )
    return result


@router.get("/weekly-summary/usage")
def weekly_summary_usage(request: Request):
    if is_pro():
        return {"limit": -1, "remaining": -1, "reset_at": None}
    key = _ip_key(request)
    return get_weekly_usage(db_path=SQLITE_DB_PATH, key=key)
