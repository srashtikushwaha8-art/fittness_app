import os
from dataclasses import dataclass
from dotenv import load_dotenv

load_dotenv()

APP_ENV = os.getenv("APP_ENV", "development")
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./fitness.db")
SECRET_KEY = os.getenv("SECRET_KEY", "")
LOG_LEVEL = os.getenv("LOG_LEVEL", "INFO")
ALLOWED_ORIGINS = os.getenv("ALLOWED_ORIGINS", "")
LLM_API_KEY = os.getenv("LLM_API_KEY", "")
LLM_MODEL = os.getenv("LLM_MODEL", "")
FOOD_API_KEY = os.getenv("FOOD_API_KEY", "").strip()


@dataclass(frozen=True)
class Settings:
    DATABASE_URL: str = DATABASE_URL


def get_settings() -> Settings:
    """Return application settings used by runtime configuration consumers."""
    return Settings()
