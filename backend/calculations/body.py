from datetime import date
from decimal import Decimal
from typing import Any


ACTIVITY_MULTIPLIERS = {
    "sedentary": 1.2,
    "light": 1.375,
    "moderate": 1.55,
    "very_active": 1.725,
}

PROTEIN_MULTIPLIERS = {
    "muscle_gain": 1.6,
    "fat_loss": 1.4,
    "general_fitness": 1.2,
    "maintenance": 1.0,
}


def calculate_age(dob: date, today: date | None = None) -> int:
    """Calculate age from date of birth safely handling leap years."""
    if today is None:
        today = date.today()
    return today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))


def calculate_bmi(height_cm: float, weight_kg: float, is_minor: bool) -> tuple[float, str | None, str]:
    """Calculate BMI and adult classification."""
    height_m = height_cm / 100.0
    bmi = round(weight_kg / (height_m ** 2), 1)

    bmi_note = "BMI is not a complete measure of health or body composition."
    if is_minor:
        # Minors do not receive adult BMI classification
        return bmi, None, bmi_note

    if bmi < 18.5:
        category = "Underweight"
    elif bmi < 25.0:
        category = "Normal range"
    elif bmi < 30.0:
        category = "Overweight"
    else:
        category = "Obese"

    return bmi, category, bmi_note


def calculate_bmr(weight_kg: float, height_cm: float, age: int, sex: str) -> int:
    """Calculate Basal Metabolic Rate via Mifflin-St Jeor formula."""
    if sex.lower() == "female":
        bmr = 10 * weight_kg + 6.25 * height_cm - 5 * age - 161
    else:  # male or default
        bmr = 10 * weight_kg + 6.25 * height_cm - 5 * age + 5
    return max(500, round(bmr))


def calculate_tdee(bmr: int, activity: str) -> int:
    """Calculate Total Daily Energy Expenditure (Maintenance Calories)."""
    multiplier = ACTIVITY_MULTIPLIERS.get(activity.lower(), 1.2)
    return round(bmr * multiplier)


def calculate_target_calories(tdee: int, bmr: int, goal: str, is_minor: bool) -> tuple[int, str]:
    """Calculate target calories adjusted for goal and safety constraints."""
    if is_minor:
        return (
            tdee,
            "For individuals under 18, maintenance calories are advised to support healthy growth."
        )

    goal_key = goal.lower()
    if goal_key == "fat_loss":
        # 15% deficit, strictly guarded against dropping below resting BMR
        target = max(bmr, round(tdee * 0.85))
        return (
            target,
            "Target calories set to a safe 15% deficit (above resting BMR) for gradual fat loss."
        )
    elif goal_key == "muscle_gain":
        target = round(tdee * 1.10)
        return (
            target,
            "Target calories set to a 10% surplus to support muscle recovery and growth."
        )
    elif goal_key == "maintenance":
        return (
            tdee,
            "Target calories match your daily expenditure to maintain current weight."
        )
    else:  # general_fitness
        return (
            tdee,
            "Target calories match your daily expenditure for overall energy and fitness."
        )


def calculate_macros(target_kcal: int, weight_kg: float, goal: str) -> tuple[int, int, int, int, float, list[dict[str, str]]]:
    """Calculate protein, fat, carbohydrates, fiber, water, and explainability reasons."""
    goal_key = goal.lower()
    protein_mult = PROTEIN_MULTIPLIERS.get(goal_key, 1.2)
    protein_g = round(weight_kg * protein_mult)

    # 25% of energy from fat
    fat_kcal = target_kcal * 0.25
    fat_g = max(10, round(fat_kcal / 9))

    # Remainder from carbohydrates
    used_kcal = (protein_g * 4) + (fat_g * 9)
    remaining_kcal = max(0, target_kcal - used_kcal)
    carbs_g = round(remaining_kcal / 4)

    # Fiber: 14g per 1000 kcal
    fiber_g = round((target_kcal / 1000.0) * 14)

    # Water: 35 ml per kg (in liters)
    water_l = round(weight_kg * 0.035, 1)

    readable_goal = goal_key.replace("_", " ")
    reasons = [
        {
            "text": f"Protein target {protein_g} g",
            "reason": f"Based on {protein_mult} g per kg for your {readable_goal} goal.",
        },
        {
            "text": f"Carbohydrates {carbs_g} g & Fat {fat_g} g",
            "reason": "Balanced macro distribution (~25% healthy fats, remainder steady carbs for energy).",
        },
        {
            "text": f"Hydration target {water_l} L",
            "reason": "Calculated at approximately 35 ml per kg of body weight.",
        },
        {
            "text": f"Fiber target {fiber_g} g",
            "reason": "Based on 14 g per 1000 kcal for healthy digestion.",
        },
    ]

    return protein_g, carbs_g, fat_g, fiber_g, water_l, reasons


def compute_body_analysis(
    dob: date,
    sex: str | None,
    height_cm: float | Decimal | None,
    weight_kg: float | Decimal | None,
    activity: str | None,
    goal: str | None,
    today: date | None = None,
) -> dict[str, Any]:
    """Pure analysis calculation orchestrator."""
    age = calculate_age(dob, today)
    is_minor = age < 18

    # Defaults for optional inputs
    h = float(height_cm) if height_cm is not None else 170.0
    w = float(weight_kg) if weight_kg is not None else 65.0
    s = (sex or "male").lower()
    act = (activity or "sedentary").lower()
    g = (goal or "general_fitness").lower()

    bmi, bmi_category, bmi_note = calculate_bmi(h, w, is_minor)
    bmr = calculate_bmr(w, h, age, s)
    tdee = calculate_tdee(bmr, act)
    target_kcal, goal_reason = calculate_target_calories(tdee, bmr, g, is_minor)
    protein_g, carbs_g, fat_g, fiber_g, water_l, reasons = calculate_macros(target_kcal, w, g)

    all_reasons = [{"text": f"Calorie target {target_kcal} kcal", "reason": goal_reason}] + reasons

    return {
        "age": age,
        "bmi": bmi,
        "bmi_category": bmi_category,
        "bmi_note": bmi_note,
        "bmr_kcal": bmr,
        "maintenance_kcal": tdee,
        "target_kcal": target_kcal,
        "protein_g": protein_g,
        "carbs_g": carbs_g,
        "fat_g": fat_g,
        "fiber_g": fiber_g,
        "water_l": water_l,
        "reasons": all_reasons,
        "is_minor": is_minor,
    }

