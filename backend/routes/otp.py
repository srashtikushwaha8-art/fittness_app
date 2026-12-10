import hashlib
import os
import secrets
import time
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel, Field
from sqlalchemy import Float, Integer, String, inspect, text
from sqlalchemy.orm import Mapped, Session, mapped_column

from backend.core import config
from backend.dependencies import get_db, verify_csrf_header
from backend.repositories import auth_repo
from backend.schemas.auth import COMMON_PASSWORDS
from backend.services.auth import (
    generate_session_token,
    get_session_expiry,
    hash_password,
    hash_session_token,
)
from backend.services.otp_delivery import (
    mask_email,
    mask_phone,
    send_email_otp,
    send_sms_otp,
)
from database.models.base import Base
from database.session import engine


class OtpRecord(Base):
    __tablename__ = "otp_codes"

    contact: Mapped[str] = mapped_column(String(255), primary_key=True)
    code_hash: Mapped[str] = mapped_column(String(128), nullable=False)
    expires_at: Mapped[float] = mapped_column(Float, nullable=False)
    last_sent_at: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    attempts: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    purpose: Mapped[str] = mapped_column(String(20), default="login", nullable=False)


def _ensure_schema() -> None:
    OtpRecord.__table__.create(bind=engine, checkfirst=True)
    with engine.begin() as conn:
        inspector = inspect(conn)
        if inspector.has_table("users"):
            cols = {c["name"] for c in inspector.get_columns("users")}
            if "phone" not in cols:
                conn.execute(text("ALTER TABLE users ADD COLUMN phone VARCHAR(24)"))
        if inspector.has_table("otp_codes"):
            otp_cols = {c["name"] for c in inspector.get_columns("otp_codes")}
            if "last_sent_at" not in otp_cols:
                conn.execute(text("ALTER TABLE otp_codes ADD COLUMN last_sent_at FLOAT DEFAULT 0.0"))


_ensure_schema()

router = APIRouter(prefix="/api/auth", tags=["auth-otp"])

_OTP_TTL_SECONDS = 300
_RESEND_COOLDOWN_SECONDS = 30
_MAX_ATTEMPTS = 5
_is_production = config.APP_ENV.lower() == "production"


def _validate_mobile(raw: str) -> str:
    digits_only = "".join(ch for ch in raw if ch.isdigit())
    if len(digits_only) < 10 or len(digits_only) > 15:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please enter a valid 10-to-15 digit mobile number.",
        )
    return auth_repo.normalize_phone(raw)


def _hash_code(key: str, code: str) -> str:
    return hashlib.sha256(f"{key}:{code}:{config.SECRET_KEY}".encode("utf-8")).hexdigest()


class OtpSendRequest(BaseModel):
    mobile_number: Optional[str] = Field(default=None, min_length=4, max_length=32)
    contact: Optional[str] = Field(default=None, min_length=4, max_length=254)
    purpose: Literal["login", "register", "reset"] = "login"


class OtpSendResponse(BaseModel):
    message: str
    masked_phone: Optional[str] = None
    masked_email: Optional[str] = None
    sms_sent: bool
    email_sent: bool
    expires_in: int
    cooldown_seconds: int
    dev_otp: Optional[str] = None


class OtpVerifyRequest(BaseModel):
    mobile_number: Optional[str] = Field(default=None, min_length=4, max_length=32)
    contact: Optional[str] = Field(default=None, min_length=4, max_length=254)
    code: str = Field(..., min_length=4, max_length=6)
    purpose: Literal["login", "register", "reset"] = "login"


class OtpVerifyResponse(BaseModel):
    verified: bool
    message: str
    user: Optional[dict] = None
    has_profile: Optional[bool] = None


class ResetPasswordRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=254)
    code: str = Field(..., min_length=4, max_length=6)
    new_password: str = Field(..., min_length=10, max_length=128)


@router.post(
    "/otp/send",
    response_model=OtpSendResponse,
    dependencies=[Depends(verify_csrf_header)],
)
async def send_otp(payload: OtpSendRequest, db: Session = Depends(get_db)):
    raw_input = (payload.mobile_number or payload.contact or "").strip()
    if not raw_input:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Mobile number is required.",
        )

    # Resolve user & channels
    target_phone: Optional[str] = None
    target_email: Optional[str] = None

    if "@" in raw_input:
        user = auth_repo.get_user_by_email(db, raw_input)
        if user is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No account found with this email address.",
            )
        target_email = user.email
        target_phone = user.phone
        key = user.email.lower()
    else:
        norm_phone = _validate_mobile(raw_input)
        user = auth_repo.get_user_by_phone(db, norm_phone)
        if user is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No account found with this mobile number. Please register first.",
            )
        target_phone = user.phone or norm_phone
        target_email = user.email
        key = target_phone

    # Enforce resend cooldown
    now = time.time()
    record = db.query(OtpRecord).filter(OtpRecord.contact == key).first()
    if record and (now - record.last_sent_at) < _RESEND_COOLDOWN_SECONDS:
        wait_sec = int(_RESEND_COOLDOWN_SECONDS - (now - record.last_sent_at)) + 1
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Please wait {wait_sec}s before requesting another OTP.",
        )

    code = str(secrets.randbelow(9000) + 1000)

    sms_sent, sms_err = (send_sms_otp(target_phone, code) if target_phone else (False, "No mobile number on file."))
    email_sent, email_err = (send_email_otp(target_email, code) if target_email else (False, "No email on file."))

    dev_otp: Optional[str] = None
    if not sms_sent and not email_sent:
        if _is_production or os.getenv("PYTEST_CURRENT_TEST"):
            reasons = "; ".join(r for r in (sms_err, email_err) if r)
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=f"Unable to deliver OTP. {reasons}",
            )
        # Local development fallback when Twilio/SMTP env vars are not configured
        dev_otp = code

    if record is None:
        record = OtpRecord(
            contact=key,
            code_hash=_hash_code(key, code),
            expires_at=now + _OTP_TTL_SECONDS,
            last_sent_at=now,
            attempts=0,
            purpose=payload.purpose,
        )
        db.add(record)
    else:
        record.code_hash = _hash_code(key, code)
        record.expires_at = now + _OTP_TTL_SECONDS
        record.last_sent_at = now
        record.attempts = 0
        record.purpose = payload.purpose
    db.commit()

    return OtpSendResponse(
        message="OTP sent to your registered mobile number and email.",
        masked_phone=mask_phone(target_phone) if target_phone else None,
        masked_email=mask_email(target_email) if target_email else None,
        sms_sent=sms_sent,
        email_sent=email_sent,
        expires_in=_OTP_TTL_SECONDS,
        cooldown_seconds=_RESEND_COOLDOWN_SECONDS,
        dev_otp=dev_otp,
    )


@router.post(
    "/otp/verify",
    response_model=OtpVerifyResponse,
    dependencies=[Depends(verify_csrf_header)],
)
async def verify_otp(
    payload: OtpVerifyRequest,
    response: Response,
    db: Session = Depends(get_db),
):
    raw_input = (payload.mobile_number or payload.contact or "").strip()
    if not raw_input:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Mobile number is required.",
        )

    if "@" in raw_input:
        key = raw_input.lower()
        user = auth_repo.get_user_by_email(db, key)
    else:
        key = _validate_mobile(raw_input)
        user = auth_repo.get_user_by_phone(db, key)

    entry = db.query(OtpRecord).filter(OtpRecord.contact == key).first()
    if not entry or time.time() > entry.expires_at:
        if entry:
            db.delete(entry)
            db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="OTP expired or not found. Please request a new code.",
        )

    entry.attempts += 1
    if entry.attempts > _MAX_ATTEMPTS:
        db.delete(entry)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many failed attempts. Please request a new OTP.",
        )

    if _hash_code(key, payload.code.strip()) != entry.code_hash:
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Incorrect OTP code.",
        )

    # Prevent OTP reuse for login/register; keep until reset-password consumes it for reset
    if payload.purpose != "reset":
        db.delete(entry)

    user_data = None
    has_profile = None
    if payload.purpose == "login" and user is not None:
        if not user.is_active:
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Account is inactive.",
            )
        auth_repo.update_last_login(db, user)
        token = generate_session_token()
        auth_repo.create_session(db, user.id, hash_session_token(token), get_session_expiry())
        auth_repo.log_audit_event(db, user.id, "login_success")
        response.set_cookie(
            key="fitwise_session",
            value=token,
            max_age=7 * 24 * 3600,
            httponly=True,
            samesite="lax",
            secure=_is_production,
            path="/",
        )
        has_profile = auth_repo.has_profile(db, user.id)
        user_data = {"id": user.id, "name": user.name, "email": user.email}
    else:
        db.commit()

    return OtpVerifyResponse(
        verified=True,
        message="OTP verified",
        user=user_data,
        has_profile=has_profile,
    )


@router.post(
    "/reset-password",
    dependencies=[Depends(verify_csrf_header)],
)
async def reset_password(
    payload: ResetPasswordRequest,
    db: Session = Depends(get_db),
):
    if payload.new_password.lower() in COMMON_PASSWORDS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This password is too common and easily guessed.",
        )

    key = payload.email.strip().lower()
    entry = db.query(OtpRecord).filter(OtpRecord.contact == key).first()
    if not entry or time.time() > entry.expires_at or _hash_code(key, payload.code.strip()) != entry.code_hash:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired OTP for password reset.",
        )

    user = auth_repo.get_user_by_email(db, key)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No account found with this email.",
        )

    user.password_hash = hash_password(payload.new_password)
    db.delete(entry)
    db.commit()
    return {"message": "Password reset successfully"}
