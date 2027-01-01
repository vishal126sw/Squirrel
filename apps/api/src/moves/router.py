"""FastAPI router for `/v1/moves`."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from src.db.session import get_db
from src.moves import service
from src.moves.schemas import (
    MoveCommitRequest,
    MoveCommitResponse,
    MovePreviewRequest,
    MovePreviewResponse,
)

router = APIRouter(prefix="/v1/moves", tags=["moves"])


@router.post(
    "/preview",
    operation_id="preview_move",
    response_model=MovePreviewResponse,
)
def preview_move(
    payload: MovePreviewRequest,
    db: Session = Depends(get_db),
) -> MovePreviewResponse:
    return service.preview_move(db, payload)


@router.post(
    "/commit",
    operation_id="commit_move",
    response_model=MoveCommitResponse,
)
def commit_move(
    payload: MoveCommitRequest,
    db: Session = Depends(get_db),
) -> MoveCommitResponse:
    return service.commit_move(db, payload)
