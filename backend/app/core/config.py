from __future__ import annotations

import os
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

APP_NAME = "NOVA"
APP_FULL_NAME = "Non-Obsolete Virtual Assistant"
APP_TAGLINE = "Your Intelligence. Your Control."
APP_VERSION = "1.0.0"
DEFAULT_GREETING = "NOVA online. All systems operational. How can I help you today?"


def default_data_dir() -> Path:
    local_app_data = os.environ.get("LOCALAPPDATA")
    if local_app_data:
        return Path(local_app_data) / "NOVA"
    return Path.home() / ".nova"


def default_approved_directories() -> list[str]:
    home = Path.home()
    candidates = [
        home / "Desktop",
        home / "Documents",
        home / "Downloads",
    ]
    return [str(p.resolve()) for p in candidates if p.exists()]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="NOVA_",
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    host: str = "127.0.0.1"
    port: int = 8765
    data_dir: Path = Field(default_factory=default_data_dir)
    default_model: str = "openai/gpt-4o-mini"
    ai_provider: str = "openrouter"
    openrouter_base_url: str = "https://openrouter.ai/api/v1"
    request_timeout_seconds: float = 30.0

    @property
    def db_path(self) -> Path:
        return self.data_dir / "nova.db"

    @property
    def test_workspace_dir(self) -> Path:
        return self.data_dir / "test_workspace"


settings = Settings()
