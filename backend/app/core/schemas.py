from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Any

from pydantic import BaseModel, Field


class TaskStatus(str, Enum):
    RECEIVED = "received"
    UNDERSTANDING = "understanding"
    VALIDATING = "validating"
    WAITING_FOR_CONFIRMATION = "waiting_for_confirmation"
    EXECUTING = "executing"
    VERIFYING = "verifying"
    COMPLETED = "completed"
    FAILED = "failed"
    CANCELLED = "cancelled"


class RiskLevel(str, Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"


class TaskCategory(str, Enum):
    APPLICATION = "application"
    FILE = "file"
    BROWSER = "browser"
    SYSTEM = "system"


class HealthResponse(BaseModel):
    status: str
    app_name: str
    full_name: str
    version: str
    greeting: str
    timestamp: datetime


class SystemResources(BaseModel):
    local_time: str
    cpu_percent: float
    ram_used_gb: float
    ram_total_gb: float
    ram_percent: float
    disk_free_gb: float
    disk_total_gb: float
    disk_percent: float
    os_info: str
    internet_connected: bool


class SystemStatusResponse(BaseModel):
    backend_online: bool = True
    ai_configured: bool = False
    ai_provider: str = "openrouter"
    selected_model: str
    voice_available: bool = False
    browser_available: bool = False
    resources: SystemResources


class StructuredTaskRequest(BaseModel):
    task_id: str = Field(..., min_length=1, max_length=100)
    task_name: str = Field(..., min_length=1, max_length=150)
    parameters: dict[str, Any] = Field(default_factory=dict)
    risk_level: RiskLevel = RiskLevel.LOW
    confirmation_required: bool = False


class TaskExecutionRequest(BaseModel):
    task_id: str = Field(..., min_length=1, max_length=100)
    parameters: dict[str, Any] = Field(default_factory=dict)
    confirmed: bool = False


class TaskMetadata(BaseModel):
    task_id: str
    name: str
    description: str
    category: TaskCategory
    risk_level: RiskLevel
    confirmation_required: bool
    required_parameters: list[str] = Field(default_factory=list)
    optional_parameters: list[str] = Field(default_factory=list)


class TaskResult(BaseModel):
    execution_id: str
    task_id: str
    task_name: str
    category: TaskCategory
    status: TaskStatus
    started_at: datetime
    completed_at: datetime | None = None
    message: str
    data: dict[str, Any] = Field(default_factory=dict)
    error: str | None = None
    verified: bool = False


class AppPreferences(BaseModel):
    ai_provider: str = "openrouter"
    selected_model: str = "openai/gpt-4o-mini"
    theme: str = "obsidian"
    voice_enabled: bool = False
    speech_speed: float = Field(default=1.0, ge=0.5, le=2.0)
    approved_directories: list[str] = Field(default_factory=list)
    api_key_configured: bool = False
    api_key_masked: str | None = None


class PreferencesUpdateRequest(BaseModel):
    ai_provider: str | None = None
    selected_model: str | None = None
    theme: str | None = None
    voice_enabled: bool | None = None
    speech_speed: float | None = Field(default=None, ge=0.5, le=2.0)
    approved_directories: list[str] | None = None


class ApiKeyUpdateRequest(BaseModel):
    provider: str = "openrouter"
    api_key: str = Field(..., min_length=8, max_length=512)


class ApiKeyStatusResponse(BaseModel):
    provider: str
    configured: bool
    masked_key: str | None = None


class TokenUsage(BaseModel):
    prompt_tokens: int = 0
    completion_tokens: int = 0
    total_tokens: int = 0


class AIConnectionTestResponse(BaseModel):
    ok: bool
    provider: str
    model: str
    latency_ms: int | None = None
    message: str


class ChatMessage(BaseModel):
    id: str
    role: str
    content: str
    timestamp: datetime
    task_result: TaskResult | None = None
    usage: TokenUsage | None = None
    is_error: bool = False


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=4000)


class ChatResponse(BaseModel):
    reply: ChatMessage
    orb_state: str = "idle"


class VoiceTranscribeRequest(BaseModel):
    audio_base64: str = Field(..., min_length=4)
    mime_type: str = "audio/webm"


class VoiceTranscribeResponse(BaseModel):
    text: str


class VoiceStatusResponse(BaseModel):
    stt_available: bool
    tts_available: bool = True
    engine: str


class DiagnosticTestCase(BaseModel):
    test_id: str
    name: str
    category: str
    description: str


class DiagnosticTestResult(BaseModel):
    run_id: str
    test_id: str
    name: str
    category: str
    passed: bool
    duration_ms: int
    message: str
    error: str | None = None
    executed_at: datetime
