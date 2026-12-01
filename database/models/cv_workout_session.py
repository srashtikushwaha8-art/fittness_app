import datetime

from sqlalchemy import DateTime, Float, ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from database.models.base import Base


class CvWorkoutSession(Base):
    __tablename__ = "cv_workout_sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    exercise: Mapped[str] = mapped_column(String(40), nullable=False)
    exercise_label: Mapped[str] = mapped_column(String(40), nullable=False)
    total_reps: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    correct_reps: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    incorrect_reps: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    duration_sec: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    avg_visibility: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    avg_fps: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    detected_issues_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    created_at: Mapped[datetime.datetime] = mapped_column(
        DateTime,
        nullable=False,
        default=datetime.datetime.utcnow,
    )

    __table_args__ = (
        Index("ix_cv_workout_sessions_created_at", "created_at"),
    )
