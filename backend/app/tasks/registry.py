from __future__ import annotations

import platform
import socket
import uuid
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any

import psutil

from app.automation.apps import launch_approved_app, verify_app_launch
from app.automation.files import (
    ConfirmationRequiredError,
    copy_file,
    create_folder,
    create_text_file,
    get_file_metadata,
    list_directory,
    read_text_file,
    rename_file,
    search_files,
    write_text_file,
)
from app.browser.workflow import BrowserWorkflowManager
from app.core.schemas import (
    RiskLevel,
    SystemResources,
    TaskCategory,
    TaskMetadata,
    TaskResult,
    TaskStatus,
)
from app.storage.database import DatabaseManager, utc_now

TaskExecutorFn = Callable[[dict[str, Any]], dict[str, Any]]
TaskVerifierFn = Callable[[dict[str, Any], dict[str, Any]], bool]


@dataclass
class RegisteredTask:
    task_id: str
    name: str
    description: str
    category: TaskCategory
    risk_level: RiskLevel
    confirmation_required: bool
    required_parameters: list[str] = field(default_factory=list)
    optional_parameters: list[str] = field(default_factory=list)
    executor: TaskExecutorFn | None = None
    verifier: TaskVerifierFn | None = None

    def to_metadata(self) -> TaskMetadata:
        return TaskMetadata(
            task_id=self.task_id,
            name=self.name,
            description=self.description,
            category=self.category,
            risk_level=self.risk_level,
            confirmation_required=self.confirmation_required,
            required_parameters=self.required_parameters,
            optional_parameters=self.optional_parameters,
        )


def check_internet_connectivity(timeout: float = 1.5) -> bool:
    try:
        with socket.create_connection(("1.1.1.1", 443), timeout=timeout):
            return True
    except OSError:
        return False


def collect_system_resources() -> SystemResources:
    vm = psutil.virtual_memory()
    disk = psutil.disk_usage("C:\\" if platform.system() == "Windows" else "/")
    return SystemResources(
        local_time=datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        cpu_percent=round(psutil.cpu_percent(interval=0.1), 1),
        ram_used_gb=round(vm.used / (1024**3), 2),
        ram_total_gb=round(vm.total / (1024**3), 2),
        ram_percent=round(vm.percent, 1),
        disk_free_gb=round(disk.free / (1024**3), 2),
        disk_total_gb=round(disk.total / (1024**3), 2),
        disk_percent=round(disk.percent, 1),
        os_info=f"{platform.system()} {platform.release()} ({platform.machine()})",
        internet_connected=check_internet_connectivity(),
    )


class TaskRegistry:
    """Centralized allowlisted registry for all NOVA V1 tasks."""

    def __init__(self, db: DatabaseManager) -> None:
        self.db = db
        self.browser = BrowserWorkflowManager()
        self._tasks: dict[str, RegisteredTask] = {}
        self._register_default_system_tasks()
        self._register_application_tasks()
        self._register_file_tasks()
        self._register_browser_tasks()

    def register(self, task: RegisteredTask) -> None:
        self._tasks[task.task_id] = task

    def list_tasks(self) -> list[TaskMetadata]:
        return [task.to_metadata() for task in self._tasks.values()]

    def get_task(self, task_id: str) -> RegisteredTask | None:
        return self._tasks.get(task_id)

    def execute(
        self,
        task_id: str,
        parameters: dict[str, Any] | None = None,
        confirmed: bool = False,
    ) -> TaskResult:
        params = parameters or {}
        started_at = utc_now()
        execution_id = str(uuid.uuid4())

        task = self.get_task(task_id)
        if not task or not task.executor:
            result = TaskResult(
                execution_id=execution_id,
                task_id=task_id,
                task_name=task_id,
                category=TaskCategory.SYSTEM,
                status=TaskStatus.FAILED,
                started_at=started_at,
                completed_at=utc_now(),
                message=f"Task '{task_id}' is not registered in NOVA V1.",
                error="UNKNOWN_TASK_ID",
                verified=False,
            )
            self.db.save_task_result(result)
            return result

        missing = [p for p in task.required_parameters if p not in params or params[p] in (None, "")]
        if missing:
            result = TaskResult(
                execution_id=execution_id,
                task_id=task.task_id,
                task_name=task.name,
                category=task.category,
                status=TaskStatus.FAILED,
                started_at=started_at,
                completed_at=utc_now(),
                message=f"Missing required parameter(s): {', '.join(missing)}.",
                error="MISSING_PARAMETERS",
                verified=False,
            )
            self.db.save_task_result(result)
            return result

        if task.confirmation_required and not confirmed:
            result = TaskResult(
                execution_id=execution_id,
                task_id=task.task_id,
                task_name=task.name,
                category=task.category,
                status=TaskStatus.WAITING_FOR_CONFIRMATION,
                started_at=started_at,
                message=f"Confirmation required before executing '{task.name}'.",
                data={"parameters": params},
                verified=False,
            )
            self.db.save_task_result(result)
            return result

        try:
            exec_params = {**params, "_confirmed": confirmed}
            output = task.executor(exec_params)
            verified = True
            if task.verifier:
                verified = task.verifier(params, output)
            result = TaskResult(
                execution_id=execution_id,
                task_id=task.task_id,
                task_name=task.name,
                category=task.category,
                status=TaskStatus.COMPLETED if verified else TaskStatus.FAILED,
                started_at=started_at,
                completed_at=utc_now(),
                message=output.get("summary", f"{task.name} completed."),
                data=output,
                verified=verified,
                error=None if verified else "VERIFICATION_FAILED",
            )
        except ConfirmationRequiredError as exc:
            result = TaskResult(
                execution_id=execution_id,
                task_id=task.task_id,
                task_name=task.name,
                category=task.category,
                status=TaskStatus.WAITING_FOR_CONFIRMATION,
                started_at=started_at,
                message=str(exc),
                data={"parameters": params},
                verified=False,
            )
        except Exception as exc:  # noqa: BLE001
            result = TaskResult(
                execution_id=execution_id,
                task_id=task.task_id,
                task_name=task.name,
                category=task.category,
                status=TaskStatus.FAILED,
                started_at=started_at,
                completed_at=utc_now(),
                message=f"{task.name} failed: {exc}",
                error=str(exc),
                verified=False,
            )

        self.db.save_task_result(result)
        return result

    def _register_default_system_tasks(self) -> None:
        self.register(
            RegisteredTask(
                task_id="system.datetime",
                name="Current Date & Time",
                description="Read the current local date and time.",
                category=TaskCategory.SYSTEM,
                risk_level=RiskLevel.LOW,
                confirmation_required=False,
                executor=lambda _params: {
                    "local_time": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
                    "summary": f"Current local time is {datetime.now().strftime('%A, %B %d, %Y at %I:%M %p')}.",
                },
                verifier=lambda _params, out: bool(out.get("local_time")),
            )
        )
        self.register(
            RegisteredTask(
                task_id="system.status",
                name="System Resource Status",
                description="Read CPU, RAM, disk space, OS info, and internet connectivity.",
                category=TaskCategory.SYSTEM,
                risk_level=RiskLevel.LOW,
                confirmation_required=False,
                executor=lambda _params: {
                    **collect_system_resources().model_dump(),
                    "summary": "System resource snapshot collected successfully.",
                },
                verifier=lambda _params, out: "cpu_percent" in out and "ram_percent" in out,
            )
        )

    def _register_application_tasks(self) -> None:
        for app_id, name, desc in [
            ("notepad", "Open Notepad", "Launch Windows Notepad."),
            ("calculator", "Open Calculator", "Launch Windows Calculator."),
            ("explorer", "Open File Explorer", "Launch Windows File Explorer."),
            ("chrome", "Open Google Chrome", "Launch Google Chrome if installed."),
            ("edge", "Open Microsoft Edge", "Launch Microsoft Edge if installed."),
        ]:
            self.register(
                RegisteredTask(
                    task_id=f"app.open_{app_id}",
                    name=name,
                    description=desc,
                    category=TaskCategory.APPLICATION,
                    risk_level=RiskLevel.LOW,
                    confirmation_required=False,
                    executor=lambda _params, target=app_id: launch_approved_app(target),
                    verifier=verify_app_launch,
                )
            )

        self.register(
            RegisteredTask(
                task_id="app.launch",
                name="Launch Approved Application",
                description="Launch a supported application using an approved app_id (notepad, calculator, explorer, chrome, edge).",
                category=TaskCategory.APPLICATION,
                risk_level=RiskLevel.LOW,
                confirmation_required=False,
                required_parameters=["app_id"],
                executor=lambda params: launch_approved_app(str(params["app_id"])),
                verifier=verify_app_launch,
            )
        )

    def _register_file_tasks(self) -> None:
        def approved_dirs() -> list[str]:
            return self.db.get_preferences().approved_directories

        self.register(
            RegisteredTask(
                task_id="file.create_folder",
                name="Create Folder",
                description="Create a folder inside an approved directory.",
                category=TaskCategory.FILE,
                risk_level=RiskLevel.LOW,
                confirmation_required=False,
                required_parameters=["folder_name"],
                optional_parameters=["directory"],
                executor=lambda p: create_folder(
                    str(p["folder_name"]), p.get("directory"), approved_dirs()
                ),
                verifier=lambda _p, out: bool(out.get("path")),
            )
        )
        self.register(
            RegisteredTask(
                task_id="file.create_file",
                name="Create Text File",
                description="Create a new text file inside an approved directory.",
                category=TaskCategory.FILE,
                risk_level=RiskLevel.LOW,
                confirmation_required=False,
                required_parameters=["filename"],
                optional_parameters=["directory", "content"],
                executor=lambda p: create_text_file(
                    str(p["filename"]),
                    p.get("directory"),
                    approved_dirs(),
                    content=str(p.get("content", "")),
                    confirmed=bool(p.get("_confirmed", False)),
                ),
                verifier=lambda _p, out: bool(out.get("path")),
            )
        )
        self.register(
            RegisteredTask(
                task_id="file.write_file",
                name="Write Text File",
                description="Write text content to a file inside an approved directory.",
                category=TaskCategory.FILE,
                risk_level=RiskLevel.MEDIUM,
                confirmation_required=False,
                required_parameters=["filename", "content"],
                optional_parameters=["directory"],
                executor=lambda p: write_text_file(
                    str(p["filename"]),
                    str(p["content"]),
                    p.get("directory"),
                    approved_dirs(),
                    confirmed=bool(p.get("_confirmed", False)),
                ),
                verifier=lambda _p, out: bool(out.get("path")),
            )
        )
        self.register(
            RegisteredTask(
                task_id="file.read_file",
                name="Read Text File",
                description="Read text content from a file inside an approved directory.",
                category=TaskCategory.FILE,
                risk_level=RiskLevel.LOW,
                confirmation_required=False,
                required_parameters=["filename"],
                optional_parameters=["directory"],
                executor=lambda p: read_text_file(
                    str(p["filename"]), p.get("directory"), approved_dirs()
                ),
                verifier=lambda _p, out: "content" in out,
            )
        )
        self.register(
            RegisteredTask(
                task_id="file.rename_file",
                name="Rename File",
                description="Rename a file inside an approved directory.",
                category=TaskCategory.FILE,
                risk_level=RiskLevel.MEDIUM,
                confirmation_required=False,
                required_parameters=["source", "new_name"],
                optional_parameters=["directory"],
                executor=lambda p: rename_file(
                    str(p["source"]),
                    str(p["new_name"]),
                    p.get("directory"),
                    approved_dirs(),
                    confirmed=bool(p.get("_confirmed", False)),
                ),
                verifier=lambda _p, out: bool(out.get("new_path")),
            )
        )
        self.register(
            RegisteredTask(
                task_id="file.copy_file",
                name="Copy File",
                description="Copy a file to another approved directory.",
                category=TaskCategory.FILE,
                risk_level=RiskLevel.MEDIUM,
                confirmation_required=False,
                required_parameters=["source", "destination_directory"],
                optional_parameters=["source_directory"],
                executor=lambda p: copy_file(
                    str(p["source"]),
                    str(p["destination_directory"]),
                    p.get("source_directory"),
                    approved_dirs(),
                    confirmed=bool(p.get("_confirmed", False)),
                ),
                verifier=lambda _p, out: bool(out.get("destination_path")),
            )
        )
        self.register(
            RegisteredTask(
                task_id="file.search_files",
                name="Search Files",
                description="Search for files by name inside approved directories (bounded depth).",
                category=TaskCategory.FILE,
                risk_level=RiskLevel.LOW,
                confirmation_required=False,
                required_parameters=["query"],
                optional_parameters=["directory"],
                executor=lambda p: search_files(
                    str(p["query"]), p.get("directory"), approved_dirs()
                ),
                verifier=lambda _p, out: "matches" in out,
            )
        )
        self.register(
            RegisteredTask(
                task_id="file.get_metadata",
                name="Get File Metadata",
                description="Retrieve basic metadata (size, timestamps, extension) for a file.",
                category=TaskCategory.FILE,
                risk_level=RiskLevel.LOW,
                confirmation_required=False,
                required_parameters=["filename"],
                optional_parameters=["directory"],
                executor=lambda p: get_file_metadata(
                    str(p["filename"]), p.get("directory"), approved_dirs()
                ),
                verifier=lambda _p, out: "size_bytes" in out,
            )
        )
        self.register(
            RegisteredTask(
                task_id="file.list_directory",
                name="List Approved Directory",
                description="List files and folders inside an approved directory.",
                category=TaskCategory.FILE,
                risk_level=RiskLevel.LOW,
                confirmation_required=False,
                optional_parameters=["directory"],
                executor=lambda p: list_directory(p.get("directory"), approved_dirs()),
                verifier=lambda _p, out: "entries" in out,
            )
        )

    def _register_browser_tasks(self) -> None:
        def approved_dirs() -> list[str]:
            return self.db.get_preferences().approved_directories

        self.register(
            RegisteredTask(
                task_id="browser.open_site",
                name="Open Supported Website",
                description="Open a supported website (youtube, github, google, python, wikipedia, stackoverflow).",
                category=TaskCategory.BROWSER,
                risk_level=RiskLevel.LOW,
                confirmation_required=False,
                required_parameters=["site"],
                executor=lambda p: self.browser.open_site(str(p["site"])),
                verifier=lambda _p, out: bool(out.get("url")),
            )
        )
        self.register(
            RegisteredTask(
                task_id="browser.search_google",
                name="Search Google",
                description="Search Google for a query using Playwright.",
                category=TaskCategory.BROWSER,
                risk_level=RiskLevel.LOW,
                confirmation_required=False,
                required_parameters=["query"],
                executor=lambda p: self.browser.search_google(str(p["query"])),
                verifier=lambda _p, out: bool(out.get("url")),
            )
        )
        self.register(
            RegisteredTask(
                task_id="browser.navigate",
                name="Navigate to URL",
                description="Navigate safely to a supplied HTTP/HTTPS URL.",
                category=TaskCategory.BROWSER,
                risk_level=RiskLevel.LOW,
                confirmation_required=False,
                required_parameters=["url"],
                executor=lambda p: self.browser.navigate(str(p["url"])),
                verifier=lambda _p, out: bool(out.get("url")),
            )
        )
        self.register(
            RegisteredTask(
                task_id="browser.extract_text",
                name="Extract Webpage Text",
                description="Extract visible text from the current or supplied webpage.",
                category=TaskCategory.BROWSER,
                risk_level=RiskLevel.LOW,
                confirmation_required=False,
                optional_parameters=["url"],
                executor=lambda p: self.browser.extract_text(p.get("url")),
                verifier=lambda _p, out: "text" in out,
            )
        )
        self.register(
            RegisteredTask(
                task_id="browser.summarize_page",
                name="Summarize Webpage",
                description="Extract and summarize visible content from the current or supplied webpage.",
                category=TaskCategory.BROWSER,
                risk_level=RiskLevel.LOW,
                confirmation_required=False,
                optional_parameters=["url"],
                executor=lambda p: self.browser.summarize_page(p.get("url")),
                verifier=lambda _p, out: bool(out.get("summary")),
            )
        )
        self.register(
            RegisteredTask(
                task_id="browser.download_file",
                name="Download File",
                description="Download a user-requested file from a valid HTTP/HTTPS URL into an approved directory.",
                category=TaskCategory.BROWSER,
                risk_level=RiskLevel.MEDIUM,
                confirmation_required=False,
                required_parameters=["url"],
                optional_parameters=["directory"],
                executor=lambda p: self.browser.download_file(
                    str(p["url"]),
                    p.get("directory"),
                    approved_dirs(),
                    confirmed=bool(p.get("_confirmed", False)),
                ),
                verifier=lambda _p, out: bool(out.get("path")) and int(out.get("size_bytes", 0)) > 0,
            )
        )
