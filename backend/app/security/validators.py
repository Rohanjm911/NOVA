from __future__ import annotations

import re
from pathlib import Path
from urllib.parse import urlparse

INVALID_FILENAME_CHARS = re.compile(r'[<>:"/\\|?*\x00-\x1f]')
RESERVED_WINDOWS_NAMES = {
    "CON", "PRN", "AUX", "NUL",
    "COM1", "COM2", "COM3", "COM4", "COM5", "COM6", "COM7", "COM8", "COM9",
    "LPT1", "LPT2", "LPT3", "LPT4", "LPT5", "LPT6", "LPT7", "LPT8", "LPT9",
}


class SecurityValidationError(ValueError):
    """Raised when input fails NOVA security validation."""


def validate_filename(name: str) -> str:
    cleaned = name.strip()
    if not cleaned:
        raise SecurityValidationError("Filename cannot be empty.")
    if cleaned in {".", ".."}:
        raise SecurityValidationError("Invalid filename.")
    if INVALID_FILENAME_CHARS.search(cleaned):
        raise SecurityValidationError("Filename contains invalid Windows characters.")
    stem = Path(cleaned).stem.upper()
    if stem in RESERVED_WINDOWS_NAMES:
        raise SecurityValidationError(f"'{cleaned}' is a reserved Windows device name.")
    return cleaned


def validate_approved_path(target_path: str | Path, approved_directories: list[str]) -> Path:
    if not approved_directories:
        raise SecurityValidationError("No approved directories are configured.")

    raw_path = Path(target_path)
    try:
        resolved = raw_path.expanduser().resolve()
    except OSError as exc:
        raise SecurityValidationError(f"Invalid path: {exc}") from exc

    for allowed_dir in approved_directories:
        try:
            allowed_resolved = Path(allowed_dir).expanduser().resolve()
            if resolved == allowed_resolved or resolved.is_relative_to(allowed_resolved):
                return resolved
        except OSError:
            continue

    raise SecurityValidationError(
        f"Access denied: '{resolved}' is outside approved directories."
    )


def validate_http_url(url: str) -> str:
    cleaned = url.strip()
    if not cleaned:
        raise SecurityValidationError("URL cannot be empty.")
    if not cleaned.startswith(("http://", "https://")):
        cleaned = f"https://{cleaned}"
    parsed = urlparse(cleaned)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise SecurityValidationError(f"Invalid HTTP/HTTPS URL: '{url}'.")
    return cleaned
