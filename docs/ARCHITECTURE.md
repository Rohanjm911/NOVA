# NOVA V1.0 Architecture

**NOVA (Non-Obsolete Virtual Assistant)** — *Your Intelligence. Your Control.*

## 1. Modular Monolithic Layout

- **Desktop Frontend (`apps/desktop`)**: Tauri 2 + React + TypeScript + Tailwind CSS + Zustand.
  - `OrbCanvas.tsx`: 60fps HTML5 Canvas 2D Energy ORB (`idle`, `listening`, `thinking`, `executing`, `speaking`, `error`).
  - `ChatPanel.tsx`: SSE streaming chat, markdown code blocks, confirmation checkpoints, push-to-talk, and TTS playback.
  - `TasksPanel.tsx`: Registered task allowlist viewer and SQLite execution history.
  - `TestingPanel.tsx`: Built-in V1 verification suite with isolated test workspace and history.
  - `SettingsPanel.tsx`: OpenRouter API key configuration (masked), model selection, speech speed, and approved directories.
- **FastAPI Backend (`backend/app`)**:
  - `ai/`: `BaseAIProvider` abstraction + `OpenRouterProvider` (timeouts, retries, streaming, JSON intent parsing) + `AIService`.
  - `tasks/`: Centralized `TaskRegistry` — the sole execution path for all computer operations.
  - `automation/`: Allowlisted Windows app launching (`apps.py`) and approved-directory file operations (`files.py`).
  - `browser/`: Playwright browser workflows (`workflow.py`) with URL validation and untrusted-content boundaries.
  - `voice/`: Optional lazy-loaded `faster-whisper` STT (`engine.py`).
  - `security/`: Windows Credential Manager (`keyring`) storage (`credentials.py`) and path/filename/URL validators (`validators.py`).
  - `storage/`: SQLite persistence (`database.py`) for preferences, chat history, task history, and diagnostic test history.
  - `testing/`: `DiagnosticRunner` (`runner.py`) executing real `TaskRegistry` checks in an isolated workspace.

## 2. Security Model

1. **Task Allowlist**: Only explicitly registered `task_id`s in `TaskRegistry` can execute. Unknown IDs are rejected.
2. **No Arbitrary Shell**: AI cannot generate or execute PowerShell/CMD commands.
3. **Filesystem Protection**: All file operations are restricted to `approved_directories` with path-traversal and Windows reserved-name validation. File deletion is excluded in V1.
4. **Confirmation Checkpoints**: Overwriting existing files requires explicit user confirmation (`WAITING_FOR_CONFIRMATION`).
5. **Credential Protection**: OpenRouter API keys are stored in Windows Credential Manager via `keyring` and never returned unmasked to React or stored in SQLite.
