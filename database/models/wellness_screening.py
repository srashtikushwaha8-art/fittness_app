import datetime
from typing import Any

from sqlalchemy import CheckConstraint, Date, ForeignKey, Integer, JSON, String
from sqlalchemy.orm import Mapped, mapped_column

from database.models.base import Base


class WellnessScreening(Base):
    __tablename__ = "wellness_screenings"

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

    answers: Mapped[dict[str, Any]] = mapped_column(
        JSON,
        nullable=False,
    )

    result: Mapped[str | None] = mapped_column(
        String(30),
        nullable=True,
    )

    __table_args__ = (
        CheckConstraint(
            "result IN ('low_concern', 'moderate_concern', "
            "'needs_professional_attention') OR result IS NULL",
            name="ck_wellness_screenings_result",
        ),
    )