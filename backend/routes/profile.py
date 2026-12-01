from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.calculations.body import calculate_age, compute_body_analysis
from backend.dependencies import get_current_user, get_db, verify_csrf_header
from backend.repositories import profile_repo
from backend.schemas.profile import (
    AnalysisResponse,
    ProfileResponse,
    ProfileUpdateRequest,
)
from database.models.user import User

router = APIRouter(prefix="/api", tags=["profile"])


@router.get("/profile", response_model=ProfileResponse)
async def get_profile(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = profile_repo.get_profile_by_user_id(db, current_user.id)
    if profile is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profile not found. Please complete your profile first.",
        )

    age = calculate_age(profile.date_of_birth)
    return {
        "id": profile.id,
        "user_id": profile.user_id,
        "date_of_birth": profile.date_of_birth,
        "sex": profile.sex,
        "height_cm": float(profile.height_cm) if profile.height_cm is not None else None,
        "weight_kg": float(profile.weight_kg) if profile.weight_kg is not None else None,
        "activity": profile.activity,
        "goal": profile.goal,
        "diet": profile.diet,
        "restrictions": profile.restrictions,
        "experience": profile.experience,
        "is_minor": age < 18,
    }


@router.put(
    "/profile",
    response_model=ProfileResponse,
    dependencies=[Depends(verify_csrf_header)],
)
async def update_profile(
    payload: ProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = profile_repo.upsert_profile(db, current_user.id, payload.model_dump())
    age = calculate_age(profile.date_of_birth)

    return {
        "id": profile.id,
        "user_id": profile.user_id,
        "date_of_birth": profile.date_of_birth,
        "sex": profile.sex,
        "height_cm": float(profile.height_cm) if profile.height_cm is not None else None,
        "weight_kg": float(profile.weight_kg) if profile.weight_kg is not None else None,
        "activity": profile.activity,
        "goal": profile.goal,
        "diet": profile.diet,
        "restrictions": profile.restrictions,
        "experience": profile.experience,
        "is_minor": age < 18,
    }


@router.get("/analysis", response_model=AnalysisResponse)
async def get_analysis(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = profile_repo.get_profile_by_user_id(db, current_user.id)
    if profile is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profile not found. Please complete your profile first.",
        )

    analysis = compute_body_analysis(
        dob=profile.date_of_birth,
        sex=profile.sex,
        height_cm=profile.height_cm,
        weight_kg=profile.weight_kg,
        activity=profile.activity,
        goal=profile.goal,
    )
    return analysis

