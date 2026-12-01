from typing import Any


DIET_COMPATIBILITY = {
    "vegan": {"vegan"},
    "vegetarian": {"vegan", "vegetarian"},
    "eggetarian": {"vegan", "vegetarian", "eggetarian"},
    "non_vegetarian": {"vegan", "vegetarian", "eggetarian", "non_vegetarian"},
}


MEAL_PERCENTAGES = {
    "breakfast": {"cal_ratio": 0.25, "name": "Breakfast"},
    "lunch": {"cal_ratio": 0.35, "name": "Lunch"},
    "snack": {"cal_ratio": 0.15, "name": "Evening Snack"},
    "dinner": {"cal_ratio": 0.25, "name": "Dinner"},
}

FOOD_REASONS = {
    "roti": "Whole-grain complex carbohydrates for sustained energy and fiber.",
    "rice": "Easily digestible carbohydrates for rapid glycogen replenishment.",
    "oats": "Beta-glucan rich soluble fiber providing steady blood glucose.",
    "dal": "Essential plant protein combined with complex fiber and folate.",
    "rajma": "Slow-digesting legume protein, potassium, and magnesium.",
    "chana": "High-satiety legume with complete amino acid balance and iron.",
    "soybean": "High-density complete plant protein and essential fatty acids.",
    "paneer": "Slow-digesting casein protein and calcium to maintain satiety.",
    "tofu": "Light, complete plant protein with low saturated fat.",
    "curd": "Probiotic-rich protein that supports gut digestion and calcium.",
    "milk": "Easily absorbable whey and casein proteins with vitamin D.",
    "egg": "Gold-standard biological value protein with choline and leucine.",
    "chicken": "Lean high-protein poultry with minimal saturated fat for muscle repair.",
    "fish": "High-quality lean protein rich in omega-3 healthy fatty acids.",
    "peanuts": "Healthy unsaturated fats and plant protein for sustained fullness.",
    "fruits": "Natural micronutrients, antioxidants, and quick cellular hydration.",
    "vegetables": "Essential micronutrients, volume, and digestive dietary fiber.",
    "nuts": "Magnesium and vitamin E dense healthy fats for cellular health.",
    "seeds": "Alpha-linolenic omega-3 fatty acids and lignans for digestion.",
}


def is_food_compatible(food: dict[str, Any], user_diet: str, restrictions: str | None = None) -> bool:
    """Check if food matches user's dietary restriction and allergy filters."""
    allowed_types = DIET_COMPATIBILITY.get(user_diet.lower(), DIET_COMPATIBILITY["vegetarian"])
    veg_type = (food.get("veg_type") or "vegan").lower()
    if veg_type not in allowed_types:
        return False

    if restrictions:
        rest_lower = restrictions.lower()
        food_name = food["name"].lower()
        category = (food.get("category") or "").lower()
        # Direct word match against restriction terms
        words = [w.strip() for w in rest_lower.replace(",", " ").split() if len(w.strip()) > 2]
        for word in words:
            if word in food_name or word in category:
                return False

    return True


def build_diet_plan(
    target_kcal: int,
    target_protein_g: int,
    user_diet: str,
    all_foods: list[dict[str, Any]],
    restrictions: str | None = None,
    goal: str = "general_fitness",
) -> dict[str, Any]:
    """Generate a deterministic, balanced 4-meal daily diet plan."""
    compatible_foods = [f for f in all_foods if is_food_compatible(f, user_diet, restrictions)]
    if not compatible_foods:
        # Fallback to all foods if overly restricted
        compatible_foods = all_foods

    foods_by_name = {f["name"].lower(): f for f in compatible_foods}

    # Food preference pools by meal slot
    meal_staples = {
        "breakfast": ["oats", "milk", "fruits", "curd", "egg", "tofu"],
        "lunch": ["roti", "rice", "dal", "rajma", "chana", "paneer", "chicken", "fish", "vegetables", "curd"],
        "snack": ["peanuts", "nuts", "seeds", "fruits", "chana"],
        "dinner": ["roti", "rice", "dal", "tofu", "paneer", "chicken", "fish", "vegetables"],
    }

    # Target scaling factor based on default ~2000 kcal baseline
    scale_factor = max(0.6, min(2.0, target_kcal / 2000.0))

    meals_output = []
    total_cal = 0.0
    total_prot = 0.0
    total_carbs = 0.0
    total_fat = 0.0
    total_fiber = 0.0

    for slot, meta in MEAL_PERCENTAGES.items():
        slot_foods = [foods_by_name[name] for name in meal_staples[slot] if name in foods_by_name]
        if not slot_foods:
            slot_foods = compatible_foods[:3]

        selected_items = []
        slot_cal = 0.0
        slot_prot = 0.0

        # Choose 2-3 complimentary items for the meal
        chosen = slot_foods[:3] if len(slot_foods) >= 3 else slot_foods
        for food in chosen:
            # Portion scale based on calorie needs
            portion = round(scale_factor, 1)
            f_cal = round(float(food["calories"]) * portion)
            f_prot = round(float(food["protein_g"]) * portion, 1)
            f_carbs = round(float(food["carbs_g"]) * portion, 1)
            f_fat = round(float(food["fat_g"]) * portion, 1)
            f_fiber = round(float(food["fiber_g"]) * portion, 1)

            serving_text = food["serving_desc"]
            if portion != 1.0:
                serving_text = f"{portion}x ({food['serving_desc']})"

            reason = FOOD_REASONS.get(
                food["name"].lower(),
                f"Nutrient-dense {food['category']} providing balanced macros for {meta['name']}."
            )

            selected_items.append({
                "food": food["name"].capitalize(),
                "serving": serving_text,
                "kcal": f_cal,
                "protein_g": f_prot,
                "carbs_g": f_carbs,
                "fat_g": f_fat,
                "fiber_g": f_fiber,
                "reason": reason,
            })

            slot_cal += f_cal
            slot_prot += f_prot
            total_cal += f_cal
            total_prot += f_prot
            total_carbs += f_carbs
            total_fat += f_fat
            total_fiber += f_fiber

        meals_output.append({
            "meal": slot,
            "title": meta["name"],
            "items": selected_items,
            "kcal": int(slot_cal),
            "protein_g": round(slot_prot, 1),
        })

    return {
        "targets": {
            "calories": target_kcal,
            "protein_g": target_protein_g,
        },
        "meals": meals_output,
        "totals": {
            "calories": int(total_cal),
            "protein_g": round(total_prot, 1),
            "carbs_g": round(total_carbs, 1),
            "fat_g": round(total_fat, 1),
            "fiber_g": round(total_fiber, 1),
        },
        "disclaimer": "This meal plan provides estimated guidance based on typical Indian food preparations. It does not replace medical nutrition therapy.",
    }

