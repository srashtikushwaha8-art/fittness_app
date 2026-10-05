import datetime
from decimal import Decimal

from sqlalchemy import CheckConstraint, Date, ForeignKey, Integer, Numeric, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from database.models.base import Base


class ProgressRecord(Base):
    __tablename__ = "progress_records"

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

    date: Mapped[datetime.date] = mapped_column(
        Date,
        nullable=False,
    )

    weight_kg: Mapped[Decimal | None] = mapped_column(
        Numeric(5, 1),
        nullable=True,
    )

    exercise_min: Mapped[Decimal | None] = mapped_column(
        Numeric(5, 1),
        nullable=True,
    )

    water_l: Mapped[Decimal | None] = mapped_column(
        Numeric(4, 1),
        nullable=True,
    )

    protein_g: Mapped[Decimal | None] = mapped_column(
        Numeric,
        nullable=True,
    )

    calories: Mapped[Decimal | None] = mapped_column(
        Numeric,
        nullable=True,
    )

    wellness_score: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )

    __table_args__ = (
        UniqueConstraint(
            "user_id",
            "date",
            name="uq_progress_records_user_date",
        ),
        CheckConstraint(
            "weight_kg BETWEEN 20 AND 300 OR weight_kg IS NULL",
            name="ck_progress_records_weight_kg",
        ),
        CheckConstraint(
            "exercise_min >= 0 OR exercise_min IS NULL",
            name="ck_progress_records_exercise_min",
        ),
        CheckConstraint(
            "water_l >= 0 OR water_l IS NULL",
            name="ck_progress_records_water_l",
        ),
        CheckConstraint(
            "protein_g >= 0 OR protein_g IS NULL",
            name="ck_progress_records_protein_g",
        ),
        CheckConstraint(
            "calories >= 0 OR calories IS NULL",
            name="ck_progress_records_calories",
        ),
        CheckConstraint(
            "wellness_score BETWEEN 0 AND 100 OR wellness_score IS NULL",
            name="ck_progress_records_wellness_score",
        ),
    )
