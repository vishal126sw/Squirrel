"""SQLAlchemy 2.0 engine, SQLite PRAGMA setup, and session dependency."""

from __future__ import annotations

from collections.abc import Generator
from pathlib import Path
from typing import Any

from sqlalchemy import create_engine, event, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from src.config import settings


class Base(DeclarativeBase):
    """Declarative base shared by all SQLAlchemy ORM models."""


def _ensure_sqlite_parent_dir(database_url: str) -> None:
    if not database_url.startswith("sqlite:///"):
        return
    raw_path = database_url[len("sqlite:///") :]
    if raw_path in ("", ":memory:"):
        return
    db_path = Path(raw_path)
    db_path.parent.mkdir(parents=True, exist_ok=True)


_is_sqlite = settings.database_url.startswith("sqlite")
if _is_sqlite:
    _ensure_sqlite_parent_dir(settings.database_url)

_connect_args: dict[str, Any] = {"check_same_thread": False} if _is_sqlite else {}

engine = create_engine(
    settings.database_url,
    connect_args=_connect_args,
    future=True,
    pool_pre_ping=True,
)


if _is_sqlite:

    @event.listens_for(engine, "connect")
    def _configure_sqlite_pragmas(dbapi_connection: Any, _connection_record: Any) -> None:
        """Enforce WAL journaling, foreign keys, and busy timeout on every connection."""
        cursor = dbapi_connection.cursor()
        try:
            cursor.execute("PRAGMA journal_mode=WAL;")
            cursor.execute("PRAGMA foreign_keys=ON;")
            cursor.execute("PRAGMA busy_timeout=5000;")
        finally:
            cursor.close()


SessionLocal = sessionmaker(
    bind=engine,
    autoflush=False,
    autocommit=False,
    expire_on_commit=False,
    class_=Session,
)


def _apply_sqlite_column_upgrades() -> None:
    """Idempotently add new columns on pre-existing local SQLite databases.

    Will be superseded by Alembic migrations in a future phase.
    """
    with engine.begin() as conn:
        rows = conn.execute(text("PRAGMA table_info(lists)")).fetchall()
        existing_cols = {row[1] for row in rows}
        if "parent_id" not in existing_cols:
            conn.execute(
                text(
                    "ALTER TABLE lists ADD COLUMN parent_id VARCHAR(128) REFERENCES lists(id) ON DELETE CASCADE"
                )
            )
            conn.execute(
                text(
                    "CREATE INDEX IF NOT EXISTS ix_lists_parent_deleted ON lists (parent_id, is_deleted)"
                )
            )
        if "item_type" not in existing_cols:
            conn.execute(
                text(
                    "ALTER TABLE lists ADD COLUMN item_type VARCHAR(16) NOT NULL DEFAULT 'list'"
                )
            )
            conn.execute(
                text(
                    "CREATE INDEX IF NOT EXISTS ix_lists_type_deleted ON lists (item_type, is_deleted)"
                )
            )
        if "inherit_parent_properties" not in existing_cols:
            conn.execute(
                text(
                    "ALTER TABLE lists ADD COLUMN inherit_parent_properties BOOLEAN NOT NULL DEFAULT 0"
                )
            )


def init_db() -> None:
    """Create tables on startup.

    NOTE: For production schema evolution, Alembic migrations will replace
    or run ahead of `Base.metadata.create_all` in a future phase.
    """
    # Import models so metadata is populated before create_all runs
    from src.db import models  # noqa: F401

    Base.metadata.create_all(bind=engine)
    if _is_sqlite:
        _apply_sqlite_column_upgrades()


def check_db_health() -> bool:
    """Verify database connectivity for Docker `/health` checks."""
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return True
    except Exception:
        return False


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency yielding a scoped SQLAlchemy session."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
