from pydantic import BaseModel


class ExerciseItem(BaseModel):
    name: str
    sets: int
    reps: str
    notes: str
    target_muscle: str


class DayWorkout(BaseModel):
    day: str
    focus: str
    is_rest: bool
    exercises: list[ExerciseItem]
    reason: str


class FitnessPlanResponse(BaseModel):
    level: str
    goal: str
    is_minor: bool
    week: list[DayWorkout]
    today: DayWorkout

