from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from backend.core import config
from backend.dependencies import (
    get_current_session_context,
    get_current_user,
    get_db,
    verify_csrf_header,
)
from backend.repositories import auth_repo
from backend.schemas.auth import (
    AuthResponse,
    ChangePasswordRequest,
    DeleteAccountRequest,
    LoginRequest,
    MessageResponse,
    RegisterRequest,
    UserResponse,
)
from backend.services.auth import (
    dummy_verify_password,
    generate_session_token,
    get_session_expiry,
    hash_password,
    hash_session_token,
    verify_password,
)
from database.models.session import UserSession
from database.models.user import User

router = APIRouter(prefix="/api", tags=["auth"])
is_production = config.APP_ENV.lower() == "production"


def _set_session_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        key="fitwise_session",
        value=token,
        max_age=7 * 24 * 3600,
        httponly=True,
        samesite="lax",
        secure=is_production,
        path="/",
    )


@router.post(
    "/auth/register",
    status_code=status.HTTP_201_CREATED,
    response_model=MessageResponse,
    dependencies=[Depends(verify_csrf_header)],
)
async def register(
    payload: RegisterRequest,
    response: Response,
    db: Session = Depends(get_db),
):
    existing = auth_repo.get_user_by_email(db, payload.email)
    if existing:
        # Generic error message to prevent account enumeration
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Registration could not be completed with this email.",
        )

    if payload.phone and auth_repo.get_user_by_phone(db, payload.phone):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This mobile number is already registered.",
        )

    pw_hash = hash_password(payload.password)
    user = auth_repo.create_user(
        db, payload.name, payload.email, pw_hash, phone=payload.phone
    )

    # Automatically start session upon registration
    token = generate_session_token()
    token_hash = hash_session_token(token)
    expires_at = get_session_expiry()
    auth_repo.create_session(db, user.id, token_hash, expires_at)
    auth_repo.log_audit_event(db, user.id, "login_success")

    _set_session_cookie(response, token)
    return {"message": "Account created"}


@router.post(
    "/auth/login",
    response_model=AuthResponse,
    dependencies=[Depends(verify_csrf_header)],
)
async def login(
    payload: LoginRequest,
    response: Response,
    db: Session = Depends(get_db),
):
    user = auth_repo.get_user_by_email(db, payload.email)
    if user is None:
        dummy_verify_password(payload.password)
        auth_repo.log_audit_event(db, None, "login_failed")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email or password is incorrect",
        )

    if not verify_password(user.password_hash, payload.password) or not user.is_active:
        auth_repo.log_audit_event(db, user.id, "login_failed")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email or password is incorrect",
        )

    auth_repo.update_last_login(db, user)
    token = generate_session_token()
    token_hash = hash_session_token(token)
    expires_at = get_session_expiry()
    auth_repo.create_session(db, user.id, token_hash, expires_at)
    auth_repo.log_audit_event(db, user.id, "login_success")

    _set_session_cookie(response, token)
    has_profile = auth_repo.has_profile(db, user.id)

    return {
        "user": {
            "id": user.id,
            "name": user.name,
            "email": user.email,
            "role": user.role,
            "has_profile": has_profile,
        },
        "has_profile": has_profile,
    }


@router.post(
    "/auth/logout",
    response_model=MessageResponse,
    dependencies=[Depends(verify_csrf_header)],
)
async def logout(
    response: Response,
    context: tuple[User, UserSession] = Depends(get_current_session_context),
    db: Session = Depends(get_db),
):
    user, session = context
    auth_repo.delete_session_by_token_hash(db, session.token_hash)
    auth_repo.log_audit_event(db, user.id, "logout")
    response.delete_cookie(key="fitwise_session", path="/")
    return {"message": "Logged out"}


@router.get("/auth/me", response_model=UserResponse)
async def me(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    has_profile = auth_repo.has_profile(db, current_user.id)
    return {
        "id": current_user.id,
        "name": current_user.name,
        "email": current_user.email,
        "role": current_user.role,
        "has_profile": has_profile,
    }


@router.post(
    "/auth/change-password",
    response_model=MessageResponse,
    dependencies=[Depends(verify_csrf_header)],
)
async def change_password(
    payload: ChangePasswordRequest,
    context: tuple[User, UserSession] = Depends(get_current_session_context),
    db: Session = Depends(get_db),
):
    user, session = context
    if not verify_password(user.password_hash, payload.current_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Current password is incorrect.",
        )

    new_pw_hash = hash_password(payload.new_password)
    auth_repo.update_password(db, user, new_pw_hash)
    auth_repo.delete_other_user_sessions(db, user.id, session.token_hash)
    auth_repo.log_audit_event(db, user.id, "password_changed")

    return {"message": "Password changed successfully"}


@router.delete(
    "/account",
    response_model=MessageResponse,
    dependencies=[Depends(verify_csrf_header)],
)
async def delete_account(
    payload: DeleteAccountRequest,
    response: Response,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(current_user.password_hash, payload.password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Password is incorrect.",
        )

    auth_repo.log_audit_event(db, current_user.id, "account_deleted")
    auth_repo.delete_user(db, current_user)
    response.delete_cookie(key="fitwise_session", path="/")

    return {"message": "Account deleted"}

