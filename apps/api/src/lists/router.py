"""Thin FastAPI router for `/v1/lists`."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from src.db.session import get_db
from src.lists import service
from src.lists.schemas import (
    CreateListRequest,
    DeleteListResponse,
    ListCollectionsResponse,
    ListRecord,
    UpdateListRequest,
)

router = APIRouter(prefix="/v1/lists", tags=["lists"])


@router.get(
    "",
    operation_id="list_collections",
    response_model=ListCollectionsResponse,
)
def list_collections(db: Session = Depends(get_db)) -> ListCollectionsResponse:
    return service.list_collections(db)


@router.post(
    "",
    operation_id="create_collection",
    response_model=ListRecord,
    status_code=status.HTTP_201_CREATED,
)
def create_collection(
    payload: CreateListRequest,
    db: Session = Depends(get_db),
) -> ListRecord:
    return service.create_collection(db, payload)


@router.get(
    "/{list_id}",
    operation_id="get_collection",
    response_model=ListRecord,
)
def get_collection(list_id: str, db: Session = Depends(get_db)) -> ListRecord:
    record = service.get_collection(db, list_id)
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": f"List '{list_id}' not found."},
        )
    return record


@router.patch(
    "/{list_id}",
    operation_id="update_collection",
    response_model=ListRecord,
)
def update_collection(
    list_id: str,
    payload: UpdateListRequest,
    db: Session = Depends(get_db),
) -> ListRecord:
    if not payload.model_dump(exclude_unset=True):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "EMPTY_UPDATE", "message": "Provide at least one field to update."},
        )
    record = service.update_collection(db, list_id, payload)
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": f"List '{list_id}' not found."},
        )
    return record


@router.delete(
    "/{list_id}",
    operation_id="delete_collection",
    response_model=DeleteListResponse,
)
def delete_collection(list_id: str, db: Session = Depends(get_db)) -> DeleteListResponse:
    deleted = service.delete_collection(db, list_id)
    if deleted is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": f"List '{list_id}' not found."},
        )
    return deleted
