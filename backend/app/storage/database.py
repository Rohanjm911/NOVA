from __future__ import annotations

import json
import sqlite3
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from app.core.config import default_approved_directories, settings
from app.core.schemas import (
    AppPreferences,
    ChatMessage,
    DiagnosticTestResult,
    TaskCategory,
    TaskResult,
    TaskStatus,
)
from app.security.credentials import get_api_key_status


class DatabaseManager:
    """Lightweight SQLite persistence for NOVA V1 preferences, task history, and chat history."""

    def __init__(self, db_path: Path | None = None) -> None:
        self.db_path = db_path or settings.db_path
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self.db_path), check_same_thread=False)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_schema(self) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS preferences (
                    key TEXT PRIMARY KEY,
                    value TEXT NOT NULL
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS task_history (
                    execution_id TEXT PRIMARY KEY,
                    task_id TEXT NOT NULL,
                    task_name TEXT NOT NULL,
                    category TEXT NOT NULL,
                    status TEXT NOT NULL,
                    started_at TEXT NOT NULL,
                    completed_at TEXT,
                    message TEXT NOT NULL,
                    data_json TEXT NOT NULL,
                    error TEXT,
                    verified INTEGER NOT NULL DEFAULT 0
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS chat_history (
                    id TEXT PRIMARY KEY,
                    role TEXT NOT NULL,
                    content TEXT NOT NULL,
                    timestamp TEXT NOT NULL,
                    task_result_json TEXT,
                    is_error INTEGER NOT NULL DEFAULT 0
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS test_history (
                    run_id TEXT PRIMARY KEY,
                    test_id TEXT NOT NULL,
                    name TEXT NOT NULL,
                    category TEXT NOT NULL,
                    passed INTEGER NOT NULL,
                    duration_ms INTEGER NOT NULL,
                    message TEXT NOT NULL,
                    error TEXT,
                    executed_at TEXT NOT NULL
                )
                """
            )
            conn.commit()

    def get_preferences(self) -> AppPreferences:
        defaults = AppPreferences(
            ai_provider=settings.ai_provider,
            selected_model=settings.default_model,
            approved_directories=default_approved_directories(),
        )
        with self._connect() as conn:
            rows = conn.execute("SELECT key, value FROM preferences").fetchall()

        stored: dict[str, Any] = {}
        for row in rows:
            try:
                stored[row["key"]] = json.loads(row["value"])
            except json.JSONDecodeError:
                stored[row["key"]] = row["value"]

        provider = stored.get("ai_provider", defaults.ai_provider)
        configured, masked = get_api_key_status(provider)

        return AppPreferences(
            ai_provider=provider,
            selected_model=stored.get("selected_model", defaults.selected_model),
            theme=stored.get("theme", defaults.theme),
            voice_enabled=stored.get("voice_enabled", defaults.voice_enabled),
            speech_speed=stored.get("speech_speed", defaults.speech_speed),
            approved_directories=stored.get("approved_directories", defaults.approved_directories),
            api_key_configured=configured,
            api_key_masked=masked,
        )

    def update_preferences(self, updates: dict[str, Any]) -> AppPreferences:
        with self._connect() as conn:
            for key, value in updates.items():
                if value is None:
                    continue
                conn.execute(
                    """
                    INSERT INTO preferences (key, value)
                    VALUES (?, ?)
                    ON CONFLICT(key) DO UPDATE SET value = excluded.value
                    """,
                    (key, json.dumps(value)),
                )
            conn.commit()
        return self.get_preferences()

    def save_task_result(self, result: TaskResult) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO task_history (
                    execution_id, task_id, task_name, category, status,
                    started_at, completed_at, message, data_json, error, verified
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(execution_id) DO UPDATE SET
                    status = excluded.status,
                    completed_at = excluded.completed_at,
                    message = excluded.message,
                    data_json = excluded.data_json,
                    error = excluded.error,
                    verified = excluded.verified
                """,
                (
                    result.execution_id,
                    result.task_id,
                    result.task_name,
                    result.category.value,
                    result.status.value,
                    result.started_at.isoformat(),
                    result.completed_at.isoformat() if result.completed_at else None,
                    result.message,
                    json.dumps(result.data),
                    result.error,
                    1 if result.verified else 0,
                ),
            )
            conn.commit()

    def list_task_history(self, limit: int = 50) -> list[TaskResult]:
        with self._connect() as conn:
            rows = conn.execute(
                """
                SELECT * FROM task_history
                ORDER BY started_at DESC
                LIMIT ?
                """,
                (limit,),
            ).fetchall()

        results: list[TaskResult] = []
        for row in rows:
            results.append(
                TaskResult(
                    execution_id=row["execution_id"],
                    task_id=row["task_id"],
                    task_name=row["task_name"],
                    category=TaskCategory(row["category"]),
                    status=TaskStatus(row["status"]),
                    started_at=datetime.fromisoformat(row["started_at"]),
                    completed_at=(
                        datetime.fromisoformat(row["completed_at"])
                        if row["completed_at"]
                        else None
                    ),
                    message=row["message"],
                    data=json.loads(row["data_json"]),
                    error=row["error"],
                    verified=bool(row["verified"]),
                )
            )
        return results

    def clear_task_history(self) -> None:
        with self._connect() as conn:
            conn.execute("DELETE FROM task_history")
            conn.commit()

    def save_chat_message(self, msg: ChatMessage) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO chat_history (id, role, content, timestamp, task_result_json, is_error)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    msg.id,
                    msg.role,
                    msg.content,
                    msg.timestamp.isoformat(),
                    msg.task_result.model_dump_json() if msg.task_result else None,
                    1 if msg.is_error else 0,
                ),
            )
            conn.commit()

    def list_chat_history(self, limit: int = 100) -> list[ChatMessage]:
        with self._connect() as conn:
            rows = conn.execute(
                """
                SELECT * FROM chat_history
                ORDER BY timestamp ASC
                LIMIT ?
                """,
                (limit,),
            ).fetchall()

        messages: list[ChatMessage] = []
        for row in rows:
            task_result = None
            if row["task_result_json"]:
                task_result = TaskResult.model_validate_json(row["task_result_json"])
            messages.append(
                ChatMessage(
                    id=row["id"],
                    role=row["role"],
                    content=row["content"],
                    timestamp=datetime.fromisoformat(row["timestamp"]),
                    task_result=task_result,
                    is_error=bool(row["is_error"]),
                )
            )
        return messages

    def clear_chat_history(self) -> None:
        with self._connect() as conn:
            conn.execute("DELETE FROM chat_history")
            conn.commit()

    def save_test_result(self, result: DiagnosticTestResult) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO test_history (
                    run_id, test_id, name, category, passed,
                    duration_ms, message, error, executed_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    result.run_id,
                    result.test_id,
                    result.name,
                    result.category,
                    1 if result.passed else 0,
                    result.duration_ms,
                    result.message,
                    result.error,
                    result.executed_at.isoformat(),
                ),
            )
            conn.commit()

    def list_test_history(self, limit: int = 100) -> list[DiagnosticTestResult]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM test_history ORDER BY executed_at DESC LIMIT ?",
                (limit,),
            ).fetchall()

        return [
            DiagnosticTestResult(
                run_id=row["run_id"],
                test_id=row["test_id"],
                name=row["name"],
                category=row["category"],
                passed=bool(row["passed"]),
                duration_ms=row["duration_ms"],
                message=row["message"],
                error=row["error"],
                executed_at=datetime.fromisoformat(row["executed_at"]),
            )
            for row in rows
        ]

    def clear_test_history(self) -> None:
        with self._connect() as conn:
            conn.execute("DELETE FROM test_history")
            conn.commit()


def utc_now() -> datetime:
    return datetime.now(UTC)
