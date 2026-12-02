@echo off
title NOVA Backend Server
cd /d "%~dp0backend"

if not exist ".venv\Scripts\python.exe" (
    echo [ERROR] Python virtual environment not found at backend\.venv\Scripts\python.exe
    pause
    exit /b 1
)

echo Starting NOVA Backend on http://127.0.0.1:8765 ...
".venv\Scripts\python.exe" -m uvicorn app.main:app --host 127.0.0.1 --port 8765

if errorlevel 1 (
    echo.
    echo [ERROR] NOVA Backend exited with an error.
    pause
)
