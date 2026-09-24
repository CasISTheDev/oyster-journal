"""
Encrypted vault export/import (.oyster).
"""
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict

import logging

from fastapi import APIRouter, HTTPException, UploadFile, File, Form, Body
from fastapi.responses import Response

from app.storage.sqlite_trade_store import SQLITE_DB_PATH
from app.lib.uploads import MAX_VAULT_BYTES, read_limited
from services.vault_export_import import export_vault, import_vault

logger = logging.getLogger(__name__)
MIN_PASSWORD_LEN = 8

router = APIRouter(prefix="/vault", tags=["vault"])

UPLOAD_DIR = Path(__file__).resolve().parents[1] / "uploads"


@router.post("/export")
async def vault_export(body: Dict[str, Any] = Body(..., embed=True)) -> Response:
    """Export DB + screenshots as encrypted .oyster file. Body: JSON { \"password\": \"...\" }. """
    password = (body.get("password") or "").strip()
    if len(password) < MIN_PASSWORD_LEN:
        raise HTTPException(status_code=400, detail=f"Password must be at least {MIN_PASSWORD_LEN} characters.")
    try:
        data = export_vault(SQLITE_DB_PATH, UPLOAD_DIR, password)
    except Exception:
        logger.exception("Vault export failed")
        raise HTTPException(status_code=500, detail="Could not export vault.")
    filename = f"oyster-export-{datetime.now(timezone.utc).strftime('%Y-%m-%d')}.oyster"
    return Response(
        content=data,
        media_type="application/octet-stream",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("/import")
async def vault_import(
    file: UploadFile = File(...),
    password: str = Form(...),
) -> dict:
    """Import from .oyster file. Replaces current DB and restores screenshots. Restart app after import."""
    if not password:
        raise HTTPException(status_code=400, detail="Password is required.")
    if not file.filename or not file.filename.lower().endswith(".oyster"):
        raise HTTPException(status_code=400, detail="File must be a .oyster file.")
    content = await read_limited(file, MAX_VAULT_BYTES)
    try:
        import_vault(content, password, SQLITE_DB_PATH, UPLOAD_DIR)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception:
        logger.exception("Vault import failed")
        raise HTTPException(status_code=500, detail="Could not import vault.")
    return {"ok": True, "message": "Vault imported. Restart the app to use the new data."}
