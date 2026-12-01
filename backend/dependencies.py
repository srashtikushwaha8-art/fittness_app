from typing import Generator
from fastapi import Depends, HTTPException, Request
from sqlalchemy.orm import Session

from backend.repositories.auth_repo import get_session_by_token_hash, get_user_by_id
from backend.services.auth import hash_session_token
from database.models.session import UserSession
from database.models.user import User
from database.session import SessionLocal


def get_db() -> Generator[Session, None, None]:
    """Database session dependency."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


async def verify_csrf_header(request: Request) -> None:
    """Enforce CSRF mitigation via custom header for state-changing API requests."""
    if request.method in ("POST", "PUT", "PATCH", "DELETE"):
        header = request.headers.get("x-requested-with", "").strip().lower()
        if header != "fitwise":
            raise HTTPException(
                status_code=403,
                detail="You are not allowed to perform this action.",
            )


async def get_current_session_context(
    request: Request, db: Session = Depends(get_db)
) -> tuple[User, UserSession]:
    """Retrieve currently authenticated user and active session, or raise 401."""
    token = request.cookies.get("fitwise_session")
    if not token:
        raise HTTPException(
            status_code=401,
            detail="Authentication is required.",
        )

    token_hash = hash_session_token(token)
    session = get_session_by_token_hash(db, token_hash)
    if session is None:
        raise HTTPException(
            status_code=401,
            detail="Authentication is required.",
        )

    user = get_user_by_id(db, session.user_id)
    if user is None or not user.is_active:
        raise HTTPException(
            status_code=401,
            detail="Authentication is required.",
        )

    return user, session


async def get_current_user(
    context: tuple[User, UserSession] = Depends(get_current_session_context),
) -> User:
    """Dependency that returns the current authenticated User."""
    user, _ = context
    return user


async def require_admin(
    current_user: User = Depends(get_current_user),
) -> User:
    """Dependency requiring admin privileges."""
    if current_user.role != "admin":
        raise HTTPException(
            status_code=403,
            detail="You are not allowed to perform this action.",
        )
    return current_user

