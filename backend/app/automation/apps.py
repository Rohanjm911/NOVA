from __future__ import annotations

import os
import shutil
import subprocess
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import psutil


@dataclass(frozen=True)
class ApprovedAppSpec:
    app_id: str
    display_name: str
    executables: tuple[str, ...]
    process_names: tuple[str, ...]
    allow_multiple: bool = False


APPROVED_APPS: dict[str, ApprovedAppSpec] = {
    "notepad": ApprovedAppSpec(
        app_id="notepad",
        display_name="Notepad",
        executables=(
            "notepad.exe",
            r"C:\Windows\System32\notepad.exe",
            os.path.expandvars(r"%LOCALAPPDATA%\Microsoft\WindowsApps\notepad.exe"),
        ),
        process_names=("notepad.exe",),
        allow_multiple=False,
    ),
    "calculator": ApprovedAppSpec(
        app_id="calculator",
        display_name="Calculator",
        executables=("calc.exe",),
        process_names=("calculatorapp.exe", "calculator.exe", "calc.exe"),
        allow_multiple=False,
    ),
    "explorer": ApprovedAppSpec(
        app_id="explorer",
        display_name="File Explorer",
        executables=("explorer.exe",),
        process_names=("explorer.exe",),
        allow_multiple=True,
    ),
    "chrome": ApprovedAppSpec(
        app_id="chrome",
        display_name="Google Chrome",
        executables=(
            "chrome.exe",
            r"C:\Program Files\Google\Chrome\Application\chrome.exe",
            r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
            os.path.expandvars(r"%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"),
        ),
        process_names=("chrome.exe",),
        allow_multiple=False,
    ),
    "edge": ApprovedAppSpec(
        app_id="edge",
        display_name="Microsoft Edge",
        executables=(
            "msedge.exe",
            r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
            r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
        ),
        process_names=("msedge.exe",),
        allow_multiple=False,
    ),
}


def resolve_app_executable(spec: ApprovedAppSpec) -> str | None:
    for candidate in spec.executables:
        if Path(candidate).is_absolute():
            if Path(candidate).exists():
                return candidate
        else:
            found = shutil.which(candidate)
            if found:
                return found
    return None


def find_running_pids(process_names: tuple[str, ...]) -> list[int]:
    targets = {name.lower() for name in process_names}
    pids: list[int] = []
    for proc in psutil.process_iter(["pid", "name"]):
        try:
            name = (proc.info.get("name") or "").lower()
            if name in targets:
                pids.append(int(proc.info["pid"]))
        except (psutil.NoSuchProcess, psutil.AccessDenied):
            continue
    return pids


def launch_approved_app(app_id: str) -> dict[str, Any]:
    normalized = app_id.strip().lower()
    spec = APPROVED_APPS.get(normalized)
    if not spec:
        supported = ", ".join(sorted(APPROVED_APPS.keys()))
        raise ValueError(f"Unsupported application '{app_id}'. Supported apps: {supported}.")

    exe_path = resolve_app_executable(spec)
    if not exe_path:
        raise FileNotFoundError(
            f"{spec.display_name} is not installed or could not be found on this system."
        )

    if not spec.allow_multiple:
        existing_pids = find_running_pids(spec.process_names)
        if existing_pids:
            return {
                "app_id": spec.app_id,
                "display_name": spec.display_name,
                "executable": exe_path,
                "already_running": True,
                "pids": existing_pids,
                "summary": f"{spec.display_name} is already running (PID {existing_pids[0]}).",
            }

    proc = subprocess.Popen([exe_path], shell=False)
    return {
        "app_id": spec.app_id,
        "display_name": spec.display_name,
        "executable": exe_path,
        "already_running": False,
        "pid": proc.pid,
        "summary": f"Launched {spec.display_name} (PID {proc.pid}).",
    }


def verify_app_launch(_params: dict[str, Any], output: dict[str, Any]) -> bool:
    if output.get("already_running"):
        return bool(output.get("pids"))
    pid = output.get("pid")
    return isinstance(pid, int) and pid > 0
