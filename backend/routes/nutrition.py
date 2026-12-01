from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from backend.calculations.body import compute_body_analysis
from backend.calculations.diet_plan import build_diet_plan
from backend.dependencies import get_current_user, get_db
from backend.repositories import food_repo, profile_repo
from backend.schemas.diet import DietPlanResponse, FoodItemResponse, FoodSearchResponse
from database.models.user import User

router = APIRouter(prefix="/api", tags=["nutrition"])


@router.get("/foods", response_model=FoodSearchResponse)
async def get_foods(
    q: str | None = Query(None, max_length=40),
    diet: str | None = Query(None),
    meal_type: str | None = Query(None),
    limit: int = Query(30, ge=1, le=100),
    offset: int = Query(0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    items, total = food_repo.search_foods(
        db=db,
        q=q,
        diet=diet,
        meal_type=meal_type,
        limit=limit,
        offset=offset,
    )

    food_list = [
        FoodItemResponse(
            id=item.id,
            name=item.name,
            serving_desc=item.serving_desc,
            calories=float(item.calories),
            protein_g=float(item.protein_g),
            carbs_g=float(item.carbs_g),
            fat_g=float(item.fat_g),
            fiber_g=float(item.fiber_g),
            category=item.category,
            veg_type=item.veg_type,
            meal_type=item.meal_type,
        )
        for item in items
    ]

    return {"items": food_list, "total": total}


@router.get("/diet-plan", response_model=DietPlanResponse)
async def get_diet_plan(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = profile_repo.get_profile_by_user_id(db, current_user.id)
    if profile is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profile not found. Please complete your profile to view your personalized diet plan.",
        )

    analysis = compute_body_analysis(
        dob=profile.date_of_birth,
        sex=profile.sex,
        height_cm=profile.height_cm,
        weight_kg=profile.weight_kg,
        activity=profile.activity,
        goal=profile.goal,
    )

    all_foods = food_repo.get_all_foods(db)
    food_dicts = [
        {
            "id": f.id,
            "name": f.name,
            "serving_desc": f.serving_desc,
            "calories": float(f.calories),
            "protein_g": float(f.protein_g),
            "carbs_g": float(f.carbs_g),
            "fat_g": float(f.fat_g),
            "fiber_g": float(f.fiber_g),
            "category": f.category,
            "veg_type": f.veg_type,
            "meal_type": f.meal_type,
        }
        for f in all_foods
    ]

    diet_plan = build_diet_plan(
        target_kcal=analysis["target_kcal"],
        target_protein_g=analysis["protein_g"],
        user_diet=profile.diet or "vegetarian",
        all_foods=food_dicts,
        restrictions=profile.restrictions,
        goal=profile.goal or "general_fitness",
    )

    return diet_plan

