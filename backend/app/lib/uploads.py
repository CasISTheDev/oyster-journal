"""Shared helpers for reading and validating uploaded files."""
from fastapi import HTTPException, UploadFile

MAX_IMAGE_BYTES = 10 * 1024 * 1024
MAX_CSV_BYTES = 5 * 1024 * 1024
MAX_VAULT_BYTES = 50 * 1024 * 1024

# Extension comes from the detected file type, never from the client's filename.
IMAGE_SIGNATURES = {
    b"\x89PNG\r\n\x1a\n": ".png",
    b"\xff\xd8\xff": ".jpg",
}


async def read_limited(file: UploadFile, max_bytes: int) -> bytes:
    """Read an upload, rejecting it once it passes max_bytes."""
    data = await file.read(max_bytes + 1)
    if len(data) > max_bytes:
        raise HTTPException(status_code=413, detail="File is too large.")
    return data


def image_extension(data: bytes) -> str:
    """Return a safe extension for PNG/JPEG/WebP bytes, or raise 400."""
    for signature, ext in IMAGE_SIGNATURES.items():
        if data.startswith(signature):
            return ext
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return ".webp"
    raise HTTPException(status_code=400, detail="Unsupported file type. Use PNG, JPEG, or WebP.")


def csv_safe(value: object) -> object:
    """Stop spreadsheet apps from running exported cells as formulas."""
    if isinstance(value, str) and value[:1] in ("=", "+", "-", "@", "\t", "\r"):
        return "'" + value
    return value
