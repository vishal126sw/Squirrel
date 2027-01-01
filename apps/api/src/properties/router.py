"""Thin FastAPI router for `/v1/properties`."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from src.db.session import get_db
from src.properties import service
from src.properties.schemas import (
    CreatePropertyRequest,
    DeletePropertyResponse,
    EffectivePropertiesResponse,
    PropertyDefinitionRecord,
    PropertyOwnerType,
    UpdatePropertyRequest,
)

router = APIRouter(prefix="/v1/properties", tags=["properties"])


@router.get(
    "/effective",
    operation_id="get_effective_properties",
    response_model=EffectivePropertiesResponse,
)
def get_effective_properties(
    owner_type: PropertyOwnerType = Query(...),
    owner_id: str = Query(..., min_length=1, max_length=128),
    db: Session = Depends(get_db),
) -> EffectivePropertiesResponse:
    result = service.get_effective_properties(db, owner_type, owner_id)
    if result is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "code": "NOT_FOUND",
                "message": f"{owner_type.capitalize()} '{owner_id}' not found.",
            },
        )
    return result


@router.post(
    "",
    operation_id="create_property",
    response_model=PropertyDefinitionRecord,
    status_code=status.HTTP_201_CREATED,
)
def create_property(
    payload: CreatePropertyRequest,
    db: Session = Depends(get_db),
) -> PropertyDefinitionRecord:
    record, err = service.create_property(db, payload)
    if err == "owner_not_found":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "code": "NOT_FOUND",
                "message": f"{payload.owner_type.capitalize()} '{payload.owner_id}' not found.",
            },
        )
    if err == "duplicate_key":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "DUPLICATE_PROPERTY",
                "message": f"A property with the same key already exists on this {payload.owner_type}.",
            },
        )
    assert record is not None
    return record


@router.patch(
    "/{property_id}",
    operation_id="update_property",
    response_model=PropertyDefinitionRecord,
)
def update_property(
    property_id: str,
    payload: UpdatePropertyRequest,
    db: Session = Depends(get_db),
) -> PropertyDefinitionRecord:
    if not payload.model_dump(exclude_unset=True):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "EMPTY_UPDATE", "message": "Provide at least one field to update."},
        )
    record = service.update_property(db, property_id, payload)
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": f"Property '{property_id}' not found."},
        )
    return record


@router.delete(
    "/{property_id}",
    operation_id="delete_property",
    response_model=DeletePropertyResponse,
)
def delete_property(
    property_id: str,
    db: Session = Depends(get_db),
) -> DeletePropertyResponse:
    deleted = service.delete_property(db, property_id)
    if deleted is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": f"Property '{property_id}' not found."},
        )
    return deleted
