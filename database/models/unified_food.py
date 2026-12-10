import datetime

from sqlalchemy import DateTime, Float, ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from database.models.base import Base


class FoodSource(Base):
    __tablename__ = "food_sources"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(80), unique=True, nullable=False)
    api_url: Mapped[str] = mapped_column(String(255), nullable=False)
    license_info: Mapped[str] = mapped_column(String(255), nullable=False)


class FoodCategory(Base):
    __tablename__ = "food_categories"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    slug: Mapped[str] = mapped_column(String(80), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    icon: Mapped[str] = mapped_column(String(16), nullable=False, default="🍽️")
    color_gradient: Mapped[str] = mapped_column(String(120), nullable=False, default="from-emerald-500 to-green-600")


class FoodRecord(Base):
    __tablename__ = "foods"

    id: Mapped[str] = mapped_column(String(120), primary_key=True)
    source_id: Mapped[str] = mapped_column(String(120), nullable=False)
    source_name: Mapped[str] = mapped_column(String(80), nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    category_id: Mapped[int] = mapped_column(Integer, ForeignKey("food_categories.id"), nullable=False)
    category_name: Mapped[str] = mapped_column(String(120), nullable=False)
    dietary_classification: Mapped[str] = mapped_column(String(40), nullable=False, default="Vegetarian")
    barcode: Mapped[str | None] = mapped_column(String(64), nullable=True)
    allergens: Mapped[str | None] = mapped_column(Text, nullable=True)
    instructions: Mapped[str | None] = mapped_column(Text, nullable=True)
    source_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime.datetime] = mapped_column(
        DateTime,
        nullable=False,
        default=lambda: datetime.datetime.now(datetime.UTC),
    )

    __table_args__ = (
        Index("ix_foods_category_name", "category_name"),
        Index("ix_foods_name", "name"),
        Index("ix_foods_source_id", "source_name", "source_id"),
    )


class FoodNutrient(Base):
    __tablename__ = "food_nutrients"

    food_id: Mapped[str] = mapped_column(String(120), ForeignKey("foods.id", ondelete="CASCADE"), primary_key=True)
    calories_100g: Mapped[float | None] = mapped_column(Float, nullable=True)
    protein_100g: Mapped[float | None] = mapped_column(Float, nullable=True)
    carbohydrates_100g: Mapped[float | None] = mapped_column(Float, nullable=True)
    fat_100g: Mapped[float | None] = mapped_column(Float, nullable=True)
    fiber_100g: Mapped[float | None] = mapped_column(Float, nullable=True)
    sugar_100g: Mapped[float | None] = mapped_column(Float, nullable=True)
    vitamins_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    minerals_json: Mapped[str | None] = mapped_column(Text, nullable=True)


class FoodImage(Base):
    __tablename__ = "food_images"

    food_id: Mapped[str] = mapped_column(String(120), ForeignKey("foods.id", ondelete="CASCADE"), primary_key=True)
    image_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    source: Mapped[str | None] = mapped_column(String(80), nullable=True)
    attribution: Mapped[str | None] = mapped_column(String(255), nullable=True)


class FoodIngredient(Base):
    __tablename__ = "food_ingredients"

    food_id: Mapped[str] = mapped_column(String(120), ForeignKey("foods.id", ondelete="CASCADE"), primary_key=True)
    ingredients_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    measurements_json: Mapped[str | None] = mapped_column(Text, nullable=True)


class FoodServing(Base):
    __tablename__ = "food_servings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    food_id: Mapped[str] = mapped_column(String(120), ForeignKey("foods.id", ondelete="CASCADE"), nullable=False)
    serving_label: Mapped[str] = mapped_column(String(120), nullable=False)
    grams: Mapped[float | None] = mapped_column(Float, nullable=True)
