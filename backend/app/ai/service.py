from __future__ import annotations

import json
import uuid
from collections.abc import AsyncIterator

from app.ai.base import AIProviderError, BaseAIProvider
from app.ai.openrouter import OpenRouterProvider
from app.core.schemas import (
    AIConnectionTestResponse,
    ChatMessage,
    TaskResult,
    TaskStatus,
    TokenUsage,
)
from app.security.credentials import get_api_key
from app.storage.database import DatabaseManager, utc_now
from app.tasks.registry import TaskRegistry


class AIService:
    """Coordinates natural-language intent interpretation, task routing, and streaming."""

    def __init__(self, db: DatabaseManager, registry: TaskRegistry) -> None:
        self.db = db
        self.registry = registry

    def _get_provider(self, provider_name: str) -> BaseAIProvider | None:
        if provider_name == "openrouter":
            api_key = get_api_key("openrouter")
            if not api_key:
                return None
            return OpenRouterProvider(api_key=api_key)
        return None

    async def test_connection(self) -> AIConnectionTestResponse:
        prefs = self.db.get_preferences()
        provider = self._get_provider(prefs.ai_provider)
        if not provider:
            return AIConnectionTestResponse(
                ok=False,
                provider=prefs.ai_provider,
                model=prefs.selected_model,
                message="No OpenRouter API key is configured. Add one in Settings first.",
            )
        ok, latency_ms, message = await provider.test_connection(prefs.selected_model)
        return AIConnectionTestResponse(
            ok=ok,
            provider=prefs.ai_provider,
            model=prefs.selected_model,
            latency_ms=latency_ms,
            message=message,
        )

    def _try_local_shortcut(self, message: str) -> tuple[str, TaskResult] | None:
        text_lower = message.lower()
        if any(phrase in text_lower for phrase in ("what time", "current time", "what day", "today's date")):
            result = self.registry.execute("system.datetime")
            return result.message, result
        if any(phrase in text_lower for phrase in ("system status", "cpu usage", "ram usage", "disk space")):
            result = self.registry.execute("system.status")
            res = result.data
            summary = (
                f"System telemetry: CPU {res.get('cpu_percent')}%, "
                f"RAM {res.get('ram_used_gb')}/{res.get('ram_total_gb')} GB ({res.get('ram_percent')}%), "
                f"Disk free {res.get('disk_free_gb')} GB, "
                f"Internet {'connected' if res.get('internet_connected') else 'offline'}."
            )
            return summary, result
        return None

    async def stream_response(self, user_text: str) -> AsyncIterator[str]:
        """Yields Server-Sent Events (SSE) for NOVA chat + structured task execution."""

        def sse(event: str, payload: dict) -> str:
            return f"event: {event}\ndata: {json.dumps(payload)}\n\n"

        user_msg = ChatMessage(
            id=str(uuid.uuid4()),
            role="user",
            content=user_text.strip(),
            timestamp=utc_now(),
        )
        self.db.save_chat_message(user_msg)

        prefs = self.db.get_preferences()
        provider = self._get_provider(prefs.ai_provider)

        # If AI is not configured, still allow local predefined tasks to work
        if not provider:
            local = self._try_local_shortcut(user_msg.content)
            if local:
                reply_text, task_result = local
                assistant_msg = ChatMessage(
                    id=str(uuid.uuid4()),
                    role="assistant",
                    content=reply_text,
                    timestamp=utc_now(),
                    task_result=task_result,
                )
                self.db.save_chat_message(assistant_msg)
                yield sse("done", {"message": assistant_msg.model_dump(mode="json"), "orb_state": "idle"})
                return

            assistant_msg = ChatMessage(
                id=str(uuid.uuid4()),
                role="assistant",
                content=(
                    "OpenRouter AI is not configured yet. Add your OpenRouter API key in Settings "
                    "for natural-language understanding. Local system status and time tasks remain available."
                ),
                timestamp=utc_now(),
            )
            self.db.save_chat_message(assistant_msg)
            yield sse("done", {"message": assistant_msg.model_dump(mode="json"), "orb_state": "idle"})
            return

        # Step 1: Interpret intent into structured Pydantic schema
        yield sse("status", {"orb_state": "thinking", "stage": "understanding"})
        history = [
            {"role": m.role, "content": m.content}
            for m in self.db.list_chat_history(limit=10)
            if m.id != user_msg.id
        ]

        try:
            interpretation, usage = await provider.interpret_intent(
                user_message=user_msg.content,
                registered_tasks=self.registry.list_tasks(),
                model=prefs.selected_model,
                history=history,
            )
        except AIProviderError as exc:
            # Graceful fallback to local predefined task if AI connectivity fails
            local = self._try_local_shortcut(user_msg.content)
            if local:
                reply_text, task_result = local
                assistant_msg = ChatMessage(
                    id=str(uuid.uuid4()),
                    role="assistant",
                    content=f"{reply_text}\n\n_(Note: OpenRouter was unreachable: {exc})_",
                    timestamp=utc_now(),
                    task_result=task_result,
                )
                self.db.save_chat_message(assistant_msg)
                yield sse("done", {"message": assistant_msg.model_dump(mode="json"), "orb_state": "idle"})
                return

            assistant_msg = ChatMessage(
                id=str(uuid.uuid4()),
                role="assistant",
                content=f"AI service unavailable: {exc}",
                timestamp=utc_now(),
                is_error=True,
            )
            self.db.save_chat_message(assistant_msg)
            yield sse("done", {"message": assistant_msg.model_dump(mode="json"), "orb_state": "error"})
            return

        # Step 2: Handle task vs unsupported vs clarification vs chat
        if interpretation.intent_type == "task" and interpretation.task_request:
            req = interpretation.task_request
            yield sse("status", {"orb_state": "executing", "stage": "executing", "task_id": req.task_id})

            registered = self.registry.get_task(req.task_id)
            if not registered:
                assistant_msg = ChatMessage(
                    id=str(uuid.uuid4()),
                    role="assistant",
                    content=f"Rejected unknown task '{req.task_id}'. Only registered V1 tasks may execute.",
                    timestamp=utc_now(),
                    usage=usage,
                    is_error=True,
                )
                self.db.save_chat_message(assistant_msg)
                yield sse("done", {"message": assistant_msg.model_dump(mode="json"), "orb_state": "error"})
                return

            task_result = self.registry.execute(
                task_id=req.task_id,
                parameters=req.parameters,
                confirmed=not registered.confirmation_required,
            )
            reply_text = (
                task_result.message
                if task_result.status == TaskStatus.COMPLETED
                else f"Task '{registered.name}' did not complete: {task_result.message}"
            )
            assistant_msg = ChatMessage(
                id=str(uuid.uuid4()),
                role="assistant",
                content=reply_text,
                timestamp=utc_now(),
                task_result=task_result,
                usage=usage,
                is_error=task_result.status == TaskStatus.FAILED,
            )
            self.db.save_chat_message(assistant_msg)
            yield sse(
                "done",
                {
                    "message": assistant_msg.model_dump(mode="json"),
                    "orb_state": "error" if task_result.status == TaskStatus.FAILED else "idle",
                },
            )
            return

        if interpretation.intent_type in {"unsupported", "clarification"}:
            assistant_msg = ChatMessage(
                id=str(uuid.uuid4()),
                role="assistant",
                content=interpretation.reply,
                timestamp=utc_now(),
                usage=usage,
            )
            self.db.save_chat_message(assistant_msg)
            yield sse("done", {"message": assistant_msg.model_dump(mode="json"), "orb_state": "idle"})
            return

        # Step 3: Conversational streaming response
        yield sse("status", {"orb_state": "speaking", "stage": "streaming"})
        accumulated = ""
        stream_usage: TokenUsage | None = usage
        try:
            async for chunk in provider.stream_chat(
                messages=[*history, {"role": "user", "content": user_msg.content}],
                model=prefs.selected_model,
            ):
                if chunk.delta:
                    accumulated += chunk.delta
                    yield sse("delta", {"delta": chunk.delta})
                if chunk.usage:
                    stream_usage = chunk.usage
        except AIProviderError as exc:
            assistant_msg = ChatMessage(
                id=str(uuid.uuid4()),
                role="assistant",
                content=accumulated or f"AI streaming failed: {exc}",
                timestamp=utc_now(),
                is_error=True,
            )
            self.db.save_chat_message(assistant_msg)
            yield sse("done", {"message": assistant_msg.model_dump(mode="json"), "orb_state": "error"})
            return

        final_text = accumulated.strip() or interpretation.reply
        assistant_msg = ChatMessage(
            id=str(uuid.uuid4()),
            role="assistant",
            content=final_text,
            timestamp=utc_now(),
            usage=stream_usage,
        )
        self.db.save_chat_message(assistant_msg)
        yield sse("done", {"message": assistant_msg.model_dump(mode="json"), "orb_state": "idle"})
