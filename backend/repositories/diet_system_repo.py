import csv
import json
from datetime import date, timedelta
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from database.models.diet_system import (
    CombinedFood,
    DailyFoodLog,
    SavedMealPlan,
    UserDietPreference,
)
from database.session import engine

COMBINED_CSV = Path(__file__).resolve().parent.parent / "datasets" / "combined_foods.csv"

for _tbl in (
    CombinedFood.__table__,
    DailyFoodLog.__table__,
    SavedMealPlan.__table__,
    UserDietPreference.__table__,
):
    _tbl.create(bind=engine, checkfirst=True)


def _to_float(val: str | None) -> float | None:
    if val is None or str(val).strip() == "":
        return None
    try:
        return float(val)
    except ValueError:
        return None


def ensure_combined_foods_seeded(db: Session) -> int:
    """Seed combined_foods table from combined_foods.csv once if empty."""
    count = db.query(func.count(CombinedFood.food_id)).scalar() or 0
    if count > 0 or not COMBINED_CSV.exists():
        return count

    batch: list[CombinedFood] = []
    with COMBINED_CSV.open(encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            cal = _to_float(row.get("calories"))
            if cal is None:
                continue
            batch.append(
                CombinedFood(
                    food_id=row["food_id"],
                    food_name=row["food_name"][:255],
                    food_category=row.get("food_category", "Uncategorized")[:120],
                    food_region=row.get("food_region", "International")[:32],
                    calories=cal,
                    protein=_to_float(row.get("protein")),
                    carbohydrates=_to_float(row.get("carbohydrates")),
                    fat=_to_float(row.get("fat")),
                    fiber=_to_float(row.get("fiber")),
                    sugar=_to_float(row.get("sugar")),
                    calcium=_to_float(row.get("calcium")),
                    iron=_to_float(row.get("iron")),
                    serving_size=row.get("serving_size", "100g")[:32],
                    food_source=row.get("food_source", "Unknown")[:120],
                    preparation_type=row.get("preparation_type", "unknown")[:32],
                    dietary_tag=row.get("dietary_tag", "unknown")[:32],
                )
            )
            if len(batch) >= 1000:
                db.bulk_save_objects(batch)
                db.commit()
                batch.clear()
    if batch:
        db.bulk_save_objects(batch)
        db.commit()
    return db.query(func.count(CombinedFood.food_id)).scalar() or 0


def search_combined_foods(
    db: Session,
    q: Optional[str] = None,
    region: Optional[str] = None,
    category: Optional[str] = None,
    dietary_tag: Optional[str] = None,
    min_protein: Optional[float] = None,
    max_calories: Optional[float] = None,
    limit: int = 30,
    offset: int = 0,
) -> Tuple[List[CombinedFood], int]:
    ensure_combined_foods_seeded(db)
    query = db.query(CombinedFood)

    if q and q.strip():
        term = f"%{q.strip()}%"
        query = query.filter(
            or_(
                CombinedFood.food_name.ilike(term),
                CombinedFood.food_category.ilike(term),
            )
        )
    if region and region.strip().lower() in ("indian", "international"):
        query = query.filter(CombinedFood.food_region.ilike(region.strip()))
    if category and category.strip():
        query = query.filter(CombinedFood.food_category.ilike(f"%{category.strip()}%"))
    if dietary_tag and dietary_tag.strip():
        dt = dietary_tag.strip().lower()
        if dt == "vegetarian":
            query = query.filter(CombinedFood.dietary_tag.in_(["vegetarian", "vegan"]))
        elif dt == "eggetarian":
            query = query.filter(CombinedFood.dietary_tag.in_(["eggetarian", "vegetarian", "vegan"]))
        else:
            query = query.filter(CombinedFood.dietary_tag == dt)
    if min_protein is not None:
        query = query.filter(CombinedFood.protein >= min_protein)
    if max_calories is not None:
        query = query.filter(CombinedFood.calories <= max_calories)

    total = query.count()
    items = query.order_by(CombinedFood.food_name.asc()).offset(offset).limit(limit).all()
    return items, total


def get_combined_food_by_id(db: Session, food_id: str) -> Optional[CombinedFood]:
    ensure_combined_foods_seeded(db)
    return db.query(CombinedFood).filter(CombinedFood.food_id == food_id).first()


def get_combined_categories(db: Session) -> Dict[str, List[str]]:
    ensure_combined_foods_seeded(db)
    cats = [
        r[0]
        for r in db.query(CombinedFood.food_category)
        .distinct()
        .order_by(CombinedFood.food_category.asc())
        .all()
    ]
    return {"regions": ["Indian", "International"], "categories": cats}


def add_food_log(
    db: Session,
    user_id: int,
    food: CombinedFood,
    quantity_g: float,
    meal_slot: str,
    log_date: str,
) -> DailyFoodLog:
    factor = quantity_g / 100.0
    entry = DailyFoodLog(
        user_id=user_id,
        log_date=log_date,
        meal_slot=meal_slot,
        food_id=food.food_id,
        food_name=food.food_name,
        quantity_g=round(quantity_g, 1),
        calories=round((food.calories or 0.0) * factor, 1),
        protein=round((food.protein or 0.0) * factor, 1),
        carbohydrates=round((food.carbohydrates or 0.0) * factor, 1),
        fat=round((food.fat or 0.0) * factor, 1),
        fiber=round((food.fiber or 0.0) * factor, 1),
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


def get_food_logs(db: Session, user_id: int, log_date: str) -> Dict[str, Any]:
    entries = (
        db.query(DailyFoodLog)
        .filter(DailyFoodLog.user_id == user_id, DailyFoodLog.log_date == log_date)
        .order_by(DailyFoodLog.created_at.desc())
        .all()
    )
    totals = {
        "calories": round(sum(e.calories for e in entries), 1),
        "protein": round(sum(e.protein for e in entries), 1),
        "carbohydrates": round(sum(e.carbohydrates for e in entries), 1),
        "fat": round(sum(e.fat for e in entries), 1),
        "fiber": round(sum(e.fiber for e in entries), 1),
    }

    # 7-day weekly summary
    today_d = date.fromisoformat(log_date)
    start_d = (today_d - timedelta(days=6)).isoformat()
    week_rows = (
        db.query(
            DailyFoodLog.log_date,
            func.sum(DailyFoodLog.calories),
            func.sum(DailyFoodLog.protein),
        )
        .filter(
            DailyFoodLog.user_id == user_id,
            DailyFoodLog.log_date >= start_d,
            DailyFoodLog.log_date <= log_date,
        )
        .group_by(DailyFoodLog.log_date)
        .order_by(DailyFoodLog.log_date.asc())
        .all()
    )
    weekly = [
        {"date": d, "calories": round(float(c or 0), 1), "protein": round(float(p or 0), 1)}
        for d, c, p in week_rows
    ]
    return {"entries": entries, "totals": totals, "weekly": weekly}


def delete_food_log(db: Session, user_id: int, log_id: int) -> bool:
    row = (
        db.query(DailyFoodLog)
        .filter(DailyFoodLog.id == log_id, DailyFoodLog.user_id == user_id)
        .first()
    )
    if not row:
        return False
    db.delete(row)
    db.commit()
    return True


def upsert_diet_preferences(
    db: Session,
    user_id: int,
    allergies: List[str],
    dislikes: List[str],
    preferred_cuisine: str,
    daily_meals: int,
) -> UserDietPreference:
    row = (
        db.query(UserDietPreference)
        .filter(UserDietPreference.user_id == user_id)
        .first()
    )
    if row is None:
        row = UserDietPreference(user_id=user_id)
        db.add(row)
    row.allergies_json = json.dumps(allergies)
    row.dislikes_json = json.dumps(dislikes)
    row.preferred_cuisine = preferred_cuisine
    row.daily_meals = daily_meals
    db.commit()
    db.refresh(row)
    return row


def get_diet_preferences(db: Session, user_id: int) -> Dict[str, Any]:
    row = (
        db.query(UserDietPreference)
        .filter(UserDietPreference.user_id == user_id)
        .first()
    )
    if row is None:
        return {
            "allergies": [],
            "dislikes": [],
            "preferred_cuisine": "both",
            "daily_meals": 4,
        }
    return {
        "allergies": json.loads(row.allergies_json),
        "dislikes": json.loads(row.dislikes_json),
        "preferred_cuisine": row.preferred_cuisine,
        "daily_meals": row.daily_meals,
    }


def save_meal_plan(
    db: Session,
    user_id: int,
    plan_date: str,
    goal: str,
    cuisine: str,
    dietary_preference: str,
    target_kcal: int,
    plan_data: Dict[str, Any],
) -> SavedMealPlan:
    row = SavedMealPlan(
        user_id=user_id,
        plan_date=plan_date,
        goal=goal,
        cuisine=cuisine,
        dietary_preference=dietary_preference,
        target_kcal=target_kcal,
        plan_json=json.dumps(plan_data),
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def get_user_meal_plans(db: Session, user_id: int, limit: int = 7) -> List[Dict[str, Any]]:
    rows = (
        db.query(SavedMealPlan)
        .filter(SavedMealPlan.user_id == user_id)
        .order_by(SavedMealPlan.created_at.desc())
        .limit(limit)
        .all()
    )
    return [
        {
            "id": r.id,
            "plan_date": r.plan_date,
            "goal": r.goal,
            "cuisine": r.cuisine,
            "dietary_preference": r.dietary_preference,
            "target_kcal": r.target_kcal,
            "plan": json.loads(r.plan_json),
        }
        for r in rows
    ]
