"""FastAPI application entrypoint for Squirrel local-first API."""

from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from src.config import settings
from src.db.session import check_db_health, init_db
from src.cleanup.router import router as cleanup_router
from src.export.router import router as export_router
from src.items.router import router as items_router
from src.lists.router import folders_router, router as lists_router
from src.moves.router import router as moves_router
from src.properties.router import router as properties_router
from src.search.router import router as search_router
from src.trash.router import router as trash_router


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    """Ensure SQLite tables exist before serving requests."""
    init_db()
    yield


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(settings.cors_origins),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(HTTPException)
async def _http_exception_handler(_request: Request, exc: HTTPException) -> JSONResponse:
    if isinstance(exc.detail, dict) and "code" in exc.detail and "message" in exc.detail:
        error_body = exc.detail
    else:
        error_body = {
            "code": f"HTTP_{exc.status_code}",
            "message": str(exc.detail),
        }
    return JSONResponse(status_code=exc.status_code, content={"error": error_body})


@app.exception_handler(RequestValidationError)
async def _validation_exception_handler(
    _request: Request, exc: RequestValidationError
) -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={
            "error": {
                "code": "VALIDATION_ERROR",
                "message": "Request validation failed.",
                "details": {"errors": exc.errors()},
            }
        },
    )


@app.get("/health", operation_id="health_check", tags=["health"])
def health_check() -> JSONResponse:
    """Verify SQLite connectivity for Docker healthchecks."""
    if check_db_health():
        return JSONResponse(
            status_code=status.HTTP_200_OK,
            content={"status": "ok", "database": "connected"},
        )
    return JSONResponse(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        content={"status": "error", "database": "disconnected"},
    )


app.include_router(folders_router)
app.include_router(lists_router)
app.include_router(items_router)
app.include_router(properties_router)
app.include_router(moves_router)
app.include_router(trash_router)
app.include_router(search_router)
app.include_router(cleanup_router)
app.include_router(export_router)
