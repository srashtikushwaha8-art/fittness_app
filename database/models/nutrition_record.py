import datetime
from decimal import Decimal

from sqlalchemy import CheckConstraint, Date, ForeignKey, Integer, Numeric, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from database.models.base import Base


class NutritionRecord(Base):
    __tablename__ = "nutrition_records"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
    )

    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )

    date: Mapped[datetime.date] = mapped_column(Date, nullable=False)

    calories: Mapped[Decimal | None] = mapped_column(
        Numeric,
        nullable=True,
    )

    protein_g: Mapped[Decimal | None] = mapped_column(
        Numeric,
        nullable=True,
    )

    carbs_g: Mapped[Decimal | None] = mapped_column(
        Numeric,
        nullable=True,
    )

    fat_g: Mapped[Decimal | None] = mapped_column(
        Numeric,
        nullable=True,
    )

    water_l: Mapped[Decimal | None] = mapped_column(
        Numeric(4, 1),
        nullable=True,
    )

    __table_args__ = (
        UniqueConstraint(
            "user_id",
            "date",
            name="uq_nutrition_records_user_date",
        ),
        CheckConstraint(
            "calories >= 0 OR calories IS NULL",
            name="ck_nutrition_records_calories",
        ),
        CheckConstraint(
            "protein_g >= 0 OR protein_g IS NULL",
            name="ck_nutrition_records_protein_g",
        ),
        CheckConstraint(
            "carbs_g >= 0 OR carbs_g IS NULL",
            name="ck_nutrition_records_carbs_g",
        ),
        CheckConstraint(
            "fat_g >= 0 OR fat_g IS NULL",
            name="ck_nutrition_records_fat_g",
        ),
        CheckConstraint(
            "water_l BETWEEN 0 AND 15 OR water_l IS NULL",
            name="ck_nutrition_records_water_l",
        ),
    )
