from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from backend.core.config import get_settings


def _normalize_db_url(url: str) -> str:
    if url.startswith("postgres://"):
        return url.replace("postgres://", "postgresql://", 1)
    return url


engine = create_engine(_normalize_db_url(get_settings().DATABASE_URL))
SessionLocal = sessionmaker(bind=engine, class_=Session, expire_on_commit=False)
