"""
Explainable AI Diet Recommendation Engine combining:
1. Rule-based dietary, allergy, dislike, and cuisine filtering.
2. Scikit-learn StandardScaler + KMeans food clustering + Cosine Similarity ranking.
3. Category-aware portion limits, common meal preference, and macro-similar swaps.
"""
from typing import Any, Dict, List, Tuple
import numpy as np
from sklearn.cluster import KMeans
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.preprocessing import StandardScaler
from sqlalchemy.orm import Session

from backend.repositories.diet_system_repo import ensure_combined_foods_seeded
from database.models.diet_system import CombinedFood

GOAL_MACRO_PROFILES = {
    "fat_loss": np.array([[130.0, 16.0, 12.0, 3.0, 4.5]]),
    "muscle_gain": np.array([[210.0, 22.0, 22.0, 5.0, 3.5]]),
    "weight_gain": np.array([[260.0, 16.0, 34.0, 8.0, 3.0]]),
    "maintenance": np.array([[175.0, 14.0, 22.0, 5.0, 4.0]]),
    "general_fitness": np.array([[170.0, 15.0, 20.0, 5.0, 4.0]]),
}

MEAL_SLOTS = [
    ("breakfast", "Breakfast", "08:00 AM", 0.25),
    ("lunch", "Lunch", "01:00 PM", 0.35),
    ("snacks", "Evening Snacks", "05:00 PM", 0.15),
    ("dinner", "Dinner", "08:30 PM", 0.25),
]

_UNREALISTIC_TERMS = (
    "yeast extract",
    "vital wheat gluten",
    "baking powder",
    "baking soda",
    "gelatin",
    "shortening",
    "lard",
    "vinegar",
    "mustard",
    "ketchup",
    "mayonnaise",
    "soy sauce",
    "hot sauce",
    "spice",
    "seasoning",
    "cocoa powder",
    "cornstarch",
    "protein isolate",
    "whey isolate",
    "agar",
    "lecithin",
    "molasses",
    "syrup",
)

_COMMON_MEAL_KEYWORDS = (
    "dal", "daal", "lentil", "roti", "chapati", "paneer", "oats", "oatmeal",
    "egg", "rice", "salad", "chicken", "yogurt", "curd", "dahi", "milk",
    "banana", "apple", "berry", "berries", "spinach", "broccoli", "chickpea",
    "rajma", "chana", "tofu", "salmon", "fish", "quinoa", "bread", "poha",
    "idli", "dosa", "khichdi", "upma", "sprouts", "almond", "walnut", "avocado",
    "sweet potato", "porridge", "smoothie",
)


def _allowed_tags(diet: str) -> List[str]:
    d = diet.lower().strip()
    if d == "vegan":
        return ["vegan"]
    if d == "vegetarian":
        return ["vegan", "vegetarian"]
    if d == "eggetarian":
        return ["vegan", "vegetarian", "eggetarian"]
    return ["vegan", "vegetarian", "eggetarian", "non_vegetarian"]


def _is_realistic_meal_food(food: CombinedFood) -> bool:
    name = (food.food_name or "").lower()
    cat = (food.food_category or "").lower()
    if any(term in name for term in _UNREALISTIC_TERMS):
        return False
    if any(term in cat for term in ("spices", "herbs", "condiment", "fats and oils", "sauce", "sugar")):
        return False
    return True


def _portion_limits(food_name: str, food_category: str) -> Tuple[float, float]:
    text = f"{food_name} {food_category}".lower()
    if any(k in text for k in ("nut", "almond", "walnut", "cashew", "peanut", "seed", "chia", "flax", "raisin", "butter")):
        return 20.0, 45.0
    if any(k in text for k in ("oats", "oatmeal", "bread", "roti", "chapati", "cereal", "toast", "granola")):
        return 40.0, 120.0
    if any(k in text for k in ("paneer", "cheese", "tofu")):
        return 50.0, 150.0
    if any(k in text for k in ("fruit", "apple", "banana", "berry", "mango", "orange")):
        return 80.0, 180.0
    if any(k in text for k in ("milk", "yogurt", "curd", "smoothie", "shake", "lassi")):
        return 120.0, 260.0
    return 80.0, 220.0


def _compute_portion(food: CombinedFood, desired_kcal: float) -> Tuple[float, dict]:
    min_g, max_g = _portion_limits(food.food_name or "", food.food_category or "")
    raw_g = (desired_kcal / max(float(food.calories or 1.0), 1.0)) * 100.0
    grams = round(max(min_g, min(max_g, raw_g)), -1)
    if grams < min_g:
        grams = min_g
    factor = grams / 100.0
    return grams, {
        "calories": round(float(food.calories or 0.0) * factor, 1),
        "protein": round(float(food.protein or 0.0) * factor, 1),
        "carbohydrates": round(float(food.carbohydrates or 0.0) * factor, 1),
        "fat": round(float(food.fat or 0.0) * factor, 1),
        "fiber": round(float(food.fiber or 0.0) * factor, 1) if food.fiber is not None else None,
    }


def generate_ai_diet_recommendations(
    db: Session,
    *,
    target_kcal: int,
    protein_g: int,
    carbs_g: int,
    fat_g: int,
    goal: str = "general_fitness",
    dietary_preference: str = "vegetarian",
    cuisine: str = "both",
    allergies: List[str] | None = None,
    dislikes: List[str] | None = None,
) -> Dict[str, Any]:
    ensure_combined_foods_seeded(db)

    query = db.query(CombinedFood).filter(
        CombinedFood.calories > 25,
        CombinedFood.protein.isnot(None),
        CombinedFood.carbohydrates.isnot(None),
        CombinedFood.fat.isnot(None),
    )

    allowed = _allowed_tags(dietary_preference)
    query = query.filter(CombinedFood.dietary_tag.in_(allowed))

    c_key = cuisine.lower().strip()
    if c_key == "indian":
        query = query.filter(CombinedFood.food_region == "Indian")
    elif c_key == "international":
        query = query.filter(CombinedFood.food_region == "International")

    candidates = query.limit(2500).all()

    excluded = [
        term.strip().lower()
        for term in (allergies or []) + (dislikes or [])
        if term and term.strip()
    ]
    if excluded:
        candidates = [
            f
            for f in candidates
            if not any(
                ex in f.food_name.lower() or ex in f.food_category.lower()
                for ex in excluded
            )
        ]

    realistic = [f for f in candidates if _is_realistic_meal_food(f)]
    if len(realistic) >= 24:
        candidates = realistic

    if len(candidates) < 8:
        candidates = (
            db.query(CombinedFood)
            .filter(
                CombinedFood.calories > 25,
                CombinedFood.protein.isnot(None),
                CombinedFood.dietary_tag.in_(allowed),
            )
            .limit(400)
            .all()
        )

    matrix = np.array(
        [
            [
                float(f.calories or 0.0),
                float(f.protein or 0.0),
                float(f.carbohydrates or 0.0),
                float(f.fat or 0.0),
                float(f.fiber or 0.0),
            ]
            for f in candidates
        ],
        dtype=float,
    )

    scaler = StandardScaler()
    scaled = scaler.fit_transform(matrix)

    n_clusters = min(6, max(2, len(candidates) // 15))
    kmeans = KMeans(n_clusters=n_clusters, random_state=42, n_init=10)
    clusters = kmeans.fit_predict(scaled)

    goal_vec = GOAL_MACRO_PROFILES.get(goal.lower(), GOAL_MACRO_PROFILES["general_fitness"])
    scaled_goal = scaler.transform(goal_vec)
    base_sims = cosine_similarity(scaled, scaled_goal).ravel()

    # Slightly prefer common, recognizable everyday foods
    boosted_scores = base_sims.copy()
    for i, f in enumerate(candidates):
        fname = (f.food_name or "").lower()
        if any(kw in fname for kw in _COMMON_MEAL_KEYWORDS):
            boosted_scores[i] += 0.14

    ranked_indices = np.argsort(-boosted_scores)

    meals_out = []
    used_ids = set()

    def _build_swaps(target_idx: int, item_kcal: float, exclude_ids: set) -> List[Dict[str, Any]]:
        target_vec = scaled[target_idx : target_idx + 1]
        item_sims = cosine_similarity(scaled, target_vec).ravel()
        swap_order = np.argsort(-item_sims)
        swaps: List[Dict[str, Any]] = []
        for s_idx in swap_order:
            sf = candidates[int(s_idx)]
            if sf.food_id == candidates[target_idx].food_id or sf.food_id in exclude_ids:
                continue
            s_grams, s_nutr = _compute_portion(sf, item_kcal)
            kcal_diff = int(round(s_nutr["calories"] - item_kcal))
            swaps.append(
                {
                    "food_id": sf.food_id,
                    "food_name": sf.food_name,
                    "food_category": sf.food_category,
                    "food_region": sf.food_region,
                    "dietary_tag": sf.dietary_tag,
                    "quantity_g": s_grams,
                    "calories": s_nutr["calories"],
                    "protein": s_nutr["protein"],
                    "carbohydrates": s_nutr["carbohydrates"],
                    "fat": s_nutr["fat"],
                    "fiber": s_nutr["fiber"],
                    "kcal_diff": kcal_diff,
                    "reason": f"Similar macro profile ({'+' if kcal_diff >= 0 else ''}{kcal_diff} kcal).",
                }
            )
            if len(swaps) >= 3:
                break
        return swaps

    for slot_key, slot_title, slot_time, ratio in MEAL_SLOTS:
        slot_target_kcal = round(target_kcal * ratio)
        slot_items = []
        seen_clusters = set()

        for idx in ranked_indices:
            idx_int = int(idx)
            f = candidates[idx_int]
            if f.food_id in used_ids:
                continue
            cl = int(clusters[idx_int])
            if cl in seen_clusters and len(slot_items) < 2:
                continue

            desired_kcal = max(90.0, slot_target_kcal * 0.5)
            grams, nutr = _compute_portion(f, desired_kcal)
            swaps = _build_swaps(idx_int, nutr["calories"], used_ids)

            slot_items.append(
                {
                    "food_id": f.food_id,
                    "food_name": f.food_name,
                    "food_category": f.food_category,
                    "food_region": f.food_region,
                    "dietary_tag": f.dietary_tag,
                    "quantity_g": grams,
                    "calories": nutr["calories"],
                    "protein": nutr["protein"],
                    "carbohydrates": nutr["carbohydrates"],
                    "fat": nutr["fat"],
                    "fiber": nutr["fiber"],
                    "similarity_score": round(float(base_sims[idx_int]), 3),
                    "cluster_id": cl,
                    "food_source": f.food_source,
                    "reason": (
                        f"Matched {dietary_preference} & {f.food_region} filter; "
                        f"fits {goal.replace('_', ' ')} macro balance."
                    ),
                    "swaps": swaps,
                }
            )
            used_ids.add(f.food_id)
            seen_clusters.add(cl)
            if len(slot_items) >= 2:
                break

        meals_out.append(
            {
                "meal_slot": slot_key,
                "title": slot_title,
                "time": slot_time,
                "target_kcal": slot_target_kcal,
                "total_calories": round(sum(i["calories"] for i in slot_items), 1),
                "total_protein": round(sum(i["protein"] for i in slot_items), 1),
                "total_carbohydrates": round(sum(i["carbohydrates"] for i in slot_items), 1),
                "total_fat": round(sum(i["fat"] for i in slot_items), 1),
                "items": slot_items,
            }
        )

    return {
        "engine": "Rule-Based Filter + Scikit-learn (StandardScaler, KMeans, Cosine Similarity)",
        "dataset_pool_size": len(candidates),
        "clusters_used": n_clusters,
        "targets": {
            "calories": target_kcal,
            "protein": protein_g,
            "carbohydrates": carbs_g,
            "fat": fat_g,
        },
        "meals": meals_out,
    }
