from __future__ import annotations

from abc import ABC, abstractmethod
from collections.abc import AsyncIterator
from typing import Literal

from pydantic import BaseModel, Field

from app.core.schemas import StructuredTaskRequest, TaskMetadata, TokenUsage


class AIProviderError(RuntimeError):
    """Raised when an AI provider call fails."""


class AIInterpretation(BaseModel):
    intent_type: Literal["task", "chat", "unsupported", "clarification"]
    task_request: StructuredTaskRequest | None = None
    missing_parameters: list[str] = Field(default_factory=list)
    reply: str = Field(..., min_length=1)


class AIStreamChunk(BaseModel):
    delta: str = ""
    done: bool = False
    usage: TokenUsage | None = None


class BaseAIProvider(ABC):
    """Provider abstraction for NOVA AI backends (OpenRouter, future Ollama, etc.)."""

    @abstractmethod
    async def test_connection(self, model: str) -> tuple[bool, int | None, str]:
        """Verify provider connectivity and credentials."""

    @abstractmethod
    async def interpret_intent(
        self,
        user_message: str,
        registered_tasks: list[TaskMetadata],
        model: str,
        history: list[dict[str, str]] | None = None,
    ) -> tuple[AIInterpretation, TokenUsage | None]:
        """Interpret natural language into a validated structured task or conversational intent."""

    @abstractmethod
    async def stream_chat(
        self,
        messages: list[dict[str, str]],
        model: str,
    ) -> AsyncIterator[AIStreamChunk]:
        """Stream conversational tokens from the AI provider."""
        yield AIStreamChunk(done=True)
