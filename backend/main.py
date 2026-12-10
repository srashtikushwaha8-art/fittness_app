import time
import uuid
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException as StarletteHTTPException

from database.models.base import Base
import database.models  # noqa: F401 - register all SQLAlchemy models
from database.session import engine

from backend.core import config
from backend.core.errors import (
    error_response, http_exception_handler, unexpected_exception_handler,
    validation_exception_handler,
)
from backend.core.logging import log_request
from backend.routes.ai import router as ai_router
from backend.routes.auth import router as auth_router
from backend.routes.diet_system import router as diet_system_router
from backend.routes.exercises import router as exercises_router
from backend.routes.fitness import router as fitness_router
from backend.routes.images import router as images_router
from backend.routes.nutrition import router as nutrition_router
from backend.routes.otp import router as otp_router
from backend.routes.posture import router as posture_router
from backend.routes.profile import router as profile_router
from backend.routes.supplements import router as supplements_router
from backend.routes.tracker import router as tracker_router
from fastapi.exceptions import RequestValidationError


production = config.APP_ENV.lower() == "production"
app = FastAPI(
    docs_url=None if production else "/docs",
    redoc_url=None if production else "/redoc",
    openapi_url=None if production else "/openapi.json",
)
app.add_exception_handler(StarletteHTTPException, http_exception_handler)
app.add_exception_handler(RequestValidationError, validation_exception_handler)
app.add_exception_handler(Exception, unexpected_exception_handler)

_origins = [o.strip() for o in config.ALLOWED_ORIGINS.split(",") if o.strip()]
for _local in ("http://localhost:5173", "http://127.0.0.1:5173"):
    if _local not in _origins:
        _origins.append(_local)

app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def security_and_request_id(request: Request, call_next):
    request_id = uuid.uuid4().hex
    request.state.request_id = request_id
    started = time.perf_counter()
    try:
        response = await call_next(request)
    except Exception:
        response = error_response(500)
    response.headers["X-Request-ID"] = request_id
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "same-origin"
    response.headers["Permissions-Policy"] = "camera=(self), microphone=(), geolocation=()"
    if production and request.url.path.startswith("/api"):
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
        response.headers["Cache-Control"] = "no-store"
    log_request(request_id, request.method, request.url.path, response.status_code,
                (time.perf_counter() - started) * 1000)
    return response


@app.on_event("startup")
def ensure_database_tables():
    Base.metadata.create_all(bind=engine)


@app.get("/api/health")
async def health():
    return {"status": "ok"}


app.include_router(auth_router)
app.include_router(profile_router)
app.include_router(nutrition_router)
app.include_router(fitness_router)
app.include_router(posture_router)
app.include_router(ai_router)
app.include_router(otp_router)
app.include_router(tracker_router)
app.include_router(exercises_router)
app.include_router(diet_system_router)
app.include_router(supplements_router)
app.include_router(images_router)

# Mount exercise GIF media directory
media_dir = Path(__file__).resolve().parent / "media"
if media_dir.exists():
    app.mount("/media", StaticFiles(directory=media_dir), name="media")


# Keep this mount last so frontend paths cannot shadow API routes.
frontend_root = Path(__file__).resolve().parent.parent / "frontend"
frontend_dist = frontend_root / "dist"
if (frontend_root / "js").exists():
    app.mount("/js", StaticFiles(directory=frontend_root / "js"), name="legacy-js")
static_dir = frontend_dist if frontend_dist.exists() else frontend_root
app.mount("/", StaticFiles(directory=static_dir, html=True), name="frontend")
