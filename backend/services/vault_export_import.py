"""
Encrypted vault: export DB + screenshots to .oyster, import from .oyster.
Uses Fernet (AES-128-CBC + HMAC-SHA256) with a key derived from the password via PBKDF2.
"""
from __future__ import annotations

import base64
import io
import os
import re
import shutil
import sqlite3
import tempfile
import zipfile
from pathlib import Path

from cryptography.fernet import Fernet, InvalidToken
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC

SALT_LEN = 16
PBKDF2_ITERATIONS = 600_000
LEGACY_PBKDF2_ITERATIONS = 120_000  # vaults exported before the iteration bump
MAX_UNZIPPED_BYTES = 200 * 1024 * 1024
UPLOAD_NAME = re.compile(r"^[0-9a-f-]{36}\.(png|jpg|jpeg|webp)$")


def _derive_key(password: str, salt: bytes, iterations: int = PBKDF2_ITERATIONS) -> bytes:
    kdf = PBKDF2HMAC(
        algorithm=hashes.SHA256(),
        length=32,
        salt=salt,
        iterations=iterations,
    )
    key = kdf.derive(password.encode("utf-8"))
    return base64.urlsafe_b64encode(key)


def export_vault(db_path: str, uploads_dir: Path, password: str) -> bytes:
    """
    Bundle DB + referenced screenshots into a zip, encrypt with password.
    Returns .oyster file bytes (salt + Fernet ciphertext).
    """
    salt = os.urandom(SALT_LEN)
    key = _derive_key(password, salt)
    f = Fernet(key)

    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        # Add DB
        with open(db_path, "rb") as db_file:
            zf.writestr("trades.db", db_file.read())
        # Add screenshots referenced in DB
        conn = sqlite3.connect(db_path)
        conn.row_factory = sqlite3.Row
        try:
            rows = conn.execute("SELECT screenshot_url FROM trades WHERE screenshot_url IS NOT NULL AND screenshot_url != ''").fetchall()
            for row in rows:
                url = row["screenshot_url"]
                if not url:
                    continue
                name = Path(url).name if "/" in url or "\\" in url else url
                path = uploads_dir / name
                if path.is_file():
                    zf.write(path, f"uploads/{name}")
        finally:
            conn.close()

    zip_bytes = buf.getvalue()
    encrypted = f.encrypt(zip_bytes)
    return salt + encrypted


def import_vault(oyster_bytes: bytes, password: str, db_path: str, uploads_dir: Path) -> None:
    """
    Decrypt .oyster, validate SQLite, replace DB and extract screenshots.
    Raises ValueError on wrong password or invalid content.
    """
    if len(oyster_bytes) < SALT_LEN:
        raise ValueError("Invalid vault file.")
    salt = oyster_bytes[:SALT_LEN]
    ciphertext = oyster_bytes[SALT_LEN:]
    zip_bytes = None
    for iterations in (PBKDF2_ITERATIONS, LEGACY_PBKDF2_ITERATIONS):
        try:
            zip_bytes = Fernet(_derive_key(password, salt, iterations)).decrypt(ciphertext)
            break
        except InvalidToken:
            continue
    if zip_bytes is None:
        raise ValueError("Wrong password or corrupted file.")

    buf = io.BytesIO(zip_bytes)
    with zipfile.ZipFile(buf, "r") as zf:
        # Guard against zip bombs before extracting anything.
        if sum(info.file_size for info in zf.infolist()) > MAX_UNZIPPED_BYTES:
            raise ValueError("Vault is too large.")
        if "trades.db" not in zf.namelist():
            raise ValueError("Vault does not contain trades.db.")
        db_data = zf.read("trades.db")
        # Validate SQLite by opening in temp file
        fd = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
        try:
            fd.write(db_data)
            fd.close()
            conn = sqlite3.connect(fd.name)
            try:
                if conn.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
                    raise ValueError("integrity check failed")
                conn.execute("SELECT COUNT(*) FROM trades").fetchone()
            finally:
                conn.close()
        except Exception as e:
            raise ValueError("Invalid vault database.") from e
        finally:
            try:
                os.unlink(fd.name)
            except Exception:
                pass
        # Keep a backup of the current DB, then replace it
        db_path_obj = Path(db_path)
        if db_path_obj.exists():
            shutil.copy2(db_path_obj, db_path_obj.with_suffix(".db.bak"))
        tmp_path = db_path_obj.with_suffix(".db.tmp")
        with open(tmp_path, "wb") as out:
            out.write(db_data)
        shutil.move(str(tmp_path), db_path)

        uploads_dir.mkdir(parents=True, exist_ok=True)
        for name in zf.namelist():
            if name.startswith("uploads/") and not name.endswith("/"):
                fname = name.split("/", 1)[1]
                # Only accept the flat UUID filenames Oyster itself writes (blocks zip slip).
                if not UPLOAD_NAME.match(fname):
                    continue
                target = uploads_dir / fname
                with zf.open(name) as src:
                    with open(target, "wb") as dst:
                        shutil.copyfileobj(src, dst)
