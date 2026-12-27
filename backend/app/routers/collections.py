from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.collection import Collection
from app.models.source import Source
from app.routers.sources import _safe_get_db
from app.schemas.collection import (
    CollectionCreate,
    CollectionDetailResponse,
    CollectionResponse,
    CollectionUpdate,
)
from app.schemas.source import SourceResponse

router = APIRouter(prefix="/api/v1/collections", tags=["collections"])


def _get_collection_or_404(collection_id: int, db: Session) -> Collection:
    collection = db.execute(select(Collection).where(Collection.id == collection_id)).scalar_one_or_none()
    if collection is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Collection with ID {collection_id} was not found.",
        )
    return collection


def _to_response(col: Collection) -> CollectionResponse:
    return CollectionResponse(
        id=col.id,
        name=col.name,
        description=col.description,
        source_count=len(col.sources),
        created_at=col.created_at,
        updated_at=col.updated_at,
    )


@router.get("", response_model=list[CollectionResponse])
def list_collections(db: Session = Depends(_safe_get_db)) -> list[CollectionResponse]:
    rows = db.execute(select(Collection).order_by(Collection.created_at.desc())).scalars().all()
    return [_to_response(row) for row in rows]


@router.post("", response_model=CollectionResponse, status_code=status.HTTP_201_CREATED)
def create_collection(
    payload: CollectionCreate, db: Session = Depends(_safe_get_db)
) -> CollectionResponse:
    col = Collection(
        name=payload.name.strip(),
        description=payload.description.strip() if payload.description else None,
    )
    db.add(col)
    db.commit()
    db.refresh(col)
    return _to_response(col)


@router.get("/{collection_id}", response_model=CollectionDetailResponse)
def get_collection(
    collection_id: int, db: Session = Depends(_safe_get_db)
) -> CollectionDetailResponse:
    col = _get_collection_or_404(collection_id, db)
    return CollectionDetailResponse(
        id=col.id,
        name=col.name,
        description=col.description,
        source_count=len(col.sources),
        created_at=col.created_at,
        updated_at=col.updated_at,
        sources=[SourceResponse.model_validate(s) for s in col.sources],
    )


@router.patch("/{collection_id}", response_model=CollectionResponse)
def update_collection(
    collection_id: int, payload: CollectionUpdate, db: Session = Depends(_safe_get_db)
) -> CollectionResponse:
    col = _get_collection_or_404(collection_id, db)
    if payload.name is not None:
        col.name = payload.name.strip()
    if payload.description is not None:
        col.description = payload.description.strip() or None
    db.commit()
    db.refresh(col)
    return _to_response(col)


@router.delete("/{collection_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_collection(collection_id: int, db: Session = Depends(_safe_get_db)) -> None:
    col = _get_collection_or_404(collection_id, db)
    db.delete(col)
    db.commit()


@router.post("/{collection_id}/sources/{source_id}", response_model=CollectionDetailResponse)
def add_source_to_collection(
    collection_id: int, source_id: int, db: Session = Depends(_safe_get_db)
) -> CollectionDetailResponse:
    col = _get_collection_or_404(collection_id, db)
    source = db.execute(select(Source).where(Source.id == source_id)).scalar_one_or_none()
    if source is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Source with ID {source_id} was not found.",
        )
    if all(existing.id != source.id for existing in col.sources):
        col.sources.append(source)
        db.commit()
        db.refresh(col)
    return CollectionDetailResponse(
        id=col.id,
        name=col.name,
        description=col.description,
        source_count=len(col.sources),
        created_at=col.created_at,
        updated_at=col.updated_at,
        sources=[SourceResponse.model_validate(s) for s in col.sources],
    )


@router.delete("/{collection_id}/sources/{source_id}", response_model=CollectionDetailResponse)
def remove_source_from_collection(
    collection_id: int, source_id: int, db: Session = Depends(_safe_get_db)
) -> CollectionDetailResponse:
    col = _get_collection_or_404(collection_id, db)
    col.sources = [s for s in col.sources if s.id != source_id]
    db.commit()
    db.refresh(col)
    return CollectionDetailResponse(
        id=col.id,
        name=col.name,
        description=col.description,
        source_count=len(col.sources),
        created_at=col.created_at,
        updated_at=col.updated_at,
        sources=[SourceResponse.model_validate(s) for s in col.sources],
    )
