# NOVA — Non-Obsolete Virtual Assistant

**Tagline:** *Your Intelligence. Your Control.*  
**Version:** 1.0 (Basic Task-Based Personal AI Assistant for Windows 11)

## Features Implemented (V1.0)

- **Futuristic 2D Energy ORB:** 60fps Canvas-based ORB reflecting live assistant state (`idle`, `listening`, `thinking`, `executing`, `speaking`, `error`).
- **OpenRouter AI Integration:** Secure Windows Credential Manager API key storage, model presets, live connectivity check, SSE streaming, stop-generation, and Pydantic-validated structured intent routing.
- **Centralized Task Registry (Allowlisted):**
  - **Category A (Application Control):** Notepad, Calculator, File Explorer, Chrome, Edge, and `app.launch` with duplicate-instance detection.
  - **Category B (Basic File Operations):** Create folder/file, write, read, rename, copy, search, metadata, and list directory — restricted to approved directories with overwrite confirmation checkpoints and no file deletion.
  - **Category C (Browser Tasks):** Playwright-based supported site launch, Google search, URL navigation, visible text extraction, page summarization, and safe file download.
  - **Category D (System Status):** Local date/time, CPU, RAM, disk space, OS info, and internet connectivity.
- **Optional Voice Interface:** Push-to-talk audio capture (`/api/voice/transcribe` via lazy-loaded `faster-whisper`) and Web Speech TTS with adjustable speed and stop-speaking control.
- **Testing & Verification Dashboard:** Built-in UI and backend diagnostic suite exercising the real `TaskRegistry` inside an isolated `test_workspace`.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for architectural and security details.

## Quick Start (Development)

### 1. Backend Setup
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8765
```

### 2. Desktop App Setup
```powershell
cd apps/desktop
npm install
npm run tauri dev
```

Or launch both together:
```powershell
.\scripts\dev.ps1
```

## Running Tests & Checks
```powershell
# Backend tests & linter
cd backend
.\.venv\Scripts\python.exe -m pytest -v
.\.venv\Scripts\python.exe -m ruff check app tests

# Frontend type-check & production bundle
cd ..\apps\desktop
npm run build
```
