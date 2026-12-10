from datetime import date
from typing import List, Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from backend.calculations.body import compute_body_analysis
from backend.dependencies import get_current_user, get_db, verify_csrf_header
from backend.repositories import auth_repo, diet_system_repo, profile_repo
from backend.services.ai_recommender import generate_ai_diet_recommendations
from backend.services.auth import hash_session_token
from backend.services.food_database import query_food_database
from backend.services.unified_food_service import (
    get_unified_food_detail,
    hydrate_category_if_needed,
    hydrate_search_if_needed,
    list_unified_categories,
    query_unified_foods,
)
from database.models.user import User

router = APIRouter(prefix="/api", tags=["diet-system"])


def _optional_user(request: Request, db: Session) -> Optional[User]:
    token = request.cookies.get("fitwise_session")
    if not token:
        return None
    sess = auth_repo.get_session_by_token_hash(db, hash_session_token(token))
    if not sess:
        return None
    return auth_repo.get_user_by_id(db, sess.user_id)


def _food_to_dict(f) -> dict:
    return {
        "food_id": f.food_id,
        "food_name": f.food_name,
        "food_category": f.food_category,
        "food_region": f.food_region,
        "calories": f.calories,
        "protein": f.protein,
        "carbohydrates": f.carbohydrates,
        "fat": f.fat,
        "fiber": f.fiber,
        "sugar": f.sugar,
        "calcium": f.calcium,
        "iron": f.iron,
        "serving_size": f.serving_size,
        "food_source": f.food_source,
        "preparation_type": f.preparation_type,
        "dietary_tag": f.dietary_tag,
    }


@router.get("/foods/search")
async def search_dataset_foods(
    q: Optional[str] = Query(None, max_length=80),
    region: Optional[str] = Query(None, description="Indian or International"),
    category: Optional[str] = Query(None),
    dietary_tag: Optional[str] = Query(None),
    min_protein: Optional[float] = Query(None, ge=0),
    max_calories: Optional[float] = Query(None, ge=0),
    limit: int = Query(30, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
):
    items, total = diet_system_repo.search_combined_foods(
        db=db,
        q=q,
        region=region,
        category=category,
        dietary_tag=dietary_tag,
        min_protein=min_protein,
        max_calories=max_calories,
        limit=limit,
        offset=offset,
    )
    return {"total": total, "count": len(items), "items": [_food_to_dict(i) for i in items]}


@router.get("/foods/categories")
async def list_food_categories(db: Session = Depends(get_db)):
    return diet_system_repo.get_combined_categories(db)


@router.get("/foods/database")
async def get_food_database(
    category: str = Query("All Foods"),
    q: Optional[str] = Query(None, max_length=80),
    high_protein: bool = Query(False),
    low_carb: bool = Query(False),
    low_fat: bool = Query(False),
    vegetarian: bool = Query(False),
    limit: int = Query(24, ge=1, le=50),
    db: Session = Depends(get_db),
):
    return query_food_database(
        db,
        category=category,
        q=q,
        high_protein=high_protein,
        low_carb=low_carb,
        low_fat=low_fat,
        vegetarian=vegetarian,
        limit=limit,
    )


@router.get("/foods/{food_id}")
async def get_dataset_food(food_id: str, db: Session = Depends(get_db)):
    item = diet_system_repo.get_combined_food_by_id(db, food_id)
    if not item:
        raise HTTPException(status_code=404, detail="Food item not found")
    return _food_to_dict(item)


class NutritionCalculateRequest(BaseModel):
    date_of_birth: date
    sex: Literal["male", "female"] = "male"
    height_cm: float = Field(..., ge=100.0, le=250.0)
    weight_kg: float = Field(..., ge=20.0, le=300.0)
    activity: Literal["sedentary", "light", "moderate", "very_active"] = "moderate"
    goal: Literal["fat_loss", "muscle_gain", "maintenance", "general_fitness"] = "general_fitness"


@router.post("/nutrition/calculate", dependencies=[Depends(verify_csrf_header)])
async def calculate_nutrition(payload: NutritionCalculateRequest):
    return compute_body_analysis(
        dob=payload.date_of_birth,
        sex=payload.sex,
        height_cm=payload.height_cm,
        weight_kg=payload.weight_kg,
        activity=payload.activity,
        goal=payload.goal,
    )


class RecommendationGenerateRequest(BaseModel):
    goal: Literal["fat_loss", "muscle_gain", "maintenance", "general_fitness", "weight_gain"] = "general_fitness"
    dietary_preference: Literal["vegetarian", "vegan", "non_vegetarian", "eggetarian"] = "vegetarian"
    cuisine: Literal["indian", "international", "both"] = "both"
    allergies: List[str] = Field(default_factory=list)
    dislikes: List[str] = Field(default_factory=list)
    target_kcal: Optional[int] = Field(default=None, ge=1000, le=6000)
    protein_g: Optional[int] = Field(default=None, ge=20, le=400)
    carbs_g: Optional[int] = Field(default=None, ge=20, le=800)
    fat_g: Optional[int] = Field(default=None, ge=10, le=250)


@router.post("/recommendations/generate", dependencies=[Depends(verify_csrf_header)])
async def generate_recommendations(
    payload: RecommendationGenerateRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    user = _optional_user(request, db)
    target_kcal = payload.target_kcal or 2100
    protein_g = payload.protein_g or 110
    carbs_g = payload.carbs_g or 240
    fat_g = payload.fat_g or 60

    if user is not None and payload.target_kcal is None:
        prof = profile_repo.get_profile_by_user_id(db, user.id)
        if prof is not None:
            analysis = compute_body_analysis(
                dob=prof.date_of_birth,
                sex=prof.sex,
                height_cm=prof.height_cm,
                weight_kg=prof.weight_kg,
                activity=prof.activity,
                goal=prof.goal,
            )
            target_kcal = analysis["target_kcal"]
            protein_g = analysis["protein_g"]
            carbs_g = analysis["carbs_g"]
            fat_g = analysis["fat_g"]

    plan = generate_ai_diet_recommendations(
        db,
        target_kcal=target_kcal,
        protein_g=protein_g,
        carbs_g=carbs_g,
        fat_g=fat_g,
        goal=payload.goal,
        dietary_preference=payload.dietary_preference,
        cuisine=payload.cuisine,
        allergies=payload.allergies,
        dislikes=payload.dislikes,
    )

    if user is not None:
        diet_system_repo.save_meal_plan(
            db,
            user_id=user.id,
            plan_date=date.today().isoformat(),
            goal=payload.goal,
            cuisine=payload.cuisine,
            dietary_preference=payload.dietary_preference,
            target_kcal=target_kcal,
            plan_data=plan,
        )

    return plan


@router.get("/meal-plans/{user_id}")
async def get_meal_plans(
    user_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.id != user_id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Not authorized to access these meal plans.")
    return {"items": diet_system_repo.get_user_meal_plans(db, user_id)}


class FoodLogCreateRequest(BaseModel):
    food_id: str = Field(..., min_length=1, max_length=64)
    quantity_g: float = Field(..., gt=0, le=5000)
    meal_slot: Literal["breakfast", "lunch", "snacks", "dinner"] = "lunch"
    log_date: Optional[str] = None


@router.post("/food-log", status_code=status.HTTP_201_CREATED, dependencies=[Depends(verify_csrf_header)])
async def create_food_log(
    payload: FoodLogCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    food = diet_system_repo.get_combined_food_by_id(db, payload.food_id)
    if not food:
        raise HTTPException(status_code=404, detail="Food item not found")
    log_date = payload.log_date or date.today().isoformat()
    entry = diet_system_repo.add_food_log(
        db,
        user_id=current_user.id,
        food=food,
        quantity_g=payload.quantity_g,
        meal_slot=payload.meal_slot,
        log_date=log_date,
    )
    return {
        "id": entry.id,
        "food_id": entry.food_id,
        "food_name": entry.food_name,
        "quantity_g": entry.quantity_g,
        "meal_slot": entry.meal_slot,
        "log_date": entry.log_date,
        "calories": entry.calories,
        "protein": entry.protein,
        "carbohydrates": entry.carbohydrates,
        "fat": entry.fat,
        "fiber": entry.fiber,
    }


@router.get("/food-log/{user_id}")
async def list_food_logs(
    user_id: int,
    log_date: Optional[str] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.id != user_id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Not authorized to access these food logs.")
    target_date = log_date or date.today().isoformat()
    data = diet_system_repo.get_food_logs(db, user_id, target_date)
    return {
        "log_date": target_date,
        "totals": data["totals"],
        "weekly": data["weekly"],
        "entries": [
            {
                "id": e.id,
                "food_id": e.food_id,
                "food_name": e.food_name,
                "quantity_g": e.quantity_g,
                "meal_slot": e.meal_slot,
                "log_date": e.log_date,
                "calories": e.calories,
                "protein": e.protein,
                "carbohydrates": e.carbohydrates,
                "fat": e.fat,
                "fiber": e.fiber,
            }
            for e in data["entries"]
        ],
    }


@router.delete("/food-log/{log_id}", dependencies=[Depends(verify_csrf_header)])
async def remove_food_log(
    log_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    deleted = diet_system_repo.delete_food_log(db, current_user.id, log_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Food log entry not found")
    return {"message": "Deleted"}


class DietPreferencesRequest(BaseModel):
    allergies: List[str] = Field(default_factory=list)
    dislikes: List[str] = Field(default_factory=list)
    preferred_cuisine: Literal["indian", "international", "both"] = "both"
    daily_meals: int = Field(default=4, ge=2, le=6)


@router.get("/diet-preferences")
async def get_preferences(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return diet_system_repo.get_diet_preferences(db, current_user.id)


@router.put("/diet-preferences", dependencies=[Depends(verify_csrf_header)])
async def save_preferences(
    payload: DietPreferencesRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    diet_system_repo.upsert_diet_preferences(
        db,
        user_id=current_user.id,
        allergies=payload.allergies,
        dislikes=payload.dislikes,
        preferred_cuisine=payload.preferred_cuisine,
        daily_meals=payload.daily_meals,
    )
    return {"message": "Preferences saved"}


@router.get("/unified-foods/categories")
async def get_unified_food_categories(db: Session = Depends(get_db)):
    return {"categories": list_unified_categories(db)}


@router.get("/unified-foods")
async def search_unified_foods(
    q: str = Query(default="", max_length=120),
    category: Optional[str] = Query(default=None),
    dietary: Optional[str] = Query(default=None),
    max_calories: Optional[float] = Query(default=None, ge=0),
    min_protein: Optional[float] = Query(default=None, ge=0),
    max_carbs: Optional[float] = Query(default=None, ge=0),
    max_fat: Optional[float] = Query(default=None, ge=0),
    sort_by: str = Query(default="relevance"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=24, ge=1, le=60),
    refresh: bool = Query(default=False),
    db: Session = Depends(get_db),
):
    if category and category != "All":
        await hydrate_category_if_needed(db, category, force=refresh)
    if q.strip():
        await hydrate_search_if_needed(db, q, category_name=category if category and category != "All" else None)

    return query_unified_foods(
        db,
        q=q,
        category=category,
        dietary=dietary,
        max_calories=max_calories,
        min_protein=min_protein,
        max_carbs=max_carbs,
        max_fat=max_fat,
        sort_by=sort_by,
        page=page,
        page_size=page_size,
    )


@router.get("/unified-foods/{food_id}")
async def get_unified_food(food_id: str, db: Session = Depends(get_db)):
    detail = get_unified_food_detail(db, food_id)
    if not detail:
        raise HTTPException(status_code=404, detail="Food item not found")
    return detail
