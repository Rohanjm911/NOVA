from __future__ import annotations

import importlib.util
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any
from urllib.parse import quote_plus, urlparse

import httpx

from app.automation.files import ConfirmationRequiredError, resolve_directory_input
from app.security.validators import (
    SecurityValidationError,
    validate_approved_path,
    validate_filename,
    validate_http_url,
)

SUPPORTED_SITES: dict[str, str] = {
    "youtube": "https://www.youtube.com",
    "github": "https://github.com",
    "google": "https://www.google.com",
    "python": "https://www.python.org",
    "wikipedia": "https://www.wikipedia.org",
    "stackoverflow": "https://stackoverflow.com",
}


def is_playwright_available() -> bool:
    return importlib.util.find_spec("playwright") is not None


class BrowserWorkflowManager:
    """Safe, predefined Playwright browser workflows for NOVA V1."""

    def __init__(self) -> None:
        self._last_url: str | None = None
        self._executor = ThreadPoolExecutor(max_workers=1, thread_name_prefix="nova-browser")

    def _run_sync(self, fn: Callable[[], dict[str, Any]]) -> dict[str, Any]:
        future = self._executor.submit(fn)
        return future.result(timeout=45)

    def _launch_and_visit(
        self,
        url: str,
        extract_text: bool = False,
        max_chars: int = 12000,
    ) -> dict[str, Any]:
        if not is_playwright_available():
            raise RuntimeError(
                "Playwright is not installed. Run 'pip install playwright && playwright install chromium'."
            )

        from playwright.sync_api import Error as PlaywrightError
        from playwright.sync_api import sync_playwright

        def _worker() -> dict[str, Any]:
            with sync_playwright() as p:
                browser = None
                for launch_kwargs in (
                    {"headless": False, "channel": "msedge"},
                    {"headless": False, "channel": "chrome"},
                    {"headless": True},
                ):
                    try:
                        browser = p.chromium.launch(**launch_kwargs)
                        break
                    except PlaywrightError:
                        continue

                if browser is None:
                    raise RuntimeError(
                        "No compatible browser found for Playwright. Install Microsoft Edge, Chrome, or run 'playwright install chromium'."
                    )

                try:
                    page = browser.new_page()
                    page.goto(url, wait_until="domcontentloaded", timeout=25000)
                    title = page.title() or url
                    final_url = page.url
                    self._last_url = final_url

                    text_content = ""
                    if extract_text:
                        raw = page.inner_text("body")
                        text_content = raw.strip()[:max_chars]

                    return {
                        "url": final_url,
                        "title": title,
                        "text": text_content,
                    }
                finally:
                    browser.close()

        return self._run_sync(_worker)

    def open_site(self, site: str) -> dict[str, Any]:
        cleaned = site.strip().lower()
        url = SUPPORTED_SITES.get(cleaned)
        if not url:
            supported = ", ".join(sorted(SUPPORTED_SITES.keys()))
            raise SecurityValidationError(
                f"'{site}' is not in the supported websites list ({supported}). Use browser.navigate for custom URLs."
            )
        info = self._launch_and_visit(url, extract_text=False)
        return {
            **info,
            "site": cleaned,
            "summary": f"Opened {info['title']} ({info['url']}).",
        }

    def search_google(self, query: str) -> dict[str, Any]:
        cleaned = query.strip()
        if not cleaned:
            raise SecurityValidationError("Search query cannot be empty.")
        url = f"https://www.google.com/search?q={quote_plus(cleaned)}"
        info = self._launch_and_visit(url, extract_text=True, max_chars=4000)
        return {
            **info,
            "query": cleaned,
            "summary": f"Searched Google for '{cleaned}' ({info['title']}).",
        }

    def navigate(self, url: str) -> dict[str, Any]:
        validated = validate_http_url(url)
        info = self._launch_and_visit(validated, extract_text=False)
        return {
            **info,
            "summary": f"Navigated to {info['title']} ({info['url']}).",
        }

    def extract_text(self, url: str | None = None) -> dict[str, Any]:
        target_url = validate_http_url(url) if url else self._last_url
        if not target_url:
            raise ValueError("No URL supplied and no previous webpage has been visited.")
        info = self._launch_and_visit(target_url, extract_text=True)
        return {
            "url": info["url"],
            "title": info["title"],
            "text": info["text"],
            "char_count": len(info["text"]),
            "summary": f"Extracted {len(info['text'])} character(s) from '{info['title']}'.",
        }

    def summarize_page(self, url: str | None = None) -> dict[str, Any]:
        extracted = self.extract_text(url=url)
        raw_text = extracted["text"]
        lines = [line.strip() for line in raw_text.splitlines() if len(line.strip()) > 30]
        bullets = lines[:5]
        summary_text = (
            f"Summary of '{extracted['title']}' ({extracted['url']}):\n"
            + "\n".join(f"- {b[:240]}" for b in bullets)
            if bullets
            else f"Visited '{extracted['title']}' ({extracted['url']}), but no substantial body text was found."
        )
        return {
            "url": extracted["url"],
            "title": extracted["title"],
            "extracted_chars": extracted["char_count"],
            "highlights": bullets,
            "summary": summary_text,
        }

    def download_file(
        self,
        url: str,
        directory: str | None,
        approved_directories: list[str],
        confirmed: bool = False,
    ) -> dict[str, Any]:
        validated_url = validate_http_url(url)
        parsed = urlparse(validated_url)
        raw_name = Path(parsed.path).name or "downloaded_file.bin"
        safe_name = validate_filename(raw_name)

        target_dir = resolve_directory_input(directory, approved_directories)
        target_path = validate_approved_path(target_dir / safe_name, approved_directories)
        if target_path.exists() and not confirmed:
            raise ConfirmationRequiredError(
                f"File '{target_path}' already exists. Confirm to overwrite it."
            )

        with httpx.Client(timeout=30.0, follow_redirects=True) as client:
            resp = client.get(validated_url)
            resp.raise_for_status()
            target_path.parent.mkdir(parents=True, exist_ok=True)
            target_path.write_bytes(resp.content)

        return {
            "url": validated_url,
            "path": str(target_path),
            "size_bytes": target_path.stat().st_size,
            "summary": f"Downloaded '{safe_name}' ({target_path.stat().st_size} bytes) to '{target_dir}'.",
        }
