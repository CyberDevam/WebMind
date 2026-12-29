from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.source import Source
from app.models.user import User
from app.schemas.source import SourceCreate, SourceResponse, SourceSaveResponse

router = APIRouter(prefix="/api/v1/sources", tags=["sources"])


def _safe_get_db():
    """Convert missing DB configuration into a clear 503 response."""
    gen = get_db()
    try:
        db = next(gen)
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    try:
        yield db
    finally:
        try:
            next(gen)
        except StopIteration:
            pass


def _get_require_user():
    from app.services.auth import require_user
    return require_user


def _get_user_source_or_404(source_id: int, user_id: int, db: Session) -> Source:
    source = db.execute(
        select(Source).where(Source.id == source_id, Source.user_id == user_id)
    ).scalar_one_or_none()
    if source is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Source with ID {source_id} was not found.",
        )
    return source


from app.services.auth import require_user  # noqa: E402


@router.post("", response_model=SourceSaveResponse, status_code=status.HTTP_201_CREATED)
def create_source(
    payload: SourceCreate,
    db: Session = Depends(_safe_get_db),
    current_user: User = Depends(require_user),
) -> SourceSaveResponse:
    """Save a captured webpage or text selection owned by the authenticated user."""
    normalized_url = str(payload.url)

    existing = db.execute(
        select(Source).where(Source.url == normalized_url, Source.user_id == current_user.id)
    ).scalar_one_or_none()
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "message": "This URL has already been saved to WebMind.",
                "existing_source_id": existing.id,
                "url": existing.url,
            },
        )

    source = Source(
        user_id=current_user.id,
        title=payload.title.strip(),
        url=normalized_url,
        content=payload.content.strip(),
        description=payload.description.strip() if payload.description else None,
        selected_text=payload.selected_text.strip() if payload.selected_text else None,
        source_type=payload.source_type,
        captured_at=payload.captured_at,
    )

    db.add(source)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"message": "This URL has already been saved to WebMind.", "url": normalized_url},
        ) from exc

    db.refresh(source)
    return SourceSaveResponse(
        id=source.id,
        title=source.title,
        url=source.url,
        source_type=source.source_type,
        message="Source saved to WebMind.",
        source=SourceResponse.model_validate(source),
    )


@router.get("", response_model=list[SourceResponse])
def list_sources(
    limit: int = Query(default=200, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(_safe_get_db),
    current_user: User = Depends(require_user),
) -> list[SourceResponse]:
    """List saved sources owned by the authenticated user with pagination."""
    rows = (
        db.execute(
            select(Source)
            .where(Source.user_id == current_user.id)
            .order_by(Source.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        .scalars()
        .all()
    )
    return [SourceResponse.model_validate(row) for row in rows]


@router.get("/{source_id}", response_model=SourceResponse)
def get_source(
    source_id: int,
    db: Session = Depends(_safe_get_db),
    current_user: User = Depends(require_user),
) -> SourceResponse:
    """Return a single saved source owned by the authenticated user."""
    source = _get_user_source_or_404(source_id, current_user.id, db)
    return SourceResponse.model_validate(source)


@router.delete("/{source_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_source(
    source_id: int,
    db: Session = Depends(_safe_get_db),
    current_user: User = Depends(require_user),
) -> None:
    """Delete a saved source owned by the authenticated user."""
    source = _get_user_source_or_404(source_id, current_user.id, db)
    db.delete(source)
    db.commit()
