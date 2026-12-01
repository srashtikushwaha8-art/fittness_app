import json
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from backend.dependencies import get_current_user, get_db, verify_csrf_header
from database.models.user import User
from database.models.user_tracker_state import UserTrackerState
from database.session import engine

# Ensure table exists in SQLite/PostgreSQL
UserTrackerState.__table__.create(bind=engine, checkfirst=True)

router = APIRouter(prefix="/api/tracker", tags=["tracker"])


class TrackerStatePayload(BaseModel):
    habits: Optional[List[Dict[str, Any]]] = None
    tasks: Optional[List[Dict[str, Any]]] = None
    mindset: Optional[Dict[str, Any]] = None
    weight_logs: Optional[List[Dict[str, Any]]] = None
    meal_logs: Optional[Dict[str, Any]] = None


def _decode(raw: Optional[str]) -> Any:
    if not raw:
        return None
    try:
        return json.loads(raw)
    except Exception:
        return None


@router.get("/state")
async def get_tracker_state(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = (
        db.query(UserTrackerState)
        .filter(UserTrackerState.user_id == current_user.id)
        .first()
    )
    if row is None:
        return {
            "habits": None,
            "tasks": None,
            "mindset": None,
            "weight_logs": None,
            "meal_logs": None,
        }

    return {
        "habits": _decode(row.habits_json),
        "tasks": _decode(row.tasks_json),
        "mindset": _decode(row.mindset_json),
        "weight_logs": _decode(row.weight_logs_json),
        "meal_logs": _decode(row.meal_logs_json),
    }


@router.put("/state", dependencies=[Depends(verify_csrf_header)])
async def save_tracker_state(
    payload: TrackerStatePayload,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = (
        db.query(UserTrackerState)
        .filter(UserTrackerState.user_id == current_user.id)
        .first()
    )
    if row is None:
        row = UserTrackerState(user_id=current_user.id)
        db.add(row)

    if payload.habits is not None:
        row.habits_json = json.dumps(payload.habits)
    if payload.tasks is not None:
        row.tasks_json = json.dumps(payload.tasks)
    if payload.mindset is not None:
        row.mindset_json = json.dumps(payload.mindset)
    if payload.weight_logs is not None:
        row.weight_logs_json = json.dumps(payload.weight_logs)
    if payload.meal_logs is not None:
        row.meal_logs_json = json.dumps(payload.meal_logs)

    db.commit()
    return {"message": "Tracker state saved"}
