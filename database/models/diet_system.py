from datetime import datetime, timezone
from sqlalchemy import DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from database.models.base import Base


class CombinedFood(Base):
    __tablename__ = "combined_foods"

    food_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    food_name: Mapped[str] = mapped_column(String(255), index=True, nullable=False)
    food_category: Mapped[str] = mapped_column(String(120), index=True, nullable=False)
    food_region: Mapped[str] = mapped_column(String(32), index=True, nullable=False)
    calories: Mapped[float] = mapped_column(Float, nullable=False)
    protein: Mapped[float | None] = mapped_column(Float, nullable=True)
    carbohydrates: Mapped[float | None] = mapped_column(Float, nullable=True)
    fat: Mapped[float | None] = mapped_column(Float, nullable=True)
    fiber: Mapped[float | None] = mapped_column(Float, nullable=True)
    sugar: Mapped[float | None] = mapped_column(Float, nullable=True)
    calcium: Mapped[float | None] = mapped_column(Float, nullable=True)
    iron: Mapped[float | None] = mapped_column(Float, nullable=True)
    serving_size: Mapped[str] = mapped_column(String(32), default="100g", nullable=False)
    food_source: Mapped[str] = mapped_column(String(120), nullable=False)
    preparation_type: Mapped[str] = mapped_column(String(32), default="unknown", nullable=False)
    dietary_tag: Mapped[str] = mapped_column(String(32), index=True, default="unknown", nullable=False)


class DailyFoodLog(Base):
    __tablename__ = "daily_food_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    log_date: Mapped[str] = mapped_column(String(16), index=True, nullable=False)
    meal_slot: Mapped[str] = mapped_column(String(24), nullable=False)
    food_id: Mapped[str] = mapped_column(String(64), nullable=False)
    food_name: Mapped[str] = mapped_column(String(255), nullable=False)
    quantity_g: Mapped[float] = mapped_column(Float, nullable=False)
    calories: Mapped[float] = mapped_column(Float, nullable=False)
    protein: Mapped[float] = mapped_column(Float, nullable=False)
    carbohydrates: Mapped[float] = mapped_column(Float, nullable=False)
    fat: Mapped[float] = mapped_column(Float, nullable=False)
    fiber: Mapped[float] = mapped_column(Float, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )


class SavedMealPlan(Base):
    __tablename__ = "saved_meal_plans"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    plan_date: Mapped[str] = mapped_column(String(16), nullable=False)
    goal: Mapped[str] = mapped_column(String(40), nullable=False)
    cuisine: Mapped[str] = mapped_column(String(32), nullable=False)
    dietary_preference: Mapped[str] = mapped_column(String(32), nullable=False)
    target_kcal: Mapped[int] = mapped_column(Integer, nullable=False)
    plan_json: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )


class UserDietPreference(Base):
    __tablename__ = "user_diet_preferences"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    allergies_json: Mapped[str] = mapped_column(Text, default="[]", nullable=False)
    dislikes_json: Mapped[str] = mapped_column(Text, default="[]", nullable=False)
    preferred_cuisine: Mapped[str] = mapped_column(String(32), default="both", nullable=False)
    daily_meals: Mapped[int] = mapped_column(Integer, default=4, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )
