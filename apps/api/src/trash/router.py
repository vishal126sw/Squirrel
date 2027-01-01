"""FastAPI router for `/v1/trash`."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from src.db.session import get_db
from src.trash import service
from src.trash.schemas import (
    EmptyTrashResponse,
    RestoreTrashRequest,
    RestoreTrashResponse,
    TrashListResponse,
)

router = APIRouter(prefix="/v1/trash", tags=["trash"])


@router.get(
    "",
    operation_id="list_trash",
    response_model=TrashListResponse,
)
def list_trash(db: Session = Depends(get_db)) -> TrashListResponse:
    return service.list_trash(db)


@router.post(
    "/restore",
    operation_id="restore_trash_items",
    response_model=RestoreTrashResponse,
)
def restore_trash_items(
    payload: RestoreTrashRequest,
    db: Session = Depends(get_db),
) -> RestoreTrashResponse:
    return service.restore_trash_items(db, payload)


@router.delete(
    "",
    operation_id="empty_trash",
    response_model=EmptyTrashResponse,
)
def empty_trash(db: Session = Depends(get_db)) -> EmptyTrashResponse:
    return service.empty_trash(db)


@router.post(
    "/delete",
    operation_id="delete_trash_items",
    response_model=EmptyTrashResponse,
)
def delete_trash_items(
    payload: RestoreTrashRequest,
    db: Session = Depends(get_db),
) -> EmptyTrashResponse:
    return service.delete_trash_items(db, payload)
