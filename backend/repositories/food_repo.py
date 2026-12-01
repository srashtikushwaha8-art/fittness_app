from typing import Any
from sqlalchemy import or_
from sqlalchemy.orm import Session

from backend.calculations.diet_plan import DIET_COMPATIBILITY
from database.models.food_item import FoodItem


def get_all_foods(db: Session) -> list[FoodItem]:
    """Retrieve all food items in the database catalog."""
    return db.query(FoodItem).order_by(FoodItem.id.asc()).all()


def search_foods(
    db: Session,
    q: str | None = None,
    diet: str | None = None,
    meal_type: str | None = None,
    limit: int = 30,
    offset: int = 0,
) -> tuple[list[FoodItem], int]:
    """Search and filter food items with pagination."""
    query = db.query(FoodItem)

    if q and q.strip():
        term = f"%{q.strip().lower()}%"
        query = query.filter(
            or_(
                FoodItem.name.ilike(term),
                FoodItem.category.ilike(term),
                FoodItem.serving_desc.ilike(term),
            )
        )

    if diet and diet.strip():
        diet_key = diet.strip().lower()
        if diet_key in DIET_COMPATIBILITY:
            allowed = DIET_COMPATIBILITY[diet_key]
            query = query.filter(FoodItem.veg_type.in_(allowed))

    if meal_type and meal_type.strip():
        meal_key = meal_type.strip().lower()
        if meal_key != "any":
            query = query.filter(
                or_(
                    FoodItem.meal_type == meal_key,
                    FoodItem.meal_type == "any",
                )
            )

    total = query.count()
    items = query.order_by(FoodItem.name.asc()).offset(offset).limit(limit).all()
    return items, total

