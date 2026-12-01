import time


def _csrf():
    return {"X-Requested-With": "fitwise"}


def test_combined_foods_search_and_detail(client):
    res = client.get("/api/foods/search?region=Indian&limit=5")
    assert res.status_code == 200
    data = res.json()
    assert data["total"] > 500
    assert len(data["items"]) == 5
    first = data["items"][0]
    assert first["food_region"] == "Indian"

    detail = client.get(f"/api/foods/{first['food_id']}")
    assert detail.status_code == 200
    assert detail.json()["food_id"] == first["food_id"]


def test_nutrition_calculate_endpoint(client):
    res = client.post(
        "/api/nutrition/calculate",
        json={
            "date_of_birth": "1999-04-10",
            "sex": "male",
            "height_cm": 175,
            "weight_kg": 72,
            "activity": "moderate",
            "goal": "muscle_gain",
        },
        headers=_csrf(),
    )
    assert res.status_code == 200
    body = res.json()
    assert body["bmi"] == 23.5
    assert body["target_kcal"] > body["maintenance_kcal"]
    assert body["protein_g"] > 0


def test_ai_recommendations_and_food_log_flow(client):
    email = f"diet_{int(time.time())}@fitwise.dev"
    reg = client.post(
        "/api/auth/register",
        json={"name": "Diet User", "email": email, "password": "StrongPassword123!"},
        headers=_csrf(),
    )
    assert reg.status_code == 201

    login = client.post(
        "/api/auth/login",
        json={"email": email, "password": "StrongPassword123!"},
        headers=_csrf(),
    )
    user_id = login.json()["user"]["id"]

    # Generate Scikit-learn AI recommendations
    rec = client.post(
        "/api/recommendations/generate",
        json={
            "goal": "fat_loss",
            "dietary_preference": "vegetarian",
            "cuisine": "indian",
            "allergies": ["peanut"],
            "dislikes": ["mushroom"],
            "target_kcal": 1900,
            "protein_g": 100,
        },
        headers=_csrf(),
    )
    assert rec.status_code == 200
    rec_data = rec.json()
    assert "Scikit-learn" in rec_data["engine"]
    assert len(rec_data["meals"]) == 4

    # Log first recommended item in grams
    first_item = rec_data["meals"][0]["items"][0]
    log_res = client.post(
        "/api/food-log",
        json={
            "food_id": first_item["food_id"],
            "quantity_g": 150,
            "meal_slot": "breakfast",
        },
        headers=_csrf(),
    )
    assert log_res.status_code == 201
    log_id = log_res.json()["id"]

    logs = client.get(f"/api/food-log/{user_id}")
    assert logs.status_code == 200
    assert logs.json()["totals"]["calories"] > 0
    assert len(logs.json()["entries"]) == 1

    # Delete log
    del_res = client.delete(f"/api/food-log/{log_id}", headers=_csrf())
    assert del_res.status_code == 200
