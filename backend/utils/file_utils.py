import hashlib
import re
from pathlib import Path

from backend.utils.exceptions import DocumentValidationError, UnsupportedFileError

ALLOWED_EXTENSIONS = {".pdf", ".docx", ".txt"}


def sanitize_filename(filename: str) -> str:
    """Return a safe filename without path traversal components."""
    base_name = Path(filename or "").name.strip()
    if not base_name:
        raise DocumentValidationError("Filename cannot be empty.")
    safe = re.sub(r"[^\w.\- ()]", "_", base_name)
    return safe or "uploaded_document"


def validate_upload_file(filename: str, size_bytes: int, max_size_mb: int) -> str:
    """Validate file extension and size constraints, returning lowercase extension."""
    if not filename:
        raise DocumentValidationError("No file name provided.")

    ext = Path(filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        allowed = ", ".join(sorted(ALLOWED_EXTENSIONS))
        raise UnsupportedFileError(
            f"Unsupported file format '{ext or 'unknown'}'. Allowed formats: {allowed}."
        )

    if size_bytes <= 0:
        raise DocumentValidationError("Uploaded file is empty.")

    max_bytes = max_size_mb * 1024 * 1024
    if size_bytes > max_bytes:
        raise DocumentValidationError(
            f"File exceeds the maximum allowed size of {max_size_mb} MB."
        )

    return ext


def compute_sha256(data: bytes) -> str:
    """Compute SHA-256 hex digest of raw file bytes for deduplication."""
    return hashlib.sha256(data).hexdigest()
