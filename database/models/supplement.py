from sqlalchemy import Boolean, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from database.models.base import Base


class Supplement(Base):
    __tablename__ = "supplements"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    slug: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(255), index=True, nullable=False)
    display_name: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[str] = mapped_column(String(120), index=True, nullable=False)
    ingredient_or_type: Mapped[str] = mapped_column(String(255), nullable=False)
    catalogue_form: Mapped[str] = mapped_column(String(80), nullable=False)
    form_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    description: Mapped[str] = mapped_column(Text, default="", nullable=False)
    claimed_benefits_json: Mapped[str] = mapped_column(Text, default="[]", nullable=False)
    nutrition_per_serving_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    serving_size: Mapped[str | None] = mapped_column(String(120), nullable=True)
    allergens_json: Mapped[str] = mapped_column(Text, default="[]", nullable=False)
    safety_notes: Mapped[str] = mapped_column(Text, default="", nullable=False)
    contraindications: Mapped[str] = mapped_column(Text, default="", nullable=False)
    image_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    image_search_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    image_source: Mapped[str | None] = mapped_column(Text, nullable=True)
    reference_search_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    data_status: Mapped[str] = mapped_column(String(64), default="catalogue", nullable=False)
