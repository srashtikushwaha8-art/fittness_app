from fastapi.testclient import TestClient

from backend.main import app


client = TestClient(app)


def test_food_database_categories_and_filters():
    res = client.get("/api/foods/database", params={"category": "Protein Foods", "limit": 12})
    assert res.status_code == 200
    payload = res.json()
    assert len(payload["categories"]) == 11
    assert payload["total"] > 0
    for item in payload["items"]:
        for field in (
            "id",
            "name",
            "category",
            "dietary_classification",
            "calories",
            "protein",
            "carbohydrates",
            "fat",
            "serving_size",
            "data_source",
        ):
            assert field in item

    veg = client.get(
        "/api/foods/database",
        params={"category": "Indian Meals", "vegetarian": True, "limit": 8},
    )
    assert veg.status_code == 200
    for item in veg.json()["items"]:
        assert item["dietary_classification"] in ("Vegetarian", "Vegan")
