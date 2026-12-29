from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models.user import User
from app.routers.sources import _safe_get_db
from app.schemas.auth import AuthTokenResponse, UserLogin, UserRegister, UserResponse
from app.services.auth import (
    create_access_token,
    hash_password,
    require_user,
    verify_password,
)

router = APIRouter(prefix="/api/v1/auth", tags=["auth"])

SESSION_COOKIE_NAME = "webmind_session"


def _set_session_cookie(response: Response, token: str) -> None:
    settings = get_settings()
    is_prod = settings.app_env.lower() == "production"
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=token,
        max_age=settings.auth_token_expire_hours * 3600,
        httponly=True,
        samesite="none" if is_prod else "lax",
        secure=is_prod,
        path="/",
    )


@router.post("/register", response_model=AuthTokenResponse, status_code=status.HTTP_201_CREATED)
def register(
    payload: UserRegister,
    response: Response,
    db: Session = Depends(_safe_get_db),
) -> AuthTokenResponse:
    email = payload.email.strip().lower()
    existing = db.execute(select(User).where(User.email == email)).scalar_one_or_none()
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        email=email,
        full_name=payload.full_name.strip() if payload.full_name else None,
        password_hash=hash_password(payload.password),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    token = create_access_token(user.id, user.email)
    _set_session_cookie(response, token)
    return AuthTokenResponse(
        access_token=token,
        expires_in=get_settings().auth_token_expire_hours * 3600,
        user=UserResponse.model_validate(user),
    )


@router.post("/login", response_model=AuthTokenResponse)
def login(
    payload: UserLogin,
    response: Response,
    db: Session = Depends(_safe_get_db),
) -> AuthTokenResponse:
    email = payload.email.strip().lower()
    user = db.execute(select(User).where(User.email == email)).scalar_one_or_none()
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    token = create_access_token(user.id, user.email)
    _set_session_cookie(response, token)
    return AuthTokenResponse(
        access_token=token,
        expires_in=get_settings().auth_token_expire_hours * 3600,
        user=UserResponse.model_validate(user),
    )


@router.post("/refresh", response_model=AuthTokenResponse)
def refresh_session(
    response: Response,
    current_user: User = Depends(require_user),
) -> AuthTokenResponse:
    token = create_access_token(current_user.id, current_user.email)
    _set_session_cookie(response, token)
    return AuthTokenResponse(
        access_token=token,
        expires_in=get_settings().auth_token_expire_hours * 3600,
        user=UserResponse.model_validate(current_user),
    )


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(response: Response) -> None:
    response.delete_cookie(key=SESSION_COOKIE_NAME, path="/")


@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(require_user)) -> UserResponse:
    return UserResponse.model_validate(current_user)
