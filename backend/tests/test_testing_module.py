from __future__ import annotations

from pathlib import Path

from fastapi.testclient import TestClient

from app.main import create_app
from app.storage.database import DatabaseManager


def test_testing_module_endpoints(tmp_path: Path) -> None:
    db = DatabaseManager(tmp_path / "nova_diag_api.db")
    app = create_app(db_manager=db)
    client = TestClient(app)

    cases_resp = client.get("/api/testing/cases")
    assert cases_resp.status_code == 200
    cases = cases_resp.json()
    assert len(cases) >= 7

    # Run isolated file lifecycle diagnostic
    file_run = client.post("/api/testing/run/diag.file.lifecycle")
    assert file_run.status_code == 200
    assert file_run.json()["passed"] is True

    # Run AI safety validation diagnostic
    ai_val = client.post("/api/testing/run/diag.ai.validation")
    assert ai_val.status_code == 200
    assert ai_val.json()["passed"] is True

    # Verify test history persisted
    hist = client.get("/api/testing/history")
    assert hist.status_code == 200
    assert len(hist.json()) == 2

    # Clear test history
    cleared = client.delete("/api/testing/history")
    assert cleared.status_code == 200
    assert client.get("/api/testing/history").json() == []
