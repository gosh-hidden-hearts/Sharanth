"""Supporting media & sanitization utilities for US - Our Private Universe."""

from __future__ import annotations

import hashlib
import mimetypes
import re
from pathlib import Path

SAFE_FILENAME_RE = re.compile(r"[^A-Za-z0-9._-]+")


def sanitize_filename(filename: str, fallback: str = "upload.bin") -> str:
    """Return a clean single-segment filename safe for storage paths."""
    base = Path(filename or "").name.strip()
    if not base or base in {".", ".."}:
        return fallback
    cleaned = SAFE_FILENAME_RE.sub("_", base).strip("._")
    return cleaned or fallback


def classify_mime_type(filename: str) -> str:
    """Infer MIME type and map to media category."""
    mime, _ = mimetypes.guess_type(filename)
    if not mime:
        return "other"
    if mime.startswith("image/"):
        return "image"
    if mime.startswith("video/"):
        return "video"
    return "other"


def compute_sha256_hex(data: bytes) -> str:
    """Compute SHA-256 digest for file integrity verification."""
    return hashlib.sha256(data).hexdigest()
