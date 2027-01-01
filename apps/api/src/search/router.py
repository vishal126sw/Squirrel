"""FastAPI router for `/v1/search`."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from src.db.session import get_db
from src.search import service
from src.search.schemas import GlobalSearchResponse, SearchEntityType

router = APIRouter(prefix="/v1/search", tags=["search"])

VALID_TYPES: set[str] = {"stashes", "collections", "acorns", "traits"}


@router.get(
    "",
    operation_id="global_search",
    response_model=GlobalSearchResponse,
)
def global_search(
    q: str = Query(..., min_length=1, max_length=200),
    types: str | None = Query(default=None, max_length=120),
    db: Session = Depends(get_db),
) -> GlobalSearchResponse:
    parsed_types: set[SearchEntityType] | None = None
    if types:
        candidate = {t.strip().lower() for t in types.split(",") if t.strip()}
        filtered = {t for t in candidate if t in VALID_TYPES}
        if filtered:
            parsed_types = filtered  # type: ignore[assignment]
    return service.global_search(db, query=q, types=parsed_types)
