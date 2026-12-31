"""Thin FastAPI router for `/v1/items`."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from src.db.session import get_db
from src.items import service
from src.items.schemas import (
    DeleteItemResponse,
    ItemSourceType,
    ListItemsResponse,
    SavedItemRecord,
    SaveItemRequest,
    UpdateItemRequest,
)

router = APIRouter(prefix="/v1/items", tags=["items"])


@router.get(
    "",
    operation_id="list_items",
    response_model=ListItemsResponse,
)
def list_items(
    q: str | None = Query(default=None, max_length=200),
    source_type: ItemSourceType | None = Query(default=None),
    list_id: str | None = Query(default=None, min_length=1, max_length=128),
    folder_id: str | None = Query(default=None, min_length=1, max_length=128),
    tag: list[str] | None = Query(default=None),
    is_read: bool | None = Query(default=None),
    limit: int = Query(default=25, ge=1, le=100),
    db: Session = Depends(get_db),
) -> ListItemsResponse:
    result = service.list_items(
        db,
        q=q,
        source_type=source_type,
        list_id=list_id,
        folder_id=folder_id,
        tags=tag,
        is_read=is_read,
        limit=limit,
    )
    if result is None:
        missing_target = (
            f"List '{list_id}'" if list_id is not None else f"Folder '{folder_id}'"
        )
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": f"{missing_target} not found."},
        )
    return result


@router.post(
    "",
    operation_id="save_item",
    response_model=SavedItemRecord,
    status_code=status.HTTP_201_CREATED,
)
def save_item(
    payload: SaveItemRequest,
    db: Session = Depends(get_db),
) -> SavedItemRecord:
    record = service.save_item(db, payload)
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "code": "NOT_FOUND",
                "message": f"List '{payload.list_id}' not found.",
            },
        )
    return record


@router.patch(
    "/{item_id}",
    operation_id="update_item",
    response_model=SavedItemRecord,
)
def update_item(
    item_id: str,
    payload: UpdateItemRequest,
    db: Session = Depends(get_db),
) -> SavedItemRecord:
    if not payload.model_dump(exclude_unset=True):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "EMPTY_UPDATE", "message": "Provide at least one field to update."},
        )
    record, err = service.update_item(db, item_id, payload)
    if err == "item_not_found":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": f"Item '{item_id}' not found."},
        )
    if err == "list_not_found":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": f"List '{payload.list_id}' not found."},
        )
    assert record is not None
    return record


@router.delete(
    "/{item_id}",
    operation_id="delete_item",
    response_model=DeleteItemResponse,
)
def delete_item(item_id: str, db: Session = Depends(get_db)) -> DeleteItemResponse:
    deleted = service.delete_item(db, item_id)
    if deleted is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": f"Item '{item_id}' not found."},
        )
    return deleted
