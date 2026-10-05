from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import CheckConstraint, Date, DateTime, ForeignKey, Integer, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column

from database.models.base import Base


class Profile(Base):
    __tablename__ = "profiles"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
    )

    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
    )

    date_of_birth: Mapped[date] = mapped_column(
        Date,
        nullable=False,
    )

    sex: Mapped[str | None] = mapped_column(
        String(10),
        nullable=True,
    )

    height_cm: Mapped[Decimal | None] = mapped_column(
        Numeric(5, 1),
        nullable=True,
    )

    weight_kg: Mapped[Decimal | None] = mapped_column(
        Numeric(5, 1),
        nullable=True,
    )

    activity: Mapped[str | None] = mapped_column(
        String(12),
        nullable=True,
    )

    goal: Mapped[str | None] = mapped_column(
        String(16),
        nullable=True,
    )

    diet: Mapped[str | None] = mapped_column(
        String(16),
        nullable=True,
    )

    restrictions: Mapped[str | None] = mapped_column(
        String(200),
        nullable=True,
    )

    experience: Mapped[str | None] = mapped_column(
        String(12),
        nullable=True,
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime,
        nullable=False,
        default=datetime.utcnow,
        onupdate=datetime.utcnow,
    )

    __table_args__ = (
        CheckConstraint(
            "sex IN ('male', 'female') OR sex IS NULL",
            name="ck_profiles_sex",
        ),
        CheckConstraint(
            "height_cm BETWEEN 100 AND 250 OR height_cm IS NULL",
            name="ck_profiles_height_cm",
        ),
        CheckConstraint(
            "weight_kg BETWEEN 20 AND 300 OR weight_kg IS NULL",
            name="ck_profiles_weight_kg",
        ),
        CheckConstraint(
            "activity IN ('sedentary', 'light', 'moderate', 'very_active') OR activity IS NULL",
            name="ck_profiles_activity",
        ),
        CheckConstraint(
            "goal IN ('fat_loss', 'muscle_gain', 'maintenance', 'general_fitness') OR goal IS NULL",
            name="ck_profiles_goal",
        ),
        CheckConstraint(
            "diet IN ('vegetarian', 'non_vegetarian', 'vegan', 'eggetarian') OR diet IS NULL",
            name="ck_profiles_diet",
        ),
        CheckConstraint(
            "experience IN ('beginner', 'intermediate') OR experience IS NULL",
            name="ck_profiles_experience",
        ),
    )
