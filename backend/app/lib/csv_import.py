"""
CSV import: map broker columns to Oyster trade fields, normalize, validate.
"""
from __future__ import annotations

import csv
import io
import re
from datetime import datetime
from typing import Any, Dict, List, Tuple

from app.models import TradeCreate
from app.storage.store import get_store


# Oyster fields that can be mapped from CSV. timestamp required; result optional (computed if missing).
REQUIRED_MAPPED = {"symbol", "direction", "entry_price", "exit_price", "timestamp"}
OPTIONAL_MAPPED = {"result", "notes", "setup", "account_type"}


def _normalize_direction(v: str) -> str:
    v = (v or "").strip().lower()
    if v in ("long", "l", "buy"): return "long"
    if v in ("short", "s", "sell"): return "short"
    return v or "long"


def _normalize_result(v: str) -> str:
    v = (v or "").strip().lower()
    if v in ("win", "w", "profit"): return "win"
    if v in ("loss", "l", "lose"): return "loss"
    if v in ("break-even", "breakeven", "be", "break even"): return "break-even"
    return v


def _parse_timestamp(s: str) -> datetime | None:
    if not s or not str(s).strip():
        return None
    s = str(s).strip()
    try:
        return datetime.fromisoformat(s.replace("Z", "+00:00")[:26])
    except ValueError:
        pass
    # Try common formats with appropriate slice
    pairs = [
        ("%Y-%m-%dT%H:%M:%S", 19),
        ("%Y-%m-%d %H:%M:%S", 19),
        ("%Y-%m-%d %H:%M", 16),
        ("%Y-%m-%d", 10),
        ("%m/%d/%Y %H:%M:%S", 19),
        ("%m/%d/%Y %H:%M", 16),
        ("%m/%d/%Y", 10),
        ("%d/%m/%Y %H:%M:%S", 19),
        ("%d/%m/%Y", 10),
    ]
    for fmt, length in pairs:
        try:
            return datetime.strptime(s[:length], fmt)
        except (ValueError, TypeError):
            continue
    return None


def _compute_result(direction: str, entry_price: float, exit_price: float) -> str:
    if entry_price == exit_price:
        return "break-even"
    if direction == "long":
        return "win" if exit_price > entry_price else "loss"
    return "win" if exit_price < entry_price else "loss"


def _parse_float(s: Any) -> float | None:
    if s is None or (isinstance(s, str) and not s.strip()):
        return None
    try:
        return float(str(s).strip().replace(",", ""))
    except ValueError:
        return None


def row_to_payload(row: Dict[str, str], column_map: Dict[str, str]) -> Dict[str, Any] | None:
    """Build a TradeCreate-like payload from a CSV row and column map. Returns None if required fields missing."""
    payload: Dict[str, Any] = {}
    for oyster_field, csv_header in column_map.items():
        if not csv_header or csv_header not in row:
            continue
        raw = row[csv_header]
        if oyster_field == "symbol":
            payload["symbol"] = (raw or "").strip() or None
        elif oyster_field == "direction":
            payload["direction"] = _normalize_direction(raw or "")
        elif oyster_field == "entry_price":
            payload["entry_price"] = _parse_float(raw)
        elif oyster_field == "exit_price":
            payload["exit_price"] = _parse_float(raw)
        elif oyster_field == "timestamp":
            payload["timestamp"] = _parse_timestamp(raw)
        elif oyster_field == "result":
            if raw and str(raw).strip():
                n = _normalize_result(raw)
                if n in ("win", "loss", "break-even"):
                    payload["result"] = n
        elif oyster_field == "notes":
            payload["notes"] = (raw or "").strip() or None
        elif oyster_field == "setup":
            payload["setup"] = (raw or "").strip() or None
        elif oyster_field == "account_type":
            v = (raw or "").strip().lower()
            payload["account_type"] = "demo" if v == "demo" else "live"
        elif oyster_field == "quantity":
            parsed = _parse_float(raw)
            if parsed is not None and parsed > 0:
                payload["quantity"] = parsed

    for req in REQUIRED_MAPPED:
        if req not in payload or payload[req] is None:
            return None
    if payload.get("entry_price") is not None and payload["entry_price"] <= 0:
        return None
    if payload.get("exit_price") is not None and payload["exit_price"] <= 0:
        return None
    if payload.get("direction") not in ("long", "short"):
        return None
    if not payload.get("result"):
        payload["result"] = _compute_result(
            payload["direction"],
            payload["entry_price"],
            payload["exit_price"],
        )
    return payload


def import_csv_from_stream(
    stream: io.TextIOBase,
    column_map: Dict[str, str],
) -> Tuple[int, int, List[str]]:
    """
    Parse CSV and insert trades. column_map: oyster field name -> CSV column header.
    Returns (imported_count, skipped_count, error_messages).
    """
    reader = csv.DictReader(stream)
    if not reader.fieldnames:
        return 0, 0, ["CSV has no headers."]
    imported = 0
    skipped = 0
    errors: List[str] = []
    store = get_store()

    for req in REQUIRED_MAPPED:
        if req not in column_map or not column_map[req]:
            return 0, 0, [f"Column map missing required field: {req}"]

    for i, row in enumerate(reader):
        row_index = i + 2  # 1-based + header
        payload = row_to_payload(row, column_map)
        if payload is None:
            skipped += 1
            errors.append(f"Row {row_index}: missing or invalid required fields")
            continue
        try:
            trade = TradeCreate(
                symbol=payload["symbol"],
                direction=payload["direction"],
                entry_price=payload["entry_price"],
                exit_price=payload["exit_price"],
                quantity=payload.get("quantity", 1.0) or 1.0,
                timestamp=payload["timestamp"],
                result=payload.get("result"),
                notes=payload.get("notes"),
                setup=payload.get("setup"),
                account_type=payload.get("account_type", "live"),
            )
            store.create_trade(trade)
            imported += 1
        except Exception as e:
            skipped += 1
            errors.append(f"Row {row_index}: {str(e)}")
        if len(errors) >= 50:
            errors.append("... (more errors omitted)")
            break

    return imported, skipped, errors
