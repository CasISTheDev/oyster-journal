"""Oyster API: FastAPI app setup, CORS, and route registration."""

import sys
from pathlib import Path

from dotenv import load_dotenv

backend_dir = Path(__file__).parent.parent
load_dotenv(backend_dir / ".env")
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.lib.config import is_pro
from app.routes.analytics import router as analytics_router
from app.routes.trades import router as trades_router
from app.routes.vault import router as vault_router
from app.storage.db.init_db import init_db
from app.storage.store import get_store

app = FastAPI(title="Oyster backend", description="API for managing trades")

# Local-only app: allow the Next.js dev server on any localhost port. No cookies are used.
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"^http://(localhost|127\.0\.0\.1):\d+$",
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    # Stop browsers from guessing a different content type for uploaded files.
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


@app.get("/config", tags=["config"])
def get_config() -> dict:
    """Client config: whether Pro mode (no AI limits) is on."""
    return {"pro": is_pro()}


@app.on_event("startup")
def on_startup() -> None:
    init_db()
    get_store().load()


app.include_router(trades_router)
app.include_router(analytics_router)
app.include_router(vault_router)

uploads_dir = Path(__file__).resolve().parent / "uploads"
uploads_dir.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=uploads_dir), name="uploads")
