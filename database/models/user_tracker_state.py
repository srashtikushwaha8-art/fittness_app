from datetime import datetime, timezone
from sqlalchemy import DateTime, ForeignKey, Integer, Text
from sqlalchemy.orm import Mapped, mapped_column

from database.models.base import Base


class UserTrackerState(Base):
    __tablename__ = "user_tracker_states"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    habits_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    tasks_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    mindset_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    weight_logs_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    meal_logs_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )
