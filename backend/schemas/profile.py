from datetime import date
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, field_validator


class ProfileUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    date_of_birth: date
    sex: Literal["male", "female"]
    height_cm: float = Field(..., ge=100.0, le=250.0)
    weight_kg: float = Field(..., ge=20.0, le=300.0)
    activity: Literal["sedentary", "light", "moderate", "very_active"]
    goal: Literal["fat_loss", "muscle_gain", "maintenance", "general_fitness"]
    diet: Literal["vegetarian", "non_vegetarian", "vegan", "eggetarian"]
    restrictions: str | None = Field(default=None, max_length=200)
    experience: Literal["beginner", "intermediate"] | None = None

    @field_validator("date_of_birth")
    @classmethod
    def validate_dob(cls, dob: date) -> date:
        today = date.today()
        if dob >= today:
            raise ValueError("Date of birth must be in the past.")
        age = today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))
        if age < 5 or age > 100:
            raise ValueError("Age must be between 5 and 100 years.")
        return dob

    @field_validator("restrictions")
    @classmethod
    def clean_restrictions(cls, value: str | None) -> str | None:
        if value is None:
            return None
        trimmed = value.strip()
        if not trimmed:
            return None
        if any(ord(c) < 32 for c in trimmed):
            raise ValueError("Restrictions cannot contain control characters.")
        return trimmed


class ProfileResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    date_of_birth: date
    sex: str | None
    height_cm: float | None
    weight_kg: float | None
    activity: str | None
    goal: str | None
    diet: str | None
    restrictions: str | None
    experience: str | None
    is_minor: bool = False


class ReasonItem(BaseModel):
    text: str
    reason: str


class AnalysisResponse(BaseModel):
    age: int
    bmi: float
    bmi_category: str | None
    bmi_note: str
    bmr_kcal: int
    maintenance_kcal: int
    target_kcal: int
    protein_g: int
    carbs_g: int
    fat_g: int
    fiber_g: int
    water_l: float
    reasons: list[ReasonItem]
    is_minor: bool

