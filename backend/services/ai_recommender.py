"""
Explainable AI Diet Recommendation Engine combining:
1. Rule-based dietary, allergy, dislike, and cuisine filtering.
2. Scikit-learn StandardScaler + KMeans food clustering + Cosine Similarity ranking.
"""
from typing import Any, Dict, List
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


def _allowed_tags(diet: str) -> List[str]:
    d = diet.lower().strip()
    if d == "vegan":
        return ["vegan"]
    if d == "vegetarian":
        return ["vegan", "vegetarian"]
    if d == "eggetarian":
        return ["vegan", "vegetarian", "eggetarian"]
    return ["vegan", "vegetarian", "eggetarian", "non_vegetarian"]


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
        CombinedFood.calories > 20,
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

    if len(candidates) < 8:
        # Broaden to both regions if strict filters returned too few items
        candidates = (
            db.query(CombinedFood)
            .filter(
                CombinedFood.calories > 20,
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
    sims = cosine_similarity(scaled, scaled_goal).ravel()

    ranked_indices = np.argsort(-sims)

    meals_out = []
    used_ids = set()

    for slot_key, slot_title, slot_time, ratio in MEAL_SLOTS:
        slot_target_kcal = round(target_kcal * ratio)
        slot_items = []
        running_kcal = 0.0
        seen_clusters = set()

        for idx in ranked_indices:
            f = candidates[int(idx)]
            if f.food_id in used_ids:
                continue
            cl = int(clusters[int(idx)])
            if cl in seen_clusters and len(slot_items) < 2:
                continue

            # Portion between 60g and 200g targeting half of slot calories per item (2 items/meal)
            desired_kcal = max(80.0, slot_target_kcal * 0.5)
            grams = round(max(50.0, min(220.0, (desired_kcal / max(f.calories, 1.0)) * 100.0)), -1)
            factor = grams / 100.0

            item_cal = round((f.calories or 0.0) * factor, 1)
            item_pro = round((f.protein or 0.0) * factor, 1)
            item_carb = round((f.carbohydrates or 0.0) * factor, 1)
            item_fat = round((f.fat or 0.0) * factor, 1)
            item_fib = round((f.fiber or 0.0) * factor, 1)

            slot_items.append(
                {
                    "food_id": f.food_id,
                    "food_name": f.food_name,
                    "food_category": f.food_category,
                    "food_region": f.food_region,
                    "dietary_tag": f.dietary_tag,
                    "quantity_g": grams,
                    "calories": item_cal,
                    "protein": item_pro,
                    "carbohydrates": item_carb,
                    "fat": item_fat,
                    "fiber": item_fib,
                    "similarity_score": round(float(sims[int(idx)]), 3),
                    "cluster_id": cl,
                    "food_source": f.food_source,
                    "reason": (
                        f"Matched {dietary_preference} & {f.food_region} filter; "
                        f"cosine similarity {round(float(sims[int(idx)]), 2)} to {goal.replace('_', ' ')} macro profile."
                    ),
                }
            )
            used_ids.add(f.food_id)
            seen_clusters.add(cl)
            running_kcal += item_cal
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
