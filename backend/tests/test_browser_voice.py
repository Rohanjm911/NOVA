from __future__ import annotations

import base64
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.browser.workflow import is_playwright_available
from app.core.schemas import TaskStatus
from app.main import create_app
from app.storage.database import DatabaseManager
from app.tasks.registry import TaskRegistry


def test_playwright_is_installed() -> None:
    assert is_playwright_available() is True


def test_browser_tasks_via_registry(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    approved_dir = tmp_path / "downloads"
    approved_dir.mkdir()

    db = DatabaseManager(tmp_path / "nova_browser.db")
    db.update_preferences({"approved_directories": [str(approved_dir)]})
    registry = TaskRegistry(db)

    # Unsupported site rejected
    bad_site = registry.execute("browser.open_site", {"site": "unknown-site"})
    assert bad_site.status == TaskStatus.FAILED
    assert "not in the supported websites list" in bad_site.message

    def fake_visit(url: str, extract_text: bool = False, max_chars: int = 12000):
        registry.browser._last_url = url
        return {
            "url": url,
            "title": "Example Page",
            "text": (
                "Python 3.14 is the latest release with major performance improvements.\n"
                "Read the official documentation for more details on new syntax and features."
            )
            if extract_text
            else "",
        }

    monkeypatch.setattr(registry.browser, "_launch_and_visit", fake_visit)

    opened = registry.execute("browser.open_site", {"site": "github"})
    assert opened.status == TaskStatus.COMPLETED
    assert opened.data["url"] == "https://github.com"

    searched = registry.execute("browser.search_google", {"query": "Python tutorials"})
    assert searched.status == TaskStatus.COMPLETED
    assert "Python+tutorials" in searched.data["url"]

    nav = registry.execute("browser.navigate", {"url": "python.org"})
    assert nav.status == TaskStatus.COMPLETED
    assert nav.data["url"] == "https://python.org"

    extracted = registry.execute("browser.extract_text", {})
    assert extracted.status == TaskStatus.COMPLETED
    assert "Python 3.14" in extracted.data["text"]

    summarized = registry.execute("browser.summarize_page", {})
    assert summarized.status == TaskStatus.COMPLETED
    assert "Summary of 'Example Page'" in summarized.data["summary"]


def test_voice_endpoints_graceful_when_uninstalled(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("app.api.routes.is_stt_available", lambda: False)
    monkeypatch.setattr("app.voice.engine.is_stt_available", lambda: False)

    db = DatabaseManager(tmp_path / "nova_voice.db")
    app = create_app(db_manager=db)
    client = TestClient(app)

    status_resp = client.get("/api/voice/status")
    assert status_resp.status_code == 200
    assert status_resp.json()["stt_available"] is False
    assert status_resp.json()["tts_available"] is True

    sample_b64 = base64.b64encode(b"fake-audio").decode("ascii")
    transcribe_resp = client.post(
        "/api/voice/transcribe",
        json={"audio_base64": sample_b64, "mime_type": "audio/webm"},
    )
    assert transcribe_resp.status_code == 501
