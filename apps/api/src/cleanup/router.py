"""FastAPI router for `/v1/cleanup`."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from src.cleanup import service
from src.cleanup.schemas import (
    DeadLinksResponse,
    DeadLinksScanRequest,
    DuplicatesResponse,
)
from src.db.session import get_db

router = APIRouter(prefix="/v1/cleanup", tags=["cleanup"])


@router.get(
    "/duplicates",
    operation_id="find_duplicate_items",
    response_model=DuplicatesResponse,
)
def find_duplicate_items(db: Session = Depends(get_db)) -> DuplicatesResponse:
    return service.find_duplicate_items(db)


@router.post(
    "/dead-links",
    operation_id="scan_dead_links",
    response_model=DeadLinksResponse,
)
def scan_dead_links(
    payload: DeadLinksScanRequest | None = None,
    db: Session = Depends(get_db),
) -> DeadLinksResponse:
    max_items = payload.max_items if payload else None
    return service.scan_dead_links(db, max_items=max_items)
