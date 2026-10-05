from decimal import Decimal

from sqlalchemy import CheckConstraint, Index, Integer, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column

from database.models.base import Base


class FoodItem(Base):
    __tablename__ = "food_items"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
    )

    name: Mapped[str] = mapped_column(
        String(80),
        unique=True,
        nullable=False,
    )

    serving_desc: Mapped[str] = mapped_column(
        String(60),
        nullable=False,
    )

    calories: Mapped[Decimal] = mapped_column(
        Numeric,
        nullable=False,
    )

    protein_g: Mapped[Decimal] = mapped_column(
        Numeric,
        nullable=False,
    )

    carbs_g: Mapped[Decimal] = mapped_column(
        Numeric,
        nullable=False,
    )

    fat_g: Mapped[Decimal] = mapped_column(
        Numeric,
        nullable=False,
    )

    fiber_g: Mapped[Decimal] = mapped_column(
        Numeric,
        nullable=False,
    )

    category: Mapped[str] = mapped_column(
        String(30),
        nullable=False,
    )

    veg_type: Mapped[str | None] = mapped_column(
        String(20),
        nullable=True,
    )

    meal_type: Mapped[str | None] = mapped_column(
        String(20),
        nullable=True,
    )

    __table_args__ = (
        CheckConstraint(
            "calories >= 0",
            name="ck_food_items_calories",
        ),
        CheckConstraint(
            "protein_g >= 0",
            name="ck_food_items_protein_g",
        ),
        CheckConstraint(
            "carbs_g >= 0",
            name="ck_food_items_carbs_g",
        ),
        CheckConstraint(
            "fat_g >= 0",
            name="ck_food_items_fat_g",
        ),
        CheckConstraint(
            "fiber_g >= 0",
            name="ck_food_items_fiber_g",
        ),
        CheckConstraint(
            "veg_type IN ('vegan', 'vegetarian', 'eggetarian', 'non_vegetarian') OR veg_type IS NULL",
            name="ck_food_items_veg_type",
        ),
        CheckConstraint(
            "meal_type IN ('breakfast', 'lunch', 'snack', 'dinner', 'any') OR meal_type IS NULL",
            name="ck_food_items_meal_type",
        ),
        Index("ix_food_items_veg_type", "veg_type"),
        Index("ix_food_items_meal_type", "meal_type"),
    )
