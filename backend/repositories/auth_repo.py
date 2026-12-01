import datetime
from typing import Any
from sqlalchemy.orm import Session

from database.models.audit_log import AuditLog
from database.models.profile import Profile
from database.models.session import UserSession
from database.models.user import User


def normalize_phone(phone: str) -> str:
    digits = "".join(ch for ch in phone.strip() if ch.isdigit() or ch == "+")
    if not digits.startswith("+"):
        only_digits = "".join(ch for ch in digits if ch.isdigit())
        if len(only_digits) == 10:
            return "+91" + only_digits
        return "+" + only_digits
    return digits


def get_user_by_email(db: Session, email: str) -> User | None:
    return db.query(User).filter(User.email == email.lower()).first()


def get_user_by_phone(db: Session, phone: str) -> User | None:
    norm = normalize_phone(phone)
    return db.query(User).filter(User.phone == norm).first()


def get_user_by_id(db: Session, user_id: int) -> User | None:
    return db.query(User).filter(User.id == user_id).first()


def create_user(
    db: Session,
    name: str,
    email: str,
    password_hash: str,
    role: str = "user",
    phone: str | None = None,
) -> User:
    user = User(
        name=name,
        email=email.lower(),
        phone=normalize_phone(phone) if phone else None,
        password_hash=password_hash,
        role=role,
        is_active=True,
        created_at=datetime.datetime.now(datetime.timezone.utc),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def update_last_login(db: Session, user: User) -> None:
    user.last_login_at = datetime.datetime.now(datetime.timezone.utc)
    db.commit()


def update_password(db: Session, user: User, password_hash: str) -> None:
    user.password_hash = password_hash
    db.commit()


def create_session(db: Session, user_id: int, token_hash: str, expires_at: datetime.datetime) -> UserSession:
    user_session = UserSession(
        user_id=user_id,
        token_hash=token_hash,
        created_at=datetime.datetime.now(datetime.timezone.utc),
        expires_at=expires_at,
    )
    db.add(user_session)
    db.commit()
    db.refresh(user_session)
    return user_session


def get_session_by_token_hash(db: Session, token_hash: str) -> UserSession | None:
    now = datetime.datetime.now(datetime.timezone.utc)
    # Check both token match and not expired
    session = db.query(UserSession).filter(UserSession.token_hash == token_hash).first()
    if session is None:
        return None
    # Ensure timezone aware comparison
    expires_at = session.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=datetime.timezone.utc)
    if expires_at < now:
        db.delete(session)
        db.commit()
        return None
    return session


def delete_session_by_token_hash(db: Session, token_hash: str) -> None:
    db.query(UserSession).filter(UserSession.token_hash == token_hash).delete()
    db.commit()


def delete_other_user_sessions(db: Session, user_id: int, current_token_hash: str) -> None:
    db.query(UserSession).filter(
        UserSession.user_id == user_id,
        UserSession.token_hash != current_token_hash,
    ).delete()
    db.commit()


def delete_all_user_sessions(db: Session, user_id: int) -> None:
    db.query(UserSession).filter(UserSession.user_id == user_id).delete()
    db.commit()


def log_audit_event(db: Session, user_id: int | None, event: str, meta: dict[str, Any] | None = None) -> None:
    log = AuditLog(
        user_id=user_id,
        event=event,
        created_at=datetime.datetime.now(datetime.timezone.utc),
        meta=meta,
    )
    db.add(log)
    db.commit()


def has_profile(db: Session, user_id: int) -> bool:
    return db.query(Profile).filter(Profile.user_id == user_id).first() is not None


def delete_user(db: Session, user: User) -> None:
    db.delete(user)
    db.commit()

