from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.core.config import APP_NAME, DEFAULT_GREETING
from app.main import create_app
from app.security.validators import (
    SecurityValidationError,
    validate_approved_path,
    validate_filename,
    validate_http_url,
)
from app.storage.database import DatabaseManager


@pytest.fixture()
def client(tmp_path: Path) -> TestClient:
    db = DatabaseManager(tmp_path / "test_nova.db")
    app = create_app(db_manager=db)
    return TestClient(app)


def test_health_endpoint(client: TestClient) -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["app_name"] == APP_NAME
    assert body["greeting"] == DEFAULT_GREETING


def test_system_status_endpoint(client: TestClient) -> None:
    response = client.get("/api/status")
    assert response.status_code == 200
    body = response.json()
    assert body["backend_online"] is True
    assert "cpu_percent" in body["resources"]
    assert "ram_percent" in body["resources"]


def test_task_registry_rejects_unknown_task(client: TestClient) -> None:
    response = client.post(
        "/api/tasks/execute",
        json={"task_id": "arbitrary.shell", "parameters": {"cmd": "whoami"}},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "failed"
    assert body["error"] == "UNKNOWN_TASK_ID"


def test_task_registry_executes_system_datetime(client: TestClient) -> None:
    response = client.post(
        "/api/tasks/execute",
        json={"task_id": "system.datetime", "parameters": {}},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "completed"
    assert body["verified"] is True


def test_settings_persistence(client: TestClient) -> None:
    update_resp = client.put(
        "/api/settings",
        json={"selected_model": "anthropic/claude-3.5-sonnet", "speech_speed": 1.25},
    )
    assert update_resp.status_code == 200
    data = update_resp.json()
    assert data["selected_model"] == "anthropic/claude-3.5-sonnet"
    assert data["speech_speed"] == 1.25


def test_security_validators(tmp_path: Path) -> None:
    approved = [str(tmp_path)]
    valid_file = tmp_path / "notes.txt"
    assert validate_approved_path(valid_file, approved) == valid_file.resolve()

    with pytest.raises(SecurityValidationError):
        validate_approved_path(tmp_path.parent / "outside.txt", approved)

    with pytest.raises(SecurityValidationError):
        validate_filename("bad<name>.txt")

    with pytest.raises(SecurityValidationError):
        validate_filename("CON.txt")

    assert validate_http_url("github.com") == "https://github.com"
