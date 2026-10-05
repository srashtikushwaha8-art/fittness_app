import datetime

from sqlalchemy import CheckConstraint, Date, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from database.models.base import Base


class Recommendation(Base):
    __tablename__ = "recommendations"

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

    category: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
    )

    text: Mapped[str] = mapped_column(
        String(300),
        nullable=False,
    )

    reason: Mapped[str] = mapped_column(
        String(300),
        nullable=False,
    )

    __table_args__ = (
        CheckConstraint(
            "category IN "
            "('nutrition', 'fitness', 'hydration', 'protein', 'other')",
            name="ck_recommendations_category",
        ),
    )