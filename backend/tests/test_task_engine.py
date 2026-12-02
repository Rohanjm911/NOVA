from __future__ import annotations

from pathlib import Path
from types import SimpleNamespace

import pytest

from app.core.schemas import TaskStatus
from app.storage.database import DatabaseManager
from app.tasks.registry import TaskRegistry


@pytest.fixture()
def task_env(tmp_path: Path) -> tuple[TaskRegistry, Path, Path]:
    approved_a = tmp_path / "workspace_a"
    approved_b = tmp_path / "workspace_b"
    approved_a.mkdir()
    approved_b.mkdir()

    db = DatabaseManager(tmp_path / "nova_tasks.db")
    db.update_preferences({"approved_directories": [str(approved_a), str(approved_b)]})
    registry = TaskRegistry(db)
    return registry, approved_a, approved_b


def test_file_lifecycle_tasks(task_env: tuple[TaskRegistry, Path, Path]) -> None:
    registry, dir_a, dir_b = task_env

    # 1. Create folder
    res = registry.execute(
        "file.create_folder", {"folder_name": "NOVA Test", "directory": str(dir_a)}
    )
    assert res.status == TaskStatus.COMPLETED
    assert (dir_a / "NOVA Test").is_dir()

    # 2. Create text file
    res = registry.execute(
        "file.create_file", {"filename": "notes.txt", "directory": str(dir_a)}
    )
    assert res.status == TaskStatus.COMPLETED
    assert (dir_a / "notes.txt").is_file()

    # 3. Silent overwrite protection -> waiting_for_confirmation
    res = registry.execute(
        "file.write_file",
        {"filename": "notes.txt", "content": "Hello NOVA", "directory": str(dir_a)},
        confirmed=False,
    )
    assert res.status == TaskStatus.WAITING_FOR_CONFIRMATION

    # Confirmed write succeeds
    res = registry.execute(
        "file.write_file",
        {"filename": "notes.txt", "content": "Hello NOVA", "directory": str(dir_a)},
        confirmed=True,
    )
    assert res.status == TaskStatus.COMPLETED

    # 4. Read text file
    res = registry.execute(
        "file.read_file", {"filename": "notes.txt", "directory": str(dir_a)}
    )
    assert res.status == TaskStatus.COMPLETED
    assert res.data["content"] == "Hello NOVA"

    # 5. Get metadata
    res = registry.execute(
        "file.get_metadata", {"filename": "notes.txt", "directory": str(dir_a)}
    )
    assert res.status == TaskStatus.COMPLETED
    assert res.data["size_bytes"] == 10

    # 6. Rename file
    res = registry.execute(
        "file.rename_file",
        {"source": "notes.txt", "new_name": "project-notes.txt", "directory": str(dir_a)},
    )
    assert res.status == TaskStatus.COMPLETED
    assert (dir_a / "project-notes.txt").is_file()

    # 7. Copy file
    res = registry.execute(
        "file.copy_file",
        {
            "source": "project-notes.txt",
            "source_directory": str(dir_a),
            "destination_directory": str(dir_b),
        },
    )
    assert res.status == TaskStatus.COMPLETED
    assert (dir_b / "project-notes.txt").is_file()

    # 8. Search files
    res = registry.execute(
        "file.search_files", {"query": "project-notes", "directory": str(dir_b)}
    )
    assert res.status == TaskStatus.COMPLETED
    assert res.data["count"] == 1

    # 9. List directory
    res = registry.execute("file.list_directory", {"directory": str(dir_a)})
    assert res.status == TaskStatus.COMPLETED
    assert res.data["count"] >= 2


def test_file_path_traversal_blocked(task_env: tuple[TaskRegistry, Path, Path]) -> None:
    registry, dir_a, _ = task_env
    res = registry.execute(
        "file.read_file",
        {"filename": str(dir_a.parent / "secret.txt"), "directory": str(dir_a)},
    )
    assert res.status == TaskStatus.FAILED
    assert "Access denied" in res.message


def test_app_launch_allowlist_and_mocked_spawn(
    task_env: tuple[TaskRegistry, Path, Path], monkeypatch: pytest.MonkeyPatch
) -> None:
    registry, _, _ = task_env

    # Rejects arbitrary app_id
    bad = registry.execute("app.launch", {"app_id": "powershell"})
    assert bad.status == TaskStatus.FAILED
    assert "Unsupported application" in bad.message

    # Mock executable resolution, running process check, and Popen
    monkeypatch.setattr("app.automation.apps.resolve_app_executable", lambda _s: "C:\\Windows\\notepad.exe")
    monkeypatch.setattr("app.automation.apps.find_running_pids", lambda _n: [])
    monkeypatch.setattr("app.automation.apps.subprocess.Popen", lambda _cmd, shell=False: SimpleNamespace(pid=4321))

    ok = registry.execute("app.open_notepad")
    assert ok.status == TaskStatus.COMPLETED
    assert ok.verified is True
    assert ok.data["pid"] == 4321

    # Duplicate-instance detection
    monkeypatch.setattr("app.automation.apps.find_running_pids", lambda _n: [4321])
    dup = registry.execute("app.open_notepad")
    assert dup.status == TaskStatus.COMPLETED
    assert dup.data["already_running"] is True
