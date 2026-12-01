from pydantic import BaseModel, ConfigDict, Field


class FoodItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    serving_desc: str
    calories: float
    protein_g: float
    carbs_g: float
    fat_g: float
    fiber_g: float
    category: str
    veg_type: str | None
    meal_type: str | None


class FoodSearchResponse(BaseModel):
    items: list[FoodItemResponse]
    total: int


class DietPlanItem(BaseModel):
    food: str
    serving: str
    kcal: int
    protein_g: float
    carbs_g: float
    fat_g: float
    fiber_g: float
    reason: str


class MealSlot(BaseModel):
    meal: str
    title: str
    items: list[DietPlanItem]
    kcal: int
    protein_g: float


class DietPlanTargets(BaseModel):
    calories: int
    protein_g: int


class DietPlanTotals(BaseModel):
    calories: int
    protein_g: float
    carbs_g: float
    fat_g: float
    fiber_g: float


class DietPlanResponse(BaseModel):
    targets: DietPlanTargets
    meals: list[MealSlot]
    totals: DietPlanTotals
    disclaimer: str

