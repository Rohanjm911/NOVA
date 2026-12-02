from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import create_api_router
from app.core.config import APP_FULL_NAME, APP_NAME, APP_VERSION, settings
from app.storage.database import DatabaseManager
from app.tasks.registry import TaskRegistry


def create_app(db_manager: DatabaseManager | None = None) -> FastAPI:
    db = db_manager or DatabaseManager(settings.db_path)
    registry = TaskRegistry(db)

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        settings.data_dir.mkdir(parents=True, exist_ok=True)
        yield

    app = FastAPI(
        title=f"{APP_NAME} — {APP_FULL_NAME}",
        version=APP_VERSION,
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=[
            "http://localhost:1420",
            "http://127.0.0.1:1420",
            "http://localhost:5173",
            "http://127.0.0.1:5173",
            "tauri://localhost",
            "http://tauri.localhost",
        ],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(create_api_router(db, registry))
    return app


app = create_app()
