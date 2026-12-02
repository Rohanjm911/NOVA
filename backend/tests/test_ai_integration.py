from __future__ import annotations

from collections.abc import AsyncIterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.ai.base import AIInterpretation, AIStreamChunk, BaseAIProvider
from app.ai.service import AIService
from app.core.schemas import RiskLevel, StructuredTaskRequest, TaskMetadata, TokenUsage
from app.main import create_app
from app.storage.database import DatabaseManager
from app.tasks.registry import TaskRegistry


class MockAIProvider(BaseAIProvider):
    def __init__(self, interpretation: AIInterpretation) -> None:
        self._interpretation = interpretation

    async def test_connection(self, model: str) -> tuple[bool, int | None, str]:
        return True, 42, f"Mock connected to {model}"

    async def interpret_intent(
        self,
        user_message: str,
        registered_tasks: list[TaskMetadata],
        model: str,
        history: list[dict[str, str]] | None = None,
    ) -> tuple[AIInterpretation, TokenUsage | None]:
        return self._interpretation, TokenUsage(
            prompt_tokens=10, completion_tokens=5, total_tokens=15
        )

    async def stream_chat(
        self,
        messages: list[dict[str, str]],
        model: str,
    ) -> AsyncIterator[AIStreamChunk]:
        yield AIStreamChunk(delta="Hello ", done=False)
        yield AIStreamChunk(
            delta="from NOVA.",
            done=True,
            usage=TokenUsage(prompt_tokens=12, completion_tokens=6, total_tokens=18),
        )


@pytest.mark.asyncio
async def test_ai_service_rejects_unknown_task_id(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    db = DatabaseManager(tmp_path / "nova_ai.db")
    registry = TaskRegistry(db)
    service = AIService(db=db, registry=registry)

    mock_provider = MockAIProvider(
        AIInterpretation(
            intent_type="task",
            task_request=StructuredTaskRequest(
                task_id="powershell.exec",
                task_name="Run PowerShell",
                parameters={"cmd": "Remove-Item C:\\*"},
                risk_level=RiskLevel.HIGH,
                confirmation_required=True,
            ),
            reply="Running command.",
        )
    )
    monkeypatch.setattr(service, "_get_provider", lambda _name: mock_provider)

    events = [chunk async for chunk in service.stream_response("run powershell")]
    joined = "".join(events)
    assert "Rejected unknown task 'powershell.exec'" in joined


@pytest.mark.asyncio
async def test_ai_service_executes_registered_task(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    db = DatabaseManager(tmp_path / "nova_ai2.db")
    registry = TaskRegistry(db)
    service = AIService(db=db, registry=registry)

    mock_provider = MockAIProvider(
        AIInterpretation(
            intent_type="task",
            task_request=StructuredTaskRequest(
                task_id="system.datetime",
                task_name="Current Date & Time",
                parameters={},
                risk_level=RiskLevel.LOW,
                confirmation_required=False,
            ),
            reply="Checking time.",
        )
    )
    monkeypatch.setattr(service, "_get_provider", lambda _name: mock_provider)

    events = [chunk async for chunk in service.stream_response("what time is it?")]
    joined = "".join(events)
    assert "Current local time is" in joined
    assert '"status": "completed"' in joined


@pytest.mark.asyncio
async def test_ai_service_handles_unsupported_and_streaming(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    db = DatabaseManager(tmp_path / "nova_ai3.db")
    registry = TaskRegistry(db)
    service = AIService(db=db, registry=registry)

    unsupported_provider = MockAIProvider(
        AIInterpretation(
            intent_type="unsupported",
            task_request=None,
            reply="Deleting files is not supported in NOVA V1.",
        )
    )
    monkeypatch.setattr(service, "_get_provider", lambda _name: unsupported_provider)
    events = [chunk async for chunk in service.stream_response("delete my files")]
    assert "not supported in NOVA V1" in "".join(events)

    chat_provider = MockAIProvider(
        AIInterpretation(
            intent_type="chat",
            task_request=None,
            reply="Hello from NOVA.",
        )
    )
    monkeypatch.setattr(service, "_get_provider", lambda _name: chat_provider)
    chat_events = [chunk async for chunk in service.stream_response("hi nova")]
    joined_chat = "".join(chat_events)
    assert "event: delta" in joined_chat
    assert "Hello from NOVA." in joined_chat


def test_ai_test_connection_unconfigured(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr("app.ai.service.get_api_key", lambda _provider: None)
    db = DatabaseManager(tmp_path / "nova_conn.db")
    app = create_app(db_manager=db)
    client = TestClient(app)

    resp = client.post("/api/ai/test-connection")
    assert resp.status_code == 200
    body = resp.json()
    assert body["ok"] is False
    assert "No OpenRouter API key" in body["message"]
