"""Trade CRUD, CSV import/export, screenshot upload, and AI trade review routes."""
import csv
import io
import logging
from fastapi import APIRouter, HTTPException, Query, Body, UploadFile, File, Form
from fastapi.responses import Response
import os
from pathlib import Path
from app.storage.store import get_store
from app.models import TradeCreate, TradeUpdate, Trade, Stats
from typing import List, Optional, Any, Dict
import uuid

import json
from app.lib.config import is_pro
from services.ai_review import generate_trade_review
from services.rate_limit import check_and_increment, EP_TRADE_REVIEW, get_usage
from app.storage.sqlite_trade_store import SQLITE_DB_PATH
from services.ai_cache import get_cached_trade_review, set_cached_trade_review
from app.lib.csv_import import import_csv_from_stream
from app.lib.uploads import MAX_CSV_BYTES, MAX_IMAGE_BYTES, csv_safe, image_extension, read_limited


router = APIRouter()
logger = logging.getLogger(__name__)

# Single-user local app: one shared bucket for AI usage limits and caching.
AI_USAGE_KEY = "local"

UPLOAD_DIR = Path(__file__).resolve().parents[1] / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

def compute_result(direction: str, entry_price: float, exit_price: float) -> str:
    if exit_price == entry_price:
        return "break-even"
    if direction == "long":
        return "win" if exit_price > entry_price else "loss"
    return "win" if exit_price < entry_price else "loss"


@router.post("/trades", response_model=Trade)
async def create_trade_endpoint(trade: TradeCreate) -> Trade:
    try:
        store = get_store()
        computed = compute_result(trade.direction, trade.entry_price, trade.exit_price)
        trade = trade.model_copy(update={"result": computed})
        return store.create_trade(trade)
    except Exception:
        logger.exception("Failed to create trade")
        raise HTTPException(status_code=500, detail="Could not create trade.")

# Gets all trades (GET /trades)
@router.get("/trades", response_model=List[Trade])
async def list_trades(
    start_date: Optional[str] = Query(default=None, description="ISO date YYYY-MM-DD"),
    end_date: Optional[str] = Query(default=None, description="ISO date YYYY-MM-DD"),
) -> List[Trade]:
    store = get_store()
    return store.list_trades(start_date=start_date, end_date=end_date)


@router.post("/trades/import", response_model=Dict[str, Any])
async def import_trades(
    file: UploadFile = File(..., description="CSV file"),
    column_map: str = Form(..., description="JSON object mapping Oyster field names to CSV column headers, e.g. {\"symbol\": \"Ticker\", \"entry_price\": \"Entry\"}"),
) -> Dict[str, Any]:
    """Import trades from CSV. column_map: { symbol, direction, entry_price, exit_price, timestamp } required; result, notes, setup, account_type optional."""
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="File must be a CSV.")
    try:
        mapping = json.loads(column_map)
        if not isinstance(mapping, dict):
            raise ValueError("column_map must be a JSON object")
    except (json.JSONDecodeError, ValueError):
        raise HTTPException(status_code=400, detail="column_map must be a JSON object.")
    content = await read_limited(file, MAX_CSV_BYTES)
    try:
        text = content.decode("utf-8")
    except UnicodeDecodeError:
        try:
            text = content.decode("latin-1")
        except Exception:
            raise HTTPException(status_code=400, detail="CSV must be UTF-8 or Latin-1.")
    stream = io.StringIO(text)
    try:
        imported, skipped, errors = import_csv_from_stream(stream, mapping)
    except Exception:
        logger.exception("CSV import failed")
        raise HTTPException(status_code=500, detail="Could not import CSV.")
    return {"imported": imported, "skipped": skipped, "errors": errors[:100]}


@router.get("/trades/export")
async def export_trades(
    format: str = Query(default="csv", description="Export format"),
    start_date: Optional[str] = Query(default=None, description="ISO date YYYY-MM-DD"),
    end_date: Optional[str] = Query(default=None, description="ISO date YYYY-MM-DD"),
):
    if format != "csv":
        raise HTTPException(status_code=400, detail="Only format=csv is supported")
    store = get_store()
    trades = store.list_trades(start_date=start_date, end_date=end_date)
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        ["id", "symbol", "direction", "entry_price", "exit_price", "timestamp", "result", "notes", "setup", "account_type"]
    )
    for t in trades:
        ts = t.timestamp.isoformat() if hasattr(t.timestamp, "isoformat") else str(t.timestamp)
        writer.writerow(
            [csv_safe(v) for v in [
                t.id,
                t.symbol,
                t.direction,
                t.entry_price,
                t.exit_price,
                ts,
                t.result,
                t.notes or "",
                t.setup or "",
                getattr(t, "account_type", "live") or "live",
            ]]
        )
    csv_string = buf.getvalue()
    return Response(
        content=csv_string,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=oyster-trades.csv"},
    )


@router.get("/trades/{trade_id}", response_model=Trade)
async def trade_by_id(trade_id: str) -> Optional[Trade]:
    store = get_store()
    trade = store.get_trade_by_id(trade_id)
    if trade is None:
        raise HTTPException(status_code= 404, detail= "Trade not found")
    return trade

@router.get("/stats", response_model=Stats)
async def get_stats(
    setup: Optional[str] = Query(default=None, max_length=64),
    start_date: Optional[str] = Query(default=None, description="ISO date YYYY-MM-DD"),
    end_date: Optional[str] = Query(default=None, description="ISO date YYYY-MM-DD"),
) -> Stats:
    try:
        store = get_store()
        trades = store.list_trades(start_date=start_date, end_date=end_date)
        if setup is None or (isinstance(setup, str) and setup.strip() == ""):
            return store.calculate_stats(trades)
        final_setup = setup.strip()
        filtered = [t for t in trades if (t.setup or "") == final_setup]
        return store.calculate_stats(filtered)
    except Exception:
        logger.exception("Failed to calculate stats")
        raise HTTPException(status_code=500, detail="Could not calculate stats.")

@router.patch("/trades/{trade_id}", response_model = Trade)
async def update_trade(trade_id: str, patch: TradeUpdate = Body(...)) -> Trade:
    updates = patch.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(status_code=400, detail="No fields provided for update")
    store = get_store()
    current = store.get_trade_by_id(trade_id)
    if current is None:
        raise HTTPException(status_code=404, detail="Trade not found")

    updates.pop("result", None)
    direction = updates.get("direction", current.direction)
    entry_price = updates.get("entry_price", current.entry_price)
    exit_price = updates.get("exit_price", current.exit_price)
    updates["result"] = compute_result(direction, entry_price, exit_price)

    updated = store.update_trade(trade_id, updates)
    if updated is None:
        raise HTTPException(status_code=404, detail="Trade not found")
    return updated

@router.delete("/trades/{trade_id}", response_model=Dict[str, bool])
async def delete_trade(trade_id: str) -> Dict[str, bool]:
    store = get_store()
    deleted = store.delete_trade(trade_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Trade not found")
    return {"ok": True}


@router.post("/trades/{trade_id}/screenshot", response_model=Trade)
async def upload_screenshot(trade_id: str, file: UploadFile = File(...)) -> Trade:
    store = get_store()
    if store.get_trade_by_id(trade_id) is None:
        raise HTTPException(status_code=404, detail="Trade not found")

    data = await read_limited(file, MAX_IMAGE_BYTES)
    filename = f"{uuid.uuid4()}{image_extension(data)}"
    (UPLOAD_DIR / filename).write_bytes(data)

    updated = store.update_trade(trade_id, {"screenshot_url": f"/uploads/{filename}"})
    if updated is None:
        raise HTTPException(status_code=404, detail="Trade not found")
    return updated

@router.post("/trades/{trade_id}/attachment", response_model=Trade)
async def upload_attachment(trade_id: str, file: UploadFile = File(...)) -> Trade:
    return await upload_screenshot(trade_id, file)

@router.get("/trades/{trade_id}/ai-review", response_model=Dict[str, Any])
def ai_review(trade_id: str):
    if not os.getenv("OPENAI_API_KEY"):
        raise HTTPException(
            status_code=503,
            detail={"message": "AI is not configured on this server."},
        )
    store = get_store()
    trade = store.get_trade_by_id(trade_id)
    if trade is None:
        raise HTTPException(status_code=404, detail="Trade not found")
    if trade.notes is None or len(trade.notes.strip()) < 20:
        raise HTTPException(
            status_code=400,
            detail={
                "message": "AI Review requires meaningful trade notes (min ~20 characters)."
            },
        )
    trades = store.list_trades()
    recent = sorted(trades, key=lambda t: t.timestamp, reverse=True)
    recent_outcomes = [t.result for t in recent[:5] if t.result]
    overall_stats = store.calculate_stats(trades)
    setup_stats = None
    if trade.setup:
        filtered = [t for t in trades if (t.setup or "") == trade.setup]
        setup_stats = store.calculate_stats(filtered) if filtered else None
    context = (
        f"Overall win_rate: {overall_stats.win_rate}%, "
        f"break_even_rate: {overall_stats.break_even_rate}%, "
        f"recent_outcomes: {', '.join(recent_outcomes) or 'none'}"
    )
    if setup_stats:
        context += f"; Setup '{trade.setup}' win_rate: {setup_stats.win_rate}%, total_trades: {setup_stats.total_trades}"

    cache_key = AI_USAGE_KEY
    cached = get_cached_trade_review(
        db_path=SQLITE_DB_PATH,
        key=cache_key,
        endpoint=EP_TRADE_REVIEW,
        trade_id=str(trade_id),
        ttl_minutes=1440,
    )
    if cached:
        return cached

    # Count the call before hitting OpenAI so parallel requests can't slip past the limit.
    if not is_pro():
        allowed, retry_after = check_and_increment(
            db_path=SQLITE_DB_PATH,
            key=cache_key,
            endpoint=EP_TRADE_REVIEW,
            increment=True,
        )
        if not allowed:
            raise HTTPException(
                status_code=429,
                detail={"message": "AI review cooldown active.", "retry_after": retry_after},
            )

    try:
        review = generate_trade_review(trade=trade.model_dump(), recent_context=context)
    except Exception:
        logger.exception("AI review failed")
        raise HTTPException(
            status_code=500,
            detail={"message": "AI service failed. Try again later."},
        )

    if isinstance(review, str):
        try:
            review = json.loads(review)
        except json.JSONDecodeError:
            raise HTTPException(status_code=502, detail={"message": "AI review failed."})
    if not isinstance(review, dict) or "error" in review or "raw_response" in review:
        raise HTTPException(status_code=502, detail={"message": "AI review failed."})

    set_cached_trade_review(
        db_path=SQLITE_DB_PATH,
        key=cache_key,
        endpoint=EP_TRADE_REVIEW,
        trade_id=str(trade_id),
        payload=review,
    )
    return review


@router.get("/ai-review/usage", response_model=Dict[str, Any])
def ai_review_usage():
    if is_pro():
        return {"limit": -1, "remaining": -1, "reset_at": None}
    return get_usage(db_path=SQLITE_DB_PATH, key=AI_USAGE_KEY, endpoint=EP_TRADE_REVIEW)


       