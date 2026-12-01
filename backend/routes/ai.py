import json
import urllib.request
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from backend.calculations.body import calculate_age, compute_body_analysis
from backend.core import config
from backend.dependencies import get_db, verify_csrf_header
from backend.repositories import auth_repo, profile_repo
from backend.services.auth import hash_session_token

router = APIRouter(prefix="/api/ai", tags=["ai"])


class ChatHistoryItem(BaseModel):
    sender: str
    text: str


class AiChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=1000)
    history: List[ChatHistoryItem] = Field(default_factory=list)
    profile_hint: Optional[Dict[str, Any]] = None


class AiChatResponse(BaseModel):
    text: str
    steps: Optional[List[str]] = None
    source: str
    personalized: bool


def _optional_user_context(request: Request, db: Session) -> Dict[str, Any]:
    token = request.cookies.get("fitwise_session")
    if not token:
        return {}
    session = auth_repo.get_session_by_token_hash(db, hash_session_token(token))
    if not session:
        return {}
    user = auth_repo.get_user_by_id(db, session.user_id)
    if not user:
        return {}
    profile = profile_repo.get_profile_by_user_id(db, user.id)
    ctx: Dict[str, Any] = {"name": user.name}
    if profile:
        analysis = compute_body_analysis(
            dob=profile.date_of_birth,
            sex=profile.sex,
            height_cm=profile.height_cm,
            weight_kg=profile.weight_kg,
            activity=profile.activity,
            goal=profile.goal,
        )
        ctx.update(
            {
                "goal": profile.goal,
                "diet": profile.diet,
                "height_cm": float(profile.height_cm) if profile.height_cm else None,
                "weight_kg": float(profile.weight_kg) if profile.weight_kg else None,
                "bmi": analysis["bmi"],
                "bmi_category": analysis["bmi_category"],
                "target_kcal": analysis["target_kcal"],
                "protein_g": analysis["protein_g"],
                "water_l": analysis["water_l"],
                "is_minor": calculate_age(profile.date_of_birth) < 18,
            }
        )
    return ctx


def _call_external_llm(message: str, ctx: Dict[str, Any]) -> Optional[str]:
    if not config.LLM_API_KEY:
        return None
    model = config.LLM_MODEL or "gemini-2.0-flash"
    system_prompt = (
        "You are FitWise Personal AI Coach. Give concise, practical fitness, nutrition, "
        "and app navigation advice. Never give medical diagnoses. User context: "
        + json.dumps(ctx)
    )
    try:
        if "gemini" in model.lower():
            url = (
                f"https://generativelanguage.googleapis.com/v1beta/models/{model}"
                f":generateContent?key={config.LLM_API_KEY}"
            )
            payload = {
                "contents": [
                    {"role": "user", "parts": [{"text": f"{system_prompt}\n\nUser: {message}"}]}
                ]
            }
            req = urllib.request.Request(
                url,
                data=json.dumps(payload).encode("utf-8"),
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=12) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                return data["candidates"][0]["content"]["parts"][0]["text"]

        # OpenAI-compatible fallback
        req = urllib.request.Request(
            "https://api.openai.com/v1/chat/completions",
            data=json.dumps(
                {
                    "model": model,
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": message},
                    ],
                }
            ).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {config.LLM_API_KEY}",
            },
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=12) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            return data["choices"][0]["message"]["content"]
    except Exception:
        return None


@router.get("/status")
async def ai_status():
    return {
        "llm_configured": bool(config.LLM_API_KEY),
        "model": config.LLM_MODEL or "fitwise-coach-builtin",
    }


def _smart_coach_reply(message: str, ctx: Dict[str, Any]) -> tuple[str, Optional[List[str]]]:
    q = message.lower()
    name = ctx.get("name", "there")
    kcal = ctx.get("target_kcal")
    protein = ctx.get("protein_g")
    water = ctx.get("water_l")
    bmi = ctx.get("bmi")
    goal = (ctx.get("goal") or "general_fitness").replace("_", " ")
    diet = ctx.get("diet") or "balanced"

    if any(k in q for k in ("calorie", "kcal", "macro", "protein", "bmi", "target", "my plan", "weight")):
        if kcal and protein:
            return (
                f"Hi {name}! Based on your saved FitWise profile (Goal: {goal}, BMI: {bmi}), here are your daily targets:",
                [
                    f"Daily Calories: ~{kcal} kcal/day",
                    f"Protein Target: {protein}g/day ({diet} friendly)",
                    f"Hydration: {water}L water/day — track this in Report → Habit Tracker",
                ],
            )
        return (
            f"Hi {name}! Complete your 9-field Person Registration or log in so I can calculate your exact BMI, calories, and protein targets.",
            [
                "Open Settings → Back to Auth / Setup Flow to update your height, weight & goal.",
                "Check Report → Overview for your live BMI gauge and weight trend.",
            ],
        )

    if any(k in q for k in ("opencv", "posture", "camera", "video", "form check")):
        return (
            "The AI & CV tab uses real OpenCV + MediaPipe PoseLandmarker to track 17 joints in real time:",
            [
                "Open 'AI & CV' → choose Live Camera or Upload Video (.mp4/.mov).",
                "Stand 5–6 feet back so your full body is visible in good lighting.",
                "Tap Start Analysis to see live knee/hip/elbow angles, rep count, and form alerts.",
            ],
        )

    if any(k in q for k in ("meal", "diet", "budget", "food", "eat")):
        return (
            f"Your Meal Tracker adapts to your {diet} preference, daily budget, and {goal} goal:",
            [
                "Open the 'Meals' tab and set Meals/Day (2–6), Diet Type, and Budget.",
                "Tap the circle on each meal card as you finish it to track your daily kcal progress.",
                *(
                    [f"Aim for ~{kcal} kcal and {protein}g protein across your meals today."]
                    if kcal and protein
                    else []
                ),
            ],
        )

    if "kickback" in q:
        return (
            "Here is the clean form checklist for Cable Kickbacks:",
            [
                "Hinge forward ~15° holding the frame and brace your core tight.",
                "Extend your leg straight back smoothly and squeeze your glute for 1 second.",
                "Avoid swinging your torso or arching your lower back.",
            ],
        )

    if any(k in q for k in ("calisthenics", "beginner", "pushup", "push-up", "squat", "workout")):
        return (
            f"Here is a clean, joint-friendly routine tailored for {goal}:",
            [
                "Squats or Lunges: 3 sets × 12–15 controlled reps (check depth in AI & CV!).",
                "Incline or Standard Push-ups: 3 sets × 8–12 reps, elbows at ~45°.",
                "Hollow Body Hold / Plank: 3 sets × 30 seconds with braced core.",
            ],
        )

    return (
        f"Hey {name}! I'm your FitWise Personal AI Assistant. Ask me about:",
        [
            "Your daily calories, protein & BMI targets",
            "How to use OpenCV Live Camera or Video Upload posture tracking",
            "Meal planning by budget & diet category",
            "Exercise form steps (e.g. 'How do I do Cable Kickbacks?')",
        ],
    )


@router.post(
    "/chat",
    response_model=AiChatResponse,
    dependencies=[Depends(verify_csrf_header)],
)
async def ai_chat(
    payload: AiChatRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    ctx = _optional_user_context(request, db)
    personalized = bool(ctx.get("target_kcal"))

    if not ctx and payload.profile_hint:
        ctx = {
            "name": payload.profile_hint.get("name", "there"),
            "goal": payload.profile_hint.get("goal", "general_fitness"),
        }

    llm_text = _call_external_llm(payload.message, ctx)
    if llm_text:
        return AiChatResponse(
            text=llm_text,
            steps=None,
            source="llm",
            personalized=personalized,
        )

    text, steps = _smart_coach_reply(payload.message, ctx)
    return AiChatResponse(
        text=text,
        steps=steps,
        source="fitwise-coach",
        personalized=personalized,
    )
