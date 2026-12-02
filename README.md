<div align="center">

<!-- Animated Header Banner -->
<img src="https://capsule-render.vercel.app/api?type=waving&color=0:050814,50:0ea5e9,100:4f46e5&height=200&section=header&text=NOVA%20V1.0&fontSize=52&fontColor=f1f5f9&animation=fadeIn&fontAlignY=38&desc=Non-Obsolete%20Virtual%20Assistant%20%E2%80%94%20Your%20Intelligence.%20Your%20Control.&descAlignY=62&descSize=16" width="100%" alt="NOVA Banner" />

<!-- Animated Typing Tagline -->
<a href="https://github.com/Rohanjm911/NOVA">
  <img src="https://readme-typing-svg.demolab.com?font=JetBrains+Mono&weight=600&size=18&duration=3200&pause=1000&color=38BDF8&center=true&vCenter=true&width=680&lines=NOVA+online.+All+systems+operational.;Basic+Task-Based+Windows+11+AI+Assistant.;Centralized+Allowlisted+Task+Engine+%2B+OpenRouter+AI.;2D+Energy+ORB+%E2%80%A2+Tauri+2+%E2%80%A2+FastAPI+%E2%80%A2+Playwright." alt="NOVA Typing Animation" />
</a>

<br/>

![Version](https://img.shields.io/badge/Version-1.0.0-38bdf8?style=for-the-badge&logo=semanticrelease&logoColor=white)
![Platform](https://img.shields.io/badge/Platform-Windows%2011-0078D4?style=for-the-badge&logo=windows11&logoColor=white)
![Tauri](https://img.shields.io/badge/Tauri-2.0-24C8D8?style=for-the-badge&logo=tauri&logoColor=white)
![React](https://img.shields.io/badge/React-18%20%2B%20TypeScript-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![FastAPI](https://img.shields.io/badge/FastAPI-Python%203.12%2B-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![Tests](https://img.shields.io/badge/Pytest-17%20Passed-10b981?style=for-the-badge&logo=pytest&logoColor=white)

</div>

---

## Overview

**NOVA (Non-Obsolete Virtual Assistant)** is a lightweight, security-first **Windows 11 desktop personal AI assistant**.  
It combines a futuristic **Tauri 2 + React** interface and animated **2D Energy ORB** with a **FastAPI** backend that routes natural-language requests through a strict, allowlisted **Task Registry**.

> **Default Greeting:** *"NOVA online. All systems operational. How can I help you today?"*

---

## Screenshots

<div align="center">

| Home & Quick Action Center | Assistant Chat & Energy ORB |
| :---: | :---: |
| ![NOVA Home](docs/screenshots/home.png) | ![NOVA Assistant](docs/screenshots/assistant.png) |

| Task Engine & Lifecycle | Verification & Testing Suite |
| :---: | :---: |
| ![NOVA Tasks](docs/screenshots/tasks.png) | ![NOVA Testing](docs/screenshots/testing.png) |

| Settings & AI Configuration |
| :---: |
| ![NOVA Settings](docs/screenshots/settings.png) |

</div>

---

## Tech Stack

<div align="center">

| Frontend & Desktop | Backend & Data | AI & Automation |
| :---: | :---: | :---: |
| <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/tauri/tauri-original.svg" width="36" height="36" alt="Tauri 2" /><br/><sub>**Tauri 2**</sub> | <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/python/python-original.svg" width="36" height="36" alt="Python" /><br/><sub>**Python 3.12+**</sub> | <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/playwright/playwright-original.svg" width="36" height="36" alt="Playwright" /><br/><sub>**Playwright**</sub> |
| <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/rust/rust-original.svg" width="36" height="36" alt="Rust" /><br/><sub>**Rust**</sub> | <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/fastapi/fastapi-original.svg" width="36" height="36" alt="FastAPI" /><br/><sub>**FastAPI**</sub> | <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/pytest/pytest-original.svg" width="36" height="36" alt="Pytest" /><br/><sub>**Pytest**</sub> |
| <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/react/react-original.svg" width="36" height="36" alt="React" /><br/><sub>**React 18**</sub> | <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/sqlite/sqlite-original.svg" width="36" height="36" alt="SQLite" /><br/><sub>**SQLite**</sub> | <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/openapi/openapi-original.svg" width="36" height="36" alt="OpenRouter" /><br/><sub>**OpenRouter API**</sub> |
| <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/typescript/typescript-original.svg" width="36" height="36" alt="TypeScript" /><br/><sub>**TypeScript**</sub> | <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/tailwindcss/tailwindcss-original.svg" width="36" height="36" alt="Tailwind CSS" /><br/><sub>**Tailwind CSS**</sub> | <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/vitejs/vitejs-original.svg" width="36" height="36" alt="Vite" /><br/><sub>**Vite**</sub> |

</div>

---

## Architecture & Execution Flow

```mermaid
flowchart LR
    U["User (Text / Push-to-Talk)"] --> UI["Tauri 2 + React + 2D ORB"]
    UI -->|"SSE / REST"| API["FastAPI Backend"]
    API --> AI["OpenRouter AI (Intent JSON)"]
    AI --> VAL["Pydantic Validation"]
    VAL --> REG["Centralized TaskRegistry"]
    REG --> SEC["Security & Confirmation"]
    SEC --> EXEC["Verified Execution"]
    EXEC --> DB["SQLite History"]
    EXEC --> UI
```

---

## Key Features (V1.0)

| Module | Capabilities |
| :--- | :--- |
| **Signature 2D Energy ORB** | 60fps Canvas sphere with smooth state transitions (`idle`, `listening`, `thinking`, `processing`, `executing`, `speaking`, `success`, `error`) and `prefers-reduced-motion` support |
| **OpenRouter AI Gateway** | Secure Windows Credential Manager API key storage, model presets, live connectivity check, SSE streaming, stop-generation, and token tracking |
| **Category A — Applications** | Allowlisted launchers for **Notepad**, **Calculator**, **File Explorer**, **Google Chrome**, **Microsoft Edge**, and `app.launch` with duplicate-instance detection |
| **Category B — File Operations** | Create folder/file, write, read, rename, copy, bounded search, metadata, and directory listing inside **approved directories only** (overwrite confirmation, no deletion) |
| **Category C — Browser Tasks** | Playwright workflows: open supported sites, Google search, URL navigation, visible text extraction, page summarization, and safe file downloads |
| **Category D — System Status** | Read-only local date/time, CPU load, RAM usage, free disk space, OS info, and internet connectivity |
| **Voice Interface** | Push-to-Talk microphone capture (`faster-whisper` STT) and Web Speech TTS with adjustable speed and Stop Speaking control |
| **Testing Dashboard** | Built-in V1 Verification Suite exercising the real `TaskRegistry` inside an isolated `test_workspace` with persistent SQLite test history |

---

## Project Structure

```text
NOVA/
├── apps/
│   └── desktop/               # Tauri 2 + React + TypeScript + Tailwind + Framer Motion
│       ├── src/
│       │   ├── components/    # NovaOrb, NovaSidebar, NovaTopbar, ChatPanel, HomeView, etc.
│       │   ├── services/      # Typed REST + SSE client
│       │   ├── store/         # Zustand state management
│       │   ├── styles/        # Design tokens & reduced-motion CSS
│       │   └── types/         # Shared TypeScript interfaces
│       └── src-tauri/         # Rust Tauri 2 host & backend auto-launcher
├── backend/
│   ├── app/
│   │   ├── ai/                # BaseAIProvider, OpenRouterProvider, AIService
│   │   ├── api/               # FastAPI REST & WebSocket/SSE routes
│   │   ├── automation/        # Allowlisted Windows app & file operations
│   │   ├── browser/           # Playwright browser workflows
│   │   ├── core/              # Settings & Pydantic schemas
│   │   ├── security/          # Keyring credential store & path/URL validators
│   │   ├── storage/           # SQLite persistence
│   │   ├── tasks/             # Centralized TaskRegistry
│   │   ├── testing/           # DiagnosticRunner verification suite
│   │   └── voice/             # Lazy-loaded Faster-Whisper STT engine
│   ├── tests/                 # Pytest automated test suite (17 tests)
│   └── requirements.txt
├── docs/
│   └── ARCHITECTURE.md        # Detailed architecture & security model
├── scripts/
│   └── dev.ps1                # Combined backend + Tauri dev launcher
└── start-backend.bat          # Standalone backend launcher
```

---

## Quick Start

<details>
<summary><strong>1. Backend Setup (Python 3.12+)</strong></summary>

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8765
```

</details>

<details>
<summary><strong>2. Desktop Frontend & Tauri Setup</strong></summary>

```powershell
cd apps/desktop
npm install
npm run tauri dev
```

Or launch both together from the root directory:

```powershell
.\scripts\dev.ps1
```

</details>

<details>
<summary><strong>3. Running Tests & Quality Checks</strong></summary>

```powershell
# Backend tests & linter
cd backend
.\.venv\Scripts\python.exe -m pytest -v
.\.venv\Scripts\python.exe -m ruff check app tests

# Frontend type-check & production bundle
cd ..\apps\desktop
npx tsc --noEmit
npm run build
```

</details>

---

## Security Guarantees

- **Allowlisted Execution Only:** Unknown `task_id` values from AI output are rejected immediately.
- **No Arbitrary Shell Execution:** AI cannot generate or run PowerShell/CMD commands.
- **Filesystem Sandboxing:** File operations are confined to user-approved directories with path-traversal protection and no file deletion in V1.
- **Credential Protection:** OpenRouter API keys are stored in **Windows Credential Manager** (`keyring`) and never returned unmasked to the UI or saved in SQLite.

---

<div align="center">

**NOVA V1.0** — *Your Intelligence. Your Control.*

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:4f46e5,50:0ea5e9,100:050814&height=90&section=footer" width="100%" alt="NOVA Footer" />

</div>
