"""Thin FastAPI routers for `/v1/folders` and `/v1/lists`."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from src.db.session import get_db
from src.lists import service
from src.lists.schemas import (
    CollectionNodeType,
    CreateListRequest,
    DeleteListResponse,
    FolderTreeResponse,
    ListCollectionsResponse,
    ListRecord,
    UpdateListRequest,
)

folders_router = APIRouter(prefix="/v1/folders", tags=["folders"])
router = APIRouter(prefix="/v1/lists", tags=["lists"])


@folders_router.get(
    "",
    operation_id="get_folder_tree",
    response_model=FolderTreeResponse,
)
def get_folder_tree(db: Session = Depends(get_db)) -> FolderTreeResponse:
    return service.get_folder_tree(db)


@router.get(
    "",
    operation_id="list_collections",
    response_model=ListCollectionsResponse,
)
def list_collections(
    parent_id: str | None = Query(default=None, min_length=1, max_length=128),
    item_type: CollectionNodeType | None = Query(default=None),
    db: Session = Depends(get_db),
) -> ListCollectionsResponse:
    return service.list_collections(db, parent_id=parent_id, item_type=item_type)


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
    record, err = service.create_collection(db, payload)
    if err == "parent_not_found":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "code": "PARENT_NOT_FOUND",
                "message": f"Parent folder '{payload.parent_id}' not found.",
            },
        )
    if err == "parent_not_folder":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "code": "INVALID_PARENT",
                "message": "Items can only be nested inside a folder, not a list.",
            },
        )
    assert record is not None
    return record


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
            detail={"code": "NOT_FOUND", "message": f"Collection '{list_id}' not found."},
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
    record, err = service.update_collection(db, list_id, payload)
    if err == "not_found":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": f"Collection '{list_id}' not found."},
        )
    if err == "parent_not_found":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "code": "PARENT_NOT_FOUND",
                "message": f"Parent folder '{payload.parent_id}' not found.",
            },
        )
    if err == "parent_not_folder":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "code": "INVALID_PARENT",
                "message": "Items can only be nested inside a folder, not a list.",
            },
        )
    if err == "cycle":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "code": "INVALID_HIERARCHY",
                "message": "Cannot move a folder into itself or one of its descendants.",
            },
        )
    assert record is not None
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
            detail={"code": "NOT_FOUND", "message": f"Collection '{list_id}' not found."},
        )
    return deleted
