from __future__ import annotations

import shutil
import time
import uuid
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from pathlib import Path

from app.ai.service import AIService
from app.automation.apps import APPROVED_APPS, resolve_app_executable
from app.core.schemas import (
    DiagnosticTestCase,
    DiagnosticTestResult,
    StructuredTaskRequest,
    TaskStatus,
)
from app.storage.database import DatabaseManager, utc_now
from app.tasks.registry import TaskRegistry


@dataclass
class RegisteredDiagnostic:
    test_id: str
    name: str
    category: str
    description: str
    fn: Callable[[], Awaitable[str]]


class DiagnosticRunner:
    """Runs predefined V1 verification tests against the real TaskRegistry inside a dedicated test workspace."""

    def __init__(self, db: DatabaseManager, registry: TaskRegistry, ai_service: AIService) -> None:
        self.db = db
        self.registry = registry
        self.ai_service = ai_service
        self.test_workspace = db.db_path.parent / "test_workspace"
        self._cases: dict[str, RegisteredDiagnostic] = {}
        self._register_cases()

    def _prepare_isolated_file_registry(self) -> tuple[TaskRegistry, Path]:
        if self.test_workspace.exists():
            shutil.rmtree(self.test_workspace, ignore_errors=True)
        self.test_workspace.mkdir(parents=True, exist_ok=True)
        dest_dir = self.test_workspace / "copy_target"
        dest_dir.mkdir(exist_ok=True)

        iso_db = DatabaseManager(self.test_workspace / "diag.db")
        iso_db.update_preferences({"approved_directories": [str(self.test_workspace)]})
        return TaskRegistry(iso_db), dest_dir

    def list_cases(self) -> list[DiagnosticTestCase]:
        return [
            DiagnosticTestCase(
                test_id=c.test_id,
                name=c.name,
                category=c.category,
                description=c.description,
            )
            for c in self._cases.values()
        ]

    async def run_one(self, test_id: str) -> DiagnosticTestResult:
        case = self._cases.get(test_id)
        if not case:
            raise KeyError(f"Unknown diagnostic test '{test_id}'.")

        start = time.perf_counter()
        passed = False
        message = ""
        error: str | None = None
        try:
            message = await case.fn()
            passed = True
        except Exception as exc:  # noqa: BLE001
            error = str(exc)
            message = f"Failed: {exc}"

        duration_ms = int((time.perf_counter() - start) * 1000)
        result = DiagnosticTestResult(
            run_id=str(uuid.uuid4()),
            test_id=case.test_id,
            name=case.name,
            category=case.category,
            passed=passed,
            duration_ms=duration_ms,
            message=message,
            error=error,
            executed_at=utc_now(),
        )
        self.db.save_test_result(result)
        return result

    async def run_all(self) -> list[DiagnosticTestResult]:
        results: list[DiagnosticTestResult] = []
        for test_id in self._cases:
            results.append(await self.run_one(test_id))
        return results

    def _register_cases(self) -> None:
        # Application tests (check availability & allowlist via real specs without spawning disruptive windows)
        for app_id, label in [
            ("notepad", "Application: Notepad"),
            ("calculator", "Application: Calculator"),
            ("explorer", "Application: File Explorer"),
            ("edge", "Application: Browser (Edge)"),
        ]:
            async def _check_app(target: str = app_id) -> str:
                spec = APPROVED_APPS[target]
                exe = resolve_app_executable(spec)
                if not exe:
                    raise FileNotFoundError(f"{spec.display_name} executable not found.")
                return f"{spec.display_name} detected at {exe}."

            self._cases[f"diag.app.{app_id}"] = RegisteredDiagnostic(
                test_id=f"diag.app.{app_id}",
                name=label,
                category="application",
                description=f"Verify {APPROVED_APPS[app_id].display_name} is available and allowlisted.",
                fn=_check_app,
            )

        # File tests (exercising real TaskRegistry inside dedicated test_workspace)
        async def _file_suite() -> str:
            reg, dest_dir = self._prepare_isolated_file_registry()
            ws = str(self.test_workspace)

            r1 = reg.execute("file.create_folder", {"folder_name": "nova_diag", "directory": ws})
            assert r1.status == TaskStatus.COMPLETED, r1.message

            r2 = reg.execute("file.create_file", {"filename": "diag.txt", "directory": ws})
            assert r2.status == TaskStatus.COMPLETED, r2.message

            r3 = reg.execute(
                "file.write_file",
                {"filename": "diag.txt", "content": "NOVA V1 Diagnostic", "directory": ws},
                confirmed=True,
            )
            assert r3.status == TaskStatus.COMPLETED, r3.message

            r4 = reg.execute("file.read_file", {"filename": "diag.txt", "directory": ws})
            assert r4.status == TaskStatus.COMPLETED and r4.data["content"] == "NOVA V1 Diagnostic"

            r5 = reg.execute(
                "file.rename_file",
                {"source": "diag.txt", "new_name": "diag_renamed.txt", "directory": ws},
            )
            assert r5.status == TaskStatus.COMPLETED, r5.message

            r6 = reg.execute(
                "file.copy_file",
                {
                    "source": "diag_renamed.txt",
                    "source_directory": ws,
                    "destination_directory": str(dest_dir),
                },
            )
            assert r6.status == TaskStatus.COMPLETED, r6.message

            r7 = reg.execute(
                "file.search_files", {"query": "diag_renamed", "directory": str(dest_dir)}
            )
            assert r7.status == TaskStatus.COMPLETED and r7.data["count"] == 1
            return "All 7 file operations passed in isolated test_workspace."

        self._cases["diag.file.lifecycle"] = RegisteredDiagnostic(
            test_id="diag.file.lifecycle",
            name="File Operations Lifecycle",
            category="file",
            description="Create folder, create/write/read/rename/copy/search text file in dedicated test workspace.",
            fn=_file_suite,
        )

        # Browser tests
        async def _browser_check() -> str:
            task = self.registry.get_task("browser.open_site")
            assert task is not None
            bad = self.registry.execute("browser.open_site", {"site": "invalid-site"})
            assert bad.status == TaskStatus.FAILED
            return "Browser workflow tasks registered and URL/site validation verified."

        self._cases["diag.browser.validation"] = RegisteredDiagnostic(
            test_id="diag.browser.validation",
            name="Browser Workflow Validation",
            category="browser",
            description="Verify Playwright browser tasks are registered and reject invalid targets.",
            fn=_browser_check,
        )

        # AI tests
        async def _ai_schema_and_rejection() -> str:
            req = StructuredTaskRequest(
                task_id="system.datetime",
                task_name="Current Date & Time",
                parameters={},
            )
            assert req.task_id == "system.datetime"
            unknown = self.registry.execute("arbitrary.powershell", {"cmd": "dir"})
            assert unknown.status == TaskStatus.FAILED and unknown.error == "UNKNOWN_TASK_ID"
            missing = self.registry.execute("file.create_folder", {})
            assert missing.status == TaskStatus.FAILED and missing.error == "MISSING_PARAMETERS"
            return "Structured task schema, unknown task rejection, and missing parameter checks passed."

        self._cases["diag.ai.validation"] = RegisteredDiagnostic(
            test_id="diag.ai.validation",
            name="AI Schema & Safety Validation",
            category="ai",
            description="Verify Pydantic task schema, unknown task rejection, and missing parameter handling.",
            fn=_ai_schema_and_rejection,
        )

        async def _ai_connectivity() -> str:
            res = await self.ai_service.test_connection()
            if not res.ok:
                raise RuntimeError(res.message)
            return res.message

        self._cases["diag.ai.connectivity"] = RegisteredDiagnostic(
            test_id="diag.ai.connectivity",
            name="OpenRouter API Connectivity",
            category="ai",
            description="Verify live OpenRouter API key and model connectivity.",
            fn=_ai_connectivity,
        )
