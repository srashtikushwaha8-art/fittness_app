from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.calculations.body import calculate_age
from backend.calculations.fitness_plan import build_fitness_plan
from backend.dependencies import get_current_user, get_db
from backend.repositories import profile_repo
from backend.schemas.fitness import FitnessPlanResponse
from database.models.user import User

router = APIRouter(prefix="/api", tags=["fitness"])


@router.get("/fitness-plan", response_model=FitnessPlanResponse)
async def get_fitness_plan(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = profile_repo.get_profile_by_user_id(db, current_user.id)
    if profile is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profile not found. Please complete your profile to view your fitness plan.",
        )

    age = calculate_age(profile.date_of_birth)
    is_minor = age < 18

    plan = build_fitness_plan(
        goal=profile.goal or "general_fitness",
        experience=profile.experience,
        is_minor=is_minor,
    )

    return plan

