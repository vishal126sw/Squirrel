"""Runtime configuration loaded from environment variables."""

from __future__ import annotations

import os
from dataclasses import dataclass


def _resolve_database_url() -> str:
    explicit = os.getenv("DATABASE_URL", "").strip()
    if explicit:
        return explicit
    local_db_path = os.getenv("LOCAL_DB_PATH", "/data/squirrel.sqlite").strip()
    # SQLAlchemy absolute SQLite URL uses sqlite:////abs/path
    if local_db_path.startswith("/"):
        return f"sqlite:////{local_db_path.lstrip('/')}"
    return f"sqlite:///{local_db_path}"


def _parse_cors_origins() -> list[str]:
    raw = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
    return [origin.strip() for origin in raw.split(",") if origin.strip()]


@dataclass(frozen=True)
class Settings:
    app_name: str = "Squirrel Save-It-Later API"
    app_version: str = "0.2.0"
    database_url: str = _resolve_database_url()
    cors_origins: tuple[str, ...] = tuple(_parse_cors_origins())
    host: str = os.getenv("HOST", "0.0.0.0")
    port: int = int(os.getenv("PORT", "3000"))


settings = Settings()
