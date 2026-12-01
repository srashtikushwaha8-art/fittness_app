import pytest
from fastapi.testclient import TestClient

from backend.calculations.diet_plan import (
    build_diet_plan,
    is_food_compatible,
)
from backend.main import app

client = TestClient(app)
CSRF_HEADERS = {"X-Requested-With": "fitwise"}


def _register_and_get_cookie(email: str = "foodtester@example.com") -> dict:
    reg_payload = {
        "name": "Food Tester",
        "email": email,
        "password": "Password123!",
    }
    res = client.post("/api/auth/register", json=reg_payload, headers=CSRF_HEADERS)
    return res.cookies


# ============================================================================
# PURE LOGIC TESTS
# ============================================================================

def test_is_food_compatible_diet_hierarchy():
    vegan_food = {"name": "oats", "veg_type": "vegan", "category": "cereal"}
    veg_food = {"name": "paneer", "veg_type": "vegetarian", "category": "dairy"}
    egg_food = {"name": "egg", "veg_type": "eggetarian", "category": "egg"}
    non_veg_food = {"name": "chicken", "veg_type": "non_vegetarian", "category": "poultry"}

    # Vegan accepts ONLY vegan
    assert is_food_compatible(vegan_food, "vegan") is True
    assert is_food_compatible(veg_food, "vegan") is False
    assert is_food_compatible(egg_food, "vegan") is False
    assert is_food_compatible(non_veg_food, "vegan") is False

    # Vegetarian accepts vegan and vegetarian
    assert is_food_compatible(vegan_food, "vegetarian") is True
    assert is_food_compatible(veg_food, "vegetarian") is True
    assert is_food_compatible(egg_food, "vegetarian") is False
    assert is_food_compatible(non_veg_food, "vegetarian") is False

    # Eggetarian accepts vegan, vegetarian, eggetarian
    assert is_food_compatible(egg_food, "eggetarian") is True
    assert is_food_compatible(non_veg_food, "eggetarian") is False

    # Non-vegetarian accepts all
    assert is_food_compatible(non_veg_food, "non_vegetarian") is True


def test_is_food_compatible_restrictions():
    nut_food = {"name": "peanuts", "veg_type": "vegan", "category": "nut"}
    grain_food = {"name": "rice", "veg_type": "vegan", "category": "cereal"}

    # Excludes nuts if restriction mentions nut
    assert is_food_compatible(nut_food, "vegan", restrictions="Allergic to nuts") is False
    assert is_food_compatible(grain_food, "vegan", restrictions="Allergic to nuts") is True


def test_build_diet_plan_pure():
    sample_foods = [
        {"name": "oats", "serving_desc": "100 g", "calories": 379, "protein_g": 13, "carbs_g": 57, "fat_g": 6, "fiber_g": 10, "veg_type": "vegan", "meal_type": "breakfast", "category": "cereal"},
        {"name": "dal", "serving_desc": "100 g", "calories": 322, "protein_g": 24, "carbs_g": 52, "fat_g": 1, "fiber_g": 10, "veg_type": "vegan", "meal_type": "any", "category": "legume"},
        {"name": "roti", "serving_desc": "40 g", "calories": 128, "protein_g": 4, "carbs_g": 25, "fat_g": 1, "fiber_g": 4, "veg_type": "vegan", "meal_type": "any", "category": "cereal"},
        {"name": "fruits", "serving_desc": "100 g", "calories": 105, "protein_g": 1, "carbs_g": 23, "fat_g": 0, "fiber_g": 2, "veg_type": "vegan", "meal_type": "snack", "category": "fruit"},
    ]

    plan = build_diet_plan(
        target_kcal=1900,
        target_protein_g=75,
        user_diet="vegan",
        all_foods=sample_foods,
    )
    assert len(plan["meals"]) == 4
    assert plan["targets"]["calories"] == 1900
    assert plan["totals"]["calories"] > 0
    assert plan["totals"]["protein_g"] > 0
    # Every meal item must have an explainable reason
    for meal in plan["meals"]:
        for item in meal["items"]:
            assert len(item["reason"]) > 10


# ============================================================================
# API INTEGRATION TESTS
# ============================================================================

def test_food_search_api():
    cookies = _register_and_get_cookie("foodsearch@example.com")

    # Unfiltered search returns all 19 seeded foods
    all_res = client.get("/api/foods", cookies=cookies)
    assert all_res.status_code == 200
    assert all_res.json()["total"] == 19
    assert len(all_res.json()["items"]) == 19

    # Search by query term 'roti'
    q_res = client.get("/api/foods?q=roti", cookies=cookies)
    assert q_res.status_code == 200
    assert q_res.json()["total"] == 1
    assert q_res.json()["items"][0]["name"] == "roti"

    # Filter by diet 'vegan' excludes chicken, fish, paneer, curd, milk, egg
    vegan_res = client.get("/api/foods?diet=vegan", cookies=cookies)
    assert vegan_res.status_code == 200
    vegan_names = {f["name"] for f in vegan_res.json()["items"]}
    assert "chicken" not in vegan_names
    assert "paneer" not in vegan_names
    assert "egg" not in vegan_names
    assert "roti" in vegan_names
    assert "dal" in vegan_names

    # Filter by meal_type 'breakfast' returns oats + any foods
    bf_res = client.get("/api/foods?meal_type=breakfast", cookies=cookies)
    assert bf_res.status_code == 200
    bf_names = {f["name"] for f in bf_res.json()["items"]}
    assert "oats" in bf_names


def test_diet_plan_api():
    cookies = _register_and_get_cookie("dietplanuser@example.com")

    # Before creating profile, diet-plan returns 404
    no_profile_res = client.get("/api/diet-plan", cookies=cookies)
    assert no_profile_res.status_code == 404

    # Create profile (vegetarian, 65 kg, fat_loss)
    profile_payload = {
        "date_of_birth": "1998-04-10",
        "sex": "male",
        "height_cm": 174.0,
        "weight_kg": 65.0,
        "activity": "moderate",
        "goal": "fat_loss",
        "diet": "vegetarian",
        "restrictions": "No peanuts",
    }
    client.put("/api/profile", json=profile_payload, cookies=cookies, headers=CSRF_HEADERS)

    # Now diet-plan returns 200
    plan_res = client.get("/api/diet-plan", cookies=cookies)
    assert plan_res.status_code == 200
    data = plan_res.json()
    assert len(data["meals"]) == 4
    assert data["targets"]["calories"] > 0
    assert data["targets"]["protein_g"] > 0
    assert "disclaimer" in data

    # Verify no non-vegetarian foods in vegetarian plan
    meal_foods = []
    for m in data["meals"]:
        for it in m["items"]:
            meal_foods.append(it["food"].lower())
            assert it["reason"]  # Each item has a reason

    assert "chicken" not in meal_foods
    assert "fish" not in meal_foods
    assert "peanuts" not in meal_foods  # Respected restriction

