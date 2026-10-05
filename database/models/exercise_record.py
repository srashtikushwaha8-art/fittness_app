import datetime
from decimal import Decimal

from sqlalchemy import CheckConstraint, Date, ForeignKey, Index, Integer, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column

from database.models.base import Base


class ExerciseRecord(Base):
    __tablename__ = "exercise_records"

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

    exercise: Mapped[str | None] = mapped_column(
        String(20),
        nullable=True,
    )

    reps: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )

    duration_min: Mapped[Decimal | None] = mapped_column(
        Numeric(5, 1),
        nullable=True,
    )

    __table_args__ = (
        CheckConstraint(
            "exercise IN ('squat', 'pushup', 'other') OR exercise IS NULL",
            name="ck_exercise_records_exercise",
        ),
        CheckConstraint(
            "reps BETWEEN 0 AND 1000 OR reps IS NULL",
            name="ck_exercise_records_reps",
        ),
        CheckConstraint(
            "duration_min BETWEEN 0 AND 300 OR duration_min IS NULL",
            name="ck_exercise_records_duration_min",
        ),
        Index(
            "ix_exercise_records_user_date",
            "user_id",
            "date",
        ),
    )