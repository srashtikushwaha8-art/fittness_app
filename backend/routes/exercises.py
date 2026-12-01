import json
import random
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, HTTPException, Query

BASE = Path(__file__).resolve().parent.parent

CREDIT = (
    "Open Exercises Dataset by Laurent Wu, licensed under CC BY 4.0 "
    "(https://creativecommons.org/licenses/by/4.0/). "
    "Modified: Hinglish instructions added."
)
REPO_URL = "https://github.com/laurentwu/open-exercises-dataset"
LICENSE_URL = "https://creativecommons.org/licenses/by/4.0/"

_EN_FILE = BASE / "data" / "en.json"
_HINGLISH_FILE = BASE / "data" / "hinglish.json"

_raw = json.loads(_EN_FILE.read_text(encoding="utf-8")) if _EN_FILE.exists() else []
if isinstance(_raw, dict):
    _raw = _raw.get("exercises", list(_raw.values()))
EXERCISES = [e for e in _raw if isinstance(e, dict) and "id" in e]
BY_ID = {e["id"]: e for e in EXERCISES}

OVERLAY = (
    json.loads(_HINGLISH_FILE.read_text(encoding="utf-8"))
    if _HINGLISH_FILE.exists()
    else {}
)

router = APIRouter(prefix="/api/exercises", tags=["exercises"])


def _shape(ex: dict, lang: str) -> dict:
    out = dict(ex)
    extra = OVERLAY.get(ex["id"], {})
    if lang == "hinglish":
        for key in ("name", "steps", "tips"):
            if key in extra:
                out[key] = extra[key]
        out["lang_applied"] = "hinglish" if any(k in extra for k in ("name", "steps", "tips")) else "en"
    else:
        out["lang_applied"] = "en"
    if "level" in extra:
        out["level"] = extra["level"]
    rel = ex.get("media") or f"media/{ex['id']}.gif"
    out["gif_url"] = "/" + rel.lstrip("/")
    return out


@router.get("/credit")
async def exercises_credit():
    return {
        "credit": CREDIT,
        "repo_url": REPO_URL,
        "license_url": LICENSE_URL,
        "total_exercises": len(EXERCISES),
    }


@router.get("/filters")
async def exercises_filters():
    muscles = sorted(
        {
            str(m)
            for e in EXERCISES
            for m in (
                list(e.get("muscles", {}).get("primary", []))
                + list(e.get("regions", []))
            )
        }
    )
    equipment = sorted(
        {str(eq) for e in EXERCISES for eq in e.get("equipment", [])}
    )
    return {
        "muscles": muscles,
        "equipment": equipment,
        "levels": ["beginner", "advanced"],
    }


@router.get("/random")
async def random_exercise(lang: str = Query("en")):
    if not EXERCISES:
        raise HTTPException(404, "No exercises loaded")
    return {**_shape(random.choice(EXERCISES), lang), "credit": CREDIT}


@router.get("")
async def list_exercises(
    muscle: Optional[str] = Query(None, description="chest, triceps, glutes ..."),
    equipment: Optional[str] = Query(None, description="barbell, dumbbell, none ..."),
    category: Optional[str] = Query(None, description="strength, cardio ..."),
    level: Optional[str] = Query(None, description="beginner / advanced (from hinglish.json)"),
    q: Optional[str] = Query(None, description="search by name or alias"),
    lang: str = Query("en", description="en or hinglish"),
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
):
    result = EXERCISES
    if muscle:
        m = muscle.lower()

        def has_muscle(e: dict) -> bool:
            mus = e.get("muscles", {})
            pool = (
                list(mus.get("primary", []))
                + list(mus.get("secondary", []))
                + list(e.get("regions", []))
            )
            return any(m in str(x).lower() for x in pool)

        result = [e for e in result if has_muscle(e)]

    if equipment:
        eq = equipment.lower()
        if eq == "none":
            result = [e for e in result if not e.get("equipment")]
        else:
            result = [
                e
                for e in result
                if any(eq in str(x).lower() for x in e.get("equipment", []))
            ]

    if category:
        result = [
            e for e in result if str(e.get("category", "")).lower() == category.lower()
        ]

    if level:
        result = [
            e for e in result if OVERLAY.get(e["id"], {}).get("level") == level.lower()
        ]

    if q:
        s = q.lower()

        def match(e: dict) -> bool:
            names = [str(e.get("name", ""))] + [str(a) for a in e.get("aliases", [])]
            names.append(str(OVERLAY.get(e["id"], {}).get("name", "")))
            return any(s in n.lower() for n in names)

        result = [e for e in result if match(e)]

    page = result[offset : offset + limit]
    return {
        "total": len(result),
        "count": len(page),
        "results": [_shape(e, lang) for e in page],
        "credit": CREDIT,
        "repo_url": REPO_URL,
        "license_url": LICENSE_URL,
    }


@router.get("/{exercise_id}")
async def get_exercise(exercise_id: str, lang: str = Query("en")):
    ex = BY_ID.get(exercise_id)
    if not ex:
        raise HTTPException(404, "Exercise not found")
    return {**_shape(ex, lang), "credit": CREDIT}
