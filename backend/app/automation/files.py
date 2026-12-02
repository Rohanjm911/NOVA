from __future__ import annotations

import shutil
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from app.security.validators import (
    SecurityValidationError,
    validate_approved_path,
    validate_filename,
)


class ConfirmationRequiredError(RuntimeError):
    """Raised when an operation would overwrite an existing file and needs user confirmation."""


def resolve_directory_input(directory: str | None, approved_directories: list[str]) -> Path:
    if not approved_directories:
        raise SecurityValidationError("No approved directories are configured.")

    if not directory or not directory.strip():
        return validate_approved_path(approved_directories[0], approved_directories)

    cleaned = directory.strip()
    alias_map = {
        "desktop": Path.home() / "Desktop",
        "documents": Path.home() / "Documents",
        "downloads": Path.home() / "Downloads",
    }
    candidate = alias_map.get(cleaned.lower(), Path(cleaned))
    return validate_approved_path(candidate, approved_directories)


def resolve_file_target(
    path_or_name: str,
    directory: str | None,
    approved_directories: list[str],
    validate_leaf_name: bool = True,
) -> Path:
    raw = path_or_name.strip()
    if not raw:
        raise SecurityValidationError("File or folder path cannot be empty.")

    p = Path(raw)
    if p.is_absolute() or len(p.parts) > 1:
        if validate_leaf_name:
            validate_filename(p.name)
        return validate_approved_path(p, approved_directories)

    if validate_leaf_name:
        validate_filename(raw)
    base_dir = resolve_directory_input(directory, approved_directories)
    return validate_approved_path(base_dir / raw, approved_directories)


def create_folder(
    folder_name: str,
    directory: str | None,
    approved_directories: list[str],
) -> dict[str, Any]:
    target = resolve_file_target(folder_name, directory, approved_directories)
    if target.exists():
        if target.is_dir():
            return {
                "path": str(target),
                "already_exists": True,
                "summary": f"Folder already exists at '{target}'.",
            }
        raise FileExistsError(f"A file with the same name already exists at '{target}'.")

    target.mkdir(parents=False, exist_ok=False)
    return {
        "path": str(target),
        "already_exists": False,
        "summary": f"Created folder '{target}'.",
    }


def create_text_file(
    filename: str,
    directory: str | None,
    approved_directories: list[str],
    content: str = "",
    confirmed: bool = False,
) -> dict[str, Any]:
    target = resolve_file_target(filename, directory, approved_directories)
    if target.exists() and not confirmed:
        raise ConfirmationRequiredError(
            f"File '{target}' already exists. Confirm to overwrite it."
        )
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(content, encoding="utf-8")
    return {
        "path": str(target),
        "bytes_written": len(content.encode("utf-8")),
        "summary": f"Created text file '{target}'.",
    }


def write_text_file(
    filename: str,
    content: str,
    directory: str | None,
    approved_directories: list[str],
    confirmed: bool = False,
) -> dict[str, Any]:
    target = resolve_file_target(filename, directory, approved_directories)
    if target.exists() and not confirmed:
        raise ConfirmationRequiredError(
            f"File '{target}' already exists. Confirm to overwrite its contents."
        )
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(content, encoding="utf-8")
    return {
        "path": str(target),
        "bytes_written": len(content.encode("utf-8")),
        "summary": f"Wrote {len(content)} character(s) to '{target}'.",
    }


def read_text_file(
    filename: str,
    directory: str | None,
    approved_directories: list[str],
    max_chars: int = 20000,
) -> dict[str, Any]:
    target = resolve_file_target(filename, directory, approved_directories, validate_leaf_name=False)
    if not target.exists():
        raise FileNotFoundError(f"File not found: '{target}'.")
    if not target.is_file():
        raise IsADirectoryError(f"'{target}' is a directory, not a file.")

    text = target.read_text(encoding="utf-8", errors="replace")
    truncated = len(text) > max_chars
    preview = text[:max_chars]
    return {
        "path": str(target),
        "content": preview,
        "truncated": truncated,
        "char_count": len(text),
        "summary": f"Read {len(text)} character(s) from '{target.name}'.",
    }


def rename_file(
    source: str,
    new_name: str,
    directory: str | None,
    approved_directories: list[str],
    confirmed: bool = False,
) -> dict[str, Any]:
    src_path = resolve_file_target(source, directory, approved_directories, validate_leaf_name=False)
    if not src_path.exists():
        raise FileNotFoundError(f"Source file not found: '{src_path}'.")

    clean_new_name = validate_filename(new_name)
    dst_path = validate_approved_path(src_path.parent / clean_new_name, approved_directories)
    if dst_path.exists() and not confirmed:
        raise ConfirmationRequiredError(
            f"Destination '{dst_path}' already exists. Confirm to overwrite it."
        )

    if dst_path.exists() and confirmed:
        dst_path.unlink()
    src_path.rename(dst_path)
    return {
        "old_path": str(src_path),
        "new_path": str(dst_path),
        "summary": f"Renamed '{src_path.name}' to '{dst_path.name}'.",
    }


def copy_file(
    source: str,
    destination_directory: str,
    source_directory: str | None,
    approved_directories: list[str],
    confirmed: bool = False,
) -> dict[str, Any]:
    src_path = resolve_file_target(
        source, source_directory, approved_directories, validate_leaf_name=False
    )
    if not src_path.exists() or not src_path.is_file():
        raise FileNotFoundError(f"Source file not found: '{src_path}'.")

    dst_dir = resolve_directory_input(destination_directory, approved_directories)
    if not dst_dir.exists() or not dst_dir.is_dir():
        raise FileNotFoundError(f"Destination directory not found: '{dst_dir}'.")

    dst_path = validate_approved_path(dst_dir / src_path.name, approved_directories)
    if dst_path.exists() and not confirmed:
        raise ConfirmationRequiredError(
            f"Destination file '{dst_path}' already exists. Confirm to overwrite it."
        )

    shutil.copy2(src_path, dst_path)
    return {
        "source_path": str(src_path),
        "destination_path": str(dst_path),
        "summary": f"Copied '{src_path.name}' to '{dst_dir}'.",
    }


def search_files(
    query: str,
    directory: str | None,
    approved_directories: list[str],
    max_depth: int = 3,
    max_results: int = 50,
) -> dict[str, Any]:
    cleaned_query = query.strip().lower()
    if not cleaned_query:
        raise SecurityValidationError("Search query cannot be empty.")

    roots = (
        [resolve_directory_input(directory, approved_directories)]
        if directory
        else [validate_approved_path(d, approved_directories) for d in approved_directories]
    )

    matches: list[dict[str, Any]] = []
    for root in roots:
        if not root.exists() or not root.is_dir():
            continue
        root_depth = len(root.parts)
        for path in root.rglob("*"):
            if len(path.parts) - root_depth > max_depth:
                continue
            if cleaned_query in path.name.lower():
                matches.append(
                    {
                        "name": path.name,
                        "path": str(path),
                        "is_dir": path.is_dir(),
                    }
                )
                if len(matches) >= max_results:
                    break
        if len(matches) >= max_results:
            break

    return {
        "query": query,
        "count": len(matches),
        "matches": matches,
        "summary": f"Found {len(matches)} match(es) for '{query}'.",
    }


def get_file_metadata(
    filename: str,
    directory: str | None,
    approved_directories: list[str],
) -> dict[str, Any]:
    target = resolve_file_target(filename, directory, approved_directories, validate_leaf_name=False)
    if not target.exists():
        raise FileNotFoundError(f"Path not found: '{target}'.")

    stat = target.stat()
    return {
        "name": target.name,
        "path": str(target),
        "is_dir": target.is_dir(),
        "size_bytes": stat.st_size,
        "modified_at": datetime.fromtimestamp(stat.st_mtime, tz=UTC).isoformat(),
        "created_at": datetime.fromtimestamp(stat.st_ctime, tz=UTC).isoformat(),
        "extension": target.suffix,
        "summary": f"Metadata retrieved for '{target.name}' ({stat.st_size} bytes).",
    }


def list_directory(
    directory: str | None,
    approved_directories: list[str],
    max_entries: int = 100,
) -> dict[str, Any]:
    target_dir = resolve_directory_input(directory, approved_directories)
    if not target_dir.exists() or not target_dir.is_dir():
        raise FileNotFoundError(f"Directory not found: '{target_dir}'.")

    entries: list[dict[str, Any]] = []
    for item in sorted(target_dir.iterdir(), key=lambda p: (not p.is_dir(), p.name.lower())):
        entries.append(
            {
                "name": item.name,
                "path": str(item),
                "is_dir": item.is_dir(),
            }
        )
        if len(entries) >= max_entries:
            break

    return {
        "directory": str(target_dir),
        "count": len(entries),
        "entries": entries,
        "summary": f"Listed {len(entries)} item(s) in '{target_dir}'.",
    }
