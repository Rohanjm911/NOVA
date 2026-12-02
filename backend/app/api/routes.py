from __future__ import annotations

import uuid

from fastapi import APIRouter, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.responses import StreamingResponse

from app.ai.service import AIService
from app.browser.workflow import is_playwright_available
from app.core.config import APP_FULL_NAME, APP_NAME, APP_VERSION, DEFAULT_GREETING
from app.core.schemas import (
    AIConnectionTestResponse,
    ApiKeyStatusResponse,
    ApiKeyUpdateRequest,
    AppPreferences,
    ChatMessage,
    ChatRequest,
    ChatResponse,
    DiagnosticTestCase,
    DiagnosticTestResult,
    HealthResponse,
    PreferencesUpdateRequest,
    SystemStatusResponse,
    TaskExecutionRequest,
    TaskMetadata,
    TaskResult,
    TaskStatus,
    VoiceStatusResponse,
    VoiceTranscribeRequest,
    VoiceTranscribeResponse,
)
from app.security.credentials import delete_api_key, get_api_key_status, save_api_key
from app.storage.database import DatabaseManager, utc_now
from app.tasks.registry import TaskRegistry, collect_system_resources
from app.testing.runner import DiagnosticRunner
from app.voice.engine import VoiceEngine, VoiceUnavailableError, is_stt_available


def create_api_router(db: DatabaseManager, registry: TaskRegistry) -> APIRouter:
    router = APIRouter(prefix="/api")
    ai_service = AIService(db=db, registry=registry)
    voice_engine = VoiceEngine()
    diagnostics = DiagnosticRunner(db=db, registry=registry, ai_service=ai_service)

    @router.get("/health", response_model=HealthResponse)
    async def health_check() -> HealthResponse:
        return HealthResponse(
            status="ok",
            app_name=APP_NAME,
            full_name=APP_FULL_NAME,
            version=APP_VERSION,
            greeting=DEFAULT_GREETING,
            timestamp=utc_now(),
        )

    @router.get("/status", response_model=SystemStatusResponse)
    async def system_status() -> SystemStatusResponse:
        prefs = db.get_preferences()
        return SystemStatusResponse(
            backend_online=True,
            ai_configured=prefs.api_key_configured,
            ai_provider=prefs.ai_provider,
            selected_model=prefs.selected_model,
            voice_available=is_stt_available(),
            browser_available=is_playwright_available(),
            resources=collect_system_resources(),
        )

    @router.get("/settings", response_model=AppPreferences)
    async def get_settings() -> AppPreferences:
        return db.get_preferences()

    @router.put("/settings", response_model=AppPreferences)
    async def update_settings(payload: PreferencesUpdateRequest) -> AppPreferences:
        updates = payload.model_dump(exclude_none=True)
        return db.update_preferences(updates)

    @router.post("/settings/api-key", response_model=ApiKeyStatusResponse)
    async def set_api_key(payload: ApiKeyUpdateRequest) -> ApiKeyStatusResponse:
        try:
            masked = save_api_key(payload.provider, payload.api_key)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        return ApiKeyStatusResponse(
            provider=payload.provider,
            configured=True,
            masked_key=masked,
        )

    @router.delete("/settings/api-key", response_model=ApiKeyStatusResponse)
    async def remove_api_key(provider: str = "openrouter") -> ApiKeyStatusResponse:
        delete_api_key(provider)
        configured, masked = get_api_key_status(provider)
        return ApiKeyStatusResponse(
            provider=provider,
            configured=configured,
            masked_key=masked,
        )

    @router.get("/tasks", response_model=list[TaskMetadata])
    async def list_tasks() -> list[TaskMetadata]:
        return registry.list_tasks()

    @router.post("/tasks/execute", response_model=TaskResult)
    async def execute_task(payload: TaskExecutionRequest) -> TaskResult:
        return registry.execute(
            task_id=payload.task_id,
            parameters=payload.parameters,
            confirmed=payload.confirmed,
        )

    @router.get("/tasks/history", response_model=list[TaskResult])
    async def get_task_history(limit: int = 50) -> list[TaskResult]:
        return db.list_task_history(limit=min(max(limit, 1), 200))

    @router.delete("/tasks/history")
    async def clear_task_history() -> dict[str, str]:
        db.clear_task_history()
        return {"status": "cleared"}

    @router.get("/chat/history", response_model=list[ChatMessage])
    async def get_chat_history(limit: int = 100) -> list[ChatMessage]:
        return db.list_chat_history(limit=min(max(limit, 1), 200))

    @router.delete("/chat/history")
    async def clear_chat_history() -> dict[str, str]:
        db.clear_chat_history()
        return {"status": "cleared"}

    @router.post("/chat", response_model=ChatResponse)
    async def chat_endpoint(payload: ChatRequest) -> ChatResponse:
        user_msg = ChatMessage(
            id=str(uuid.uuid4()),
            role="user",
            content=payload.message.strip(),
            timestamp=utc_now(),
        )
        db.save_chat_message(user_msg)

        text_lower = user_msg.content.lower()
        prefs = db.get_preferences()
        task_result: TaskResult | None = None

        if any(phrase in text_lower for phrase in ("time", "date", "what day")):
            task_result = registry.execute("system.datetime")
            reply_text = task_result.message
        elif any(phrase in text_lower for phrase in ("system status", "cpu", "ram", "disk", "internet")):
            task_result = registry.execute("system.status")
            res = task_result.data
            reply_text = (
                f"System telemetry: CPU {res.get('cpu_percent')}%, "
                f"RAM {res.get('ram_used_gb')}/{res.get('ram_total_gb')} GB ({res.get('ram_percent')}%), "
                f"Disk free {res.get('disk_free_gb')} GB, "
                f"Internet {'connected' if res.get('internet_connected') else 'offline'}."
            )
        elif not prefs.api_key_configured:
            reply_text = (
                "OpenRouter AI is not configured yet. Add your OpenRouter API key in Settings "
                "to enable natural-language intent understanding. Local system status and predefined "
                "tasks remain available."
            )
        else:
            reply_text = (
                f"AI provider ({prefs.ai_provider} / {prefs.selected_model}) is configured. "
                "Full OpenRouter streaming & intent interpretation will be activated in Phase 2."
            )

        assistant_msg = ChatMessage(
            id=str(uuid.uuid4()),
            role="assistant",
            content=reply_text,
            timestamp=utc_now(),
            task_result=task_result,
            is_error=(task_result is not None and task_result.status == TaskStatus.FAILED),
        )
        db.save_chat_message(assistant_msg)

        return ChatResponse(reply=assistant_msg, orb_state="idle")

    @router.post("/ai/test-connection", response_model=AIConnectionTestResponse)
    async def test_ai_connection() -> AIConnectionTestResponse:
        return await ai_service.test_connection()

    @router.get("/voice/status", response_model=VoiceStatusResponse)
    async def voice_status() -> VoiceStatusResponse:
        available = is_stt_available()
        return VoiceStatusResponse(
            stt_available=available,
            tts_available=True,
            engine="faster-whisper" if available else "unavailable",
        )

    @router.post("/voice/transcribe", response_model=VoiceTranscribeResponse)
    async def transcribe_voice(payload: VoiceTranscribeRequest) -> VoiceTranscribeResponse:
        suffix = ".wav" if "wav" in payload.mime_type else ".webm"
        try:
            text = voice_engine.transcribe_base64(payload.audio_base64, suffix=suffix)
            return VoiceTranscribeResponse(text=text)
        except VoiceUnavailableError as exc:
            raise HTTPException(status_code=501, detail=str(exc)) from exc
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @router.get("/testing/cases", response_model=list[DiagnosticTestCase])
    async def list_diagnostic_cases() -> list[DiagnosticTestCase]:
        return diagnostics.list_cases()

    @router.post("/testing/run/{test_id}", response_model=DiagnosticTestResult)
    async def run_diagnostic_case(test_id: str) -> DiagnosticTestResult:
        try:
            return await diagnostics.run_one(test_id)
        except KeyError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc

    @router.post("/testing/run-all", response_model=list[DiagnosticTestResult])
    async def run_all_diagnostics() -> list[DiagnosticTestResult]:
        return await diagnostics.run_all()

    @router.get("/testing/history", response_model=list[DiagnosticTestResult])
    async def get_diagnostic_history(limit: int = 100) -> list[DiagnosticTestResult]:
        return db.list_test_history(limit=min(max(limit, 1), 200))

    @router.delete("/testing/history")
    async def clear_diagnostic_history() -> dict[str, str]:
        db.clear_test_history()
        return {"status": "cleared"}

    @router.post("/chat/stream")
    async def chat_stream_endpoint(payload: ChatRequest) -> StreamingResponse:
        return StreamingResponse(
            ai_service.stream_response(payload.message),
            media_type="text/event-stream",
            headers={
                "Cache-Control": "no-cache",
                "Connection": "keep-alive",
                "X-Accel-Buffering": "no",
            },
        )

    @router.websocket("/ws")
    async def websocket_endpoint(websocket: WebSocket) -> None:
        await websocket.accept()
        try:
            await websocket.send_json(
                {
                    "type": "connection",
                    "status": "connected",
                    "greeting": DEFAULT_GREETING,
                }
            )
            while True:
                data = await websocket.receive_json()
                if data.get("type") == "ping":
                    await websocket.send_json({"type": "pong"})
        except WebSocketDisconnect:
            return

    return router
