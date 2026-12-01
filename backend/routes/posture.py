import base64
import json
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, Request, WebSocket, WebSocketDisconnect
from pydantic import BaseModel, Field
from sqlalchemy import desc
from sqlalchemy.orm import Session

from backend.dependencies import get_db, verify_csrf_header
from backend.repositories.auth_repo import get_session_by_token_hash
from backend.services.auth import hash_session_token
from backend.services.pose_analyzer import (
    SUPPORTED_EXERCISES,
    ExerciseSessionTracker,
    analyze_image_bytes,
    is_cv_ready,
    normalize_exercise_id,
)
from database.models.cv_workout_session import CvWorkoutSession
from database.session import engine

router = APIRouter(prefix="/api/posture", tags=["posture"])


def _ensure_cv_table() -> None:
    CvWorkoutSession.__table__.create(bind=engine, checkfirst=True)


def _optional_user_id(request: Request, db: Session) -> Optional[int]:
    token = request.cookies.get("fitwise_session")
    if not token:
        return None
    session = get_session_by_token_hash(db, hash_session_token(token))
    return session.user_id if session is not None else None


class FrameAnalyzeRequest(BaseModel):
    image_base64: str
    exercise: str = "squats"


class LandmarkPoint(BaseModel):
    x: float
    y: float
    visibility: float


class FeedbackItem(BaseModel):
    type: str
    color: str = "green"
    text: str


class FrameAnalyzeResponse(BaseModel):
    detected: bool
    engine: str
    landmarks: List[LandmarkPoint]
    angles: Dict[str, int]
    feedback: List[FeedbackItem]
    rep_phase: str
    state: str = "STANDING"
    status: str = "TRACKING"
    visibility_pct: int = 0
    fps: int = 0
    depth_pct: int = 0


class DetectedIssueItem(BaseModel):
    issue: str
    count: int


class SaveWorkoutSessionRequest(BaseModel):
    exercise: str
    total_reps: int = Field(ge=0, le=5000)
    correct_reps: int = Field(ge=0, le=5000, default=0)
    incorrect_reps: int = Field(ge=0, le=5000, default=0)
    duration_sec: int = Field(ge=0, le=86400)
    avg_visibility: float = Field(ge=0.0, le=100.0)
    avg_fps: float = Field(ge=0.0, le=240.0)
    detected_issues: List[DetectedIssueItem] = Field(default_factory=list)


@router.get("/status")
async def posture_status():
    return {
        **is_cv_ready(),
        "exercises": [
            {"id": k, "label": v}
            for k, v in SUPPORTED_EXERCISES.items()
        ],
    }


@router.post("/analyze-frame", response_model=FrameAnalyzeResponse)
async def analyze_frame(payload: FrameAnalyzeRequest):
    raw_b64 = payload.image_base64.split(",")[-1]
    try:
        img_bytes = base64.b64decode(raw_b64)
    except Exception:
        return FrameAnalyzeResponse(
            detected=False,
            engine="opencv-only",
            landmarks=[],
            angles={},
            feedback=[FeedbackItem(type="warn", color="orange", text="Could not decode camera frame.")],
            rep_phase="neutral",
            state="STANDING",
            status="NO FRAME",
        )

    tracker = ExerciseSessionTracker(exercise=normalize_exercise_id(payload.exercise))
    res = analyze_image_bytes(img_bytes, tracker)
    state = res.get("state", "STANDING")
    rep_phase = "down" if state in ("DESCENDING", "BOTTOM") else "up"
    return FrameAnalyzeResponse(
        detected=res["detected"],
        engine=res["engine"],
        landmarks=[LandmarkPoint(**pt) for pt in res.get("landmarks", [])],
        angles=res.get("angles", {}),
        feedback=[FeedbackItem(**fb) for fb in res.get("feedback", [])],
        rep_phase=rep_phase,
        state=state,
        status=res.get("status", "TRACKING"),
        visibility_pct=res.get("visibility_pct", 0),
        fps=res.get("fps", 0),
        depth_pct=res.get("depth_pct", 0),
    )


@router.websocket("/ws")
async def posture_ws(websocket: WebSocket):
    await websocket.accept()
    tracker = ExerciseSessionTracker(exercise="squats")
    try:
        while True:
            raw_msg = await websocket.receive_text()
            try:
                msg: Dict[str, Any] = json.loads(raw_msg)
            except json.JSONDecodeError:
                await websocket.send_json({"error": "Invalid JSON payload"})
                continue

            action = msg.get("action", "frame")
            if action == "config":
                ex = normalize_exercise_id(str(msg.get("exercise", "squats")))
                tracker.reset(ex)
                await websocket.send_json(
                    {
                        "type": "config_ack",
                        "exercise": tracker.exercise,
                        "exercise_label": SUPPORTED_EXERCISES.get(tracker.exercise, "SQUAT"),
                        "rep_count": tracker.rep_count,
                        "state": tracker.state,
                    }
                )
                continue

            if action == "reset":
                tracker.reset()
                await websocket.send_json(
                    {
                        "type": "reset_ack",
                        "exercise": tracker.exercise,
                        "exercise_label": SUPPORTED_EXERCISES.get(tracker.exercise, "SQUAT"),
                        "rep_count": 0,
                        "correct_reps": 0,
                        "incorrect_reps": 0,
                        "state": tracker.state,
                    }
                )
                continue

            if "exercise" in msg:
                req_ex = normalize_exercise_id(str(msg["exercise"]))
                if req_ex != tracker.exercise:
                    tracker.reset(req_ex)

            image_b64 = str(msg.get("image_base64", ""))
            raw_b64 = image_b64.split(",")[-1]
            try:
                img_bytes = base64.b64decode(raw_b64)
            except Exception:
                await websocket.send_json(
                    {
                        "detected": False,
                        "status": "NO FRAME",
                        "feedback": [{"type": "warn", "color": "orange", "text": "Invalid frame data."}],
                    }
                )
                continue

            payload = analyze_image_bytes(img_bytes, tracker)
            await websocket.send_json(payload)
    except WebSocketDisconnect:
        return


@router.post("/sessions", dependencies=[Depends(verify_csrf_header)])
async def save_workout_session(
    payload: SaveWorkoutSessionRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    _ensure_cv_table()
    ex_id = normalize_exercise_id(payload.exercise)
    ex_label = SUPPORTED_EXERCISES.get(ex_id, "SQUAT")
    row = CvWorkoutSession(
        user_id=_optional_user_id(request, db),
        exercise=ex_id,
        exercise_label=ex_label,
        total_reps=payload.total_reps,
        correct_reps=payload.correct_reps,
        incorrect_reps=payload.incorrect_reps,
        duration_sec=payload.duration_sec,
        avg_visibility=round(payload.avg_visibility, 1),
        avg_fps=round(payload.avg_fps, 1),
        detected_issues_json=json.dumps([item.model_dump() for item in payload.detected_issues]),
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return _serialize_session(row)


@router.get("/sessions")
async def list_workout_sessions(
    request: Request,
    limit: int = 15,
    db: Session = Depends(get_db),
):
    _ensure_cv_table()
    user_id = _optional_user_id(request, db)
    query = db.query(CvWorkoutSession)
    if user_id is not None:
        query = query.filter((CvWorkoutSession.user_id == user_id) | (CvWorkoutSession.user_id.is_(None)))
    rows = query.order_by(desc(CvWorkoutSession.created_at), desc(CvWorkoutSession.id)).limit(min(max(limit, 1), 50)).all()
    return {"sessions": [_serialize_session(r) for r in rows]}


def _serialize_session(row: CvWorkoutSession) -> dict:
    try:
        issues = json.loads(row.detected_issues_json or "[]")
    except Exception:
        issues = []
    return {
        "id": row.id,
        "exercise": row.exercise,
        "exercise_label": row.exercise_label,
        "total_reps": row.total_reps,
        "correct_reps": row.correct_reps,
        "incorrect_reps": row.incorrect_reps,
        "duration_sec": row.duration_sec,
        "avg_visibility": row.avg_visibility,
        "avg_fps": row.avg_fps,
        "detected_issues": issues,
        "created_at": row.created_at.isoformat() if row.created_at else None,
    }
