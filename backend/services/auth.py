import datetime
import hashlib
import secrets
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError


# Argon2id password hasher with default secure parameters
ph = PasswordHasher()
# Pre-computed dummy hash to prevent user enumeration via timing attack
DUMMY_HASH = ph.hash("fitwise_dummy_password_timing_defense")
SESSION_LIFETIME_DAYS = 7


def hash_password(password: str) -> str:
    """Hash password using Argon2id."""
    return ph.hash(password)


def verify_password(hash_str: str, password: str) -> bool:
    """Verify password against Argon2id hash."""
    try:
        return ph.verify(hash_str, password)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def dummy_verify_password(password: str) -> None:
    """Run dummy verification to prevent timing attacks when user does not exist."""
    try:
        ph.verify(DUMMY_HASH, password)
    except Exception:
        pass


def generate_session_token() -> str:
    """Generate a cryptographically secure random session token."""
    return secrets.token_urlsafe(32)


def hash_session_token(token: str) -> str:
    """Hash session token with SHA-256 for secure database storage."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def get_session_expiry() -> datetime.datetime:
    """Return session expiry time (7 days from now)."""
    return datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=SESSION_LIFETIME_DAYS)

