import base64
import json
import threading
import time
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, Request, Response, WebSocket, WebSocketDisconnect
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy import desc
from sqlalchemy.orm import Session

from backend.dependencies import get_db, verify_csrf_header
from backend.repositories.auth_repo import get_session_by_token_hash
from backend.services.auth import hash_session_token
from backend.services.pose_analyzer import (
    CV2_AVAILABLE,
    SUPPORTED_EXERCISES,
    ExerciseSessionTracker,
    analyze_bgr_frame,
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


_LOCAL_CAM_LOCK = threading.Lock()
_LOCAL_CAM_ACTIVE = False
_LOCAL_CAM_PAUSED = False
_LOCAL_TRACKER = ExerciseSessionTracker("squats")
_LOCAL_TELEMETRY: Dict[str, Any] = {
    "active": False,
    "detected": False,
    "fps": 0,
    "visibility_pct": 0,
    "rep_count": 0,
    "correct_reps": 0,
    "incorrect_reps": 0,
    "state": "STANDING",
    "status": "IDLE",
    "angles": {},
    "feedback": [],
    "summary": {},
    "error": None,
}
_SKELETON_EDGES = [
    (5, 6), (5, 7), (7, 9), (6, 8), (8, 10),
    (5, 11), (6, 12), (11, 12), (11, 13), (13, 15), (12, 14), (14, 16),
]


def _draw_cv_overlay(frame: Any, result: dict) -> None:
    import cv2

    h, w = frame.shape[:2]
    lms = result.get("landmarks") or []
    angles = result.get("angles") or {}
    if len(lms) >= 17:
        for a, b in _SKELETON_EDGES:
            pa, pb = lms[a], lms[b]
            if pa.get("visibility", 0) > 0.30 and pb.get("visibility", 0) > 0.30:
                cv2.line(
                    frame,
                    (int(pa["x"] * w), int(pa["y"] * h)),
                    (int(pb["x"] * w), int(pb["y"] * h)),
                    (94, 197, 34),
                    3,
                )
        for idx in range(5, 17):
            p = lms[idx]
            if p.get("visibility", 0) > 0.30:
                cv2.circle(frame, (int(p["x"] * w), int(p["y"] * h)), 5, (0, 230, 255), -1)

        angle_labels = [
            (7, "left_elbow"),
            (8, "right_elbow"),
            (11, "left_hip"),
            (12, "right_hip"),
            (13, "left_knee"),
            (14, "right_knee"),
        ]
        for idx, key in angle_labels:
            val = angles.get(key)
            p = lms[idx]
            if val is not None and p.get("visibility", 0) > 0.30:
                px, py = int(p["x"] * w) + 8, int(p["y"] * h) - 6
                cv2.putText(frame, f"{val}d", (px, py), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 0, 0), 3)
                cv2.putText(frame, f"{val}d", (px, py), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1)

    # Compact live HUD pill on top-left of video
    ex_label = result.get("exercise_label", "EXERCISE")
    reps = result.get("rep_count", 0)
    state = result.get("state", "STANDING")
    fb_list = result.get("feedback") or []
    fb_text = fb_list[0]["text"] if fb_list else "Ready"
    fb_color = (94, 197, 34)
    if fb_list and fb_list[0].get("color") == "red":
        fb_color = (68, 68, 239)
    elif fb_list and fb_list[0].get("color") == "orange":
        fb_color = (11, 158, 245)

    cv2.rectangle(frame, (8, 8), (w - 8, 56), (15, 23, 42), -1)
    cv2.putText(
        frame,
        f"{ex_label} | REPS: {reps:02d} | {state}",
        (16, 28),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.55,
        (255, 255, 255),
        2,
    )
    cv2.putText(
        frame,
        fb_text[:52],
        (16, 48),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.48,
        fb_color,
        1,
    )


_LOCAL_CAM_THREAD: Optional[threading.Thread] = None
_LOCAL_LATEST_JPEG: Optional[bytes] = None


def _camera_worker() -> None:
    global _LOCAL_CAM_ACTIVE, _LOCAL_LATEST_JPEG, _LOCAL_TELEMETRY
    import cv2

    cap = cv2.VideoCapture(0, cv2.CAP_DSHOW)
    if not cap.isOpened():
        cap = cv2.VideoCapture(0)
    if not cap.isOpened():
        with _LOCAL_CAM_LOCK:
            _LOCAL_CAM_ACTIVE = False
            _LOCAL_TELEMETRY["active"] = False
            _LOCAL_TELEMETRY["error"] = "No physical webcam detected on this device."
        return

    cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
    try:
        while _LOCAL_CAM_ACTIVE:
            ok, frame = cap.read()
            if not ok or frame is None:
                time.sleep(0.03)
                continue
            frame = cv2.flip(frame, 1)
            if not _LOCAL_CAM_PAUSED:
                res = analyze_bgr_frame(frame, _LOCAL_TRACKER)
                _draw_cv_overlay(frame, res)
                with _LOCAL_CAM_LOCK:
                    _LOCAL_TELEMETRY = {
                        "active": True,
                        "error": None,
                        **{k: v for k, v in res.items() if k != "landmarks"},
                    }
            ok_jpg, buf = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, 75])
            if ok_jpg:
                _LOCAL_LATEST_JPEG = buf.tobytes()
            time.sleep(0.02)
    finally:
        cap.release()
        with _LOCAL_CAM_LOCK:
            _LOCAL_CAM_ACTIVE = False
            _LOCAL_TELEMETRY["active"] = False


@router.post("/local-webcam/start")
def local_webcam_start(exercise: str = "squats"):
    global _LOCAL_CAM_ACTIVE, _LOCAL_CAM_PAUSED, _LOCAL_CAM_THREAD, _LOCAL_TRACKER
    if not CV2_AVAILABLE:
        return {"started": False, "error": "OpenCV is not available on this server."}
    ex_id = normalize_exercise_id(exercise)
    with _LOCAL_CAM_LOCK:
        if _LOCAL_TRACKER.exercise != ex_id:
            _LOCAL_TRACKER.set_exercise(ex_id)
        _LOCAL_CAM_PAUSED = False
        _LOCAL_TELEMETRY["error"] = None
        if not _LOCAL_CAM_ACTIVE or _LOCAL_CAM_THREAD is None or not _LOCAL_CAM_THREAD.is_alive():
            _LOCAL_CAM_ACTIVE = True
            _LOCAL_CAM_THREAD = threading.Thread(target=_camera_worker, daemon=True)
            _LOCAL_CAM_THREAD.start()
    return {"started": True, "exercise": ex_id}


@router.get("/local-webcam/frame")
def local_webcam_frame():
    jpg = _LOCAL_LATEST_JPEG
    if not jpg:
        return Response(status_code=204)
    return Response(content=jpg, media_type="image/jpeg", headers={"Cache-Control": "no-store"})


@router.get("/local-webcam/stream")
def local_webcam_stream(exercise: str = "squats"):
    local_webcam_start(exercise=exercise)

    def _gen():
        while _LOCAL_CAM_ACTIVE:
            jpg = _LOCAL_LATEST_JPEG
            if jpg:
                yield b"--frame\r\nContent-Type: image/jpeg\r\n\r\n" + jpg + b"\r\n"
            time.sleep(0.04)

    return StreamingResponse(_gen(), media_type="multipart/x-mixed-replace; boundary=frame")


@router.get("/local-webcam/telemetry")
def local_webcam_telemetry(exercise: Optional[str] = None):
    if exercise:
        ex_id = normalize_exercise_id(exercise)
        if _LOCAL_TRACKER.exercise != ex_id:
            _LOCAL_TRACKER.set_exercise(ex_id)
    with _LOCAL_CAM_LOCK:
        return dict(_LOCAL_TELEMETRY)


@router.post("/local-webcam/pause")
def local_webcam_pause(paused: bool = True):
    global _LOCAL_CAM_PAUSED
    with _LOCAL_CAM_LOCK:
        _LOCAL_CAM_PAUSED = paused
        _LOCAL_TELEMETRY["status"] = "PAUSED" if paused else "TRACKING"
    return {"paused": paused}


@router.post("/local-webcam/stop")
def local_webcam_stop():
    global _LOCAL_CAM_ACTIVE
    with _LOCAL_CAM_LOCK:
        _LOCAL_CAM_ACTIVE = False
        _LOCAL_TELEMETRY["active"] = False
        _LOCAL_TELEMETRY["status"] = "STOPPED"
    return {"stopped": True, "summary": _LOCAL_TRACKER.get_summary()}


@router.post("/local-webcam/reset")
def local_webcam_reset():
    with _LOCAL_CAM_LOCK:
        _LOCAL_TRACKER.reset()
        _LOCAL_TELEMETRY.update({"rep_count": 0, "correct_reps": 0, "incorrect_reps": 0, "state": "STANDING"})
    return {"reset": True}
