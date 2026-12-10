import asyncio
from fastapi.testclient import TestClient

from backend.main import app
from backend.services.unified_food_service import (
    _upsert_food_bundle,
    ensure_unified_seed_data,
    fetch_foodiecrisp_foods,
    fetch_openfoodfacts_foods,
    fetch_themealdb_foods,
    fetch_usda_foods,
)
from database.models.unified_food import (
    FoodCategory,
    FoodImage,
    FoodIngredient,
    FoodNutrient,
    FoodRecord,
    FoodServing,
    FoodSource,
)
from tests.conftest import TestingSessionLocal

client = TestClient(app)


def test_unified_categories_seeded_16():
    r = client.get("/api/unified-foods/categories")
    assert r.status_code == 200
    cats = r.json()["categories"]
    assert len(cats) == 16
    names = {c["name"] for c in cats}
    assert "Fruits" in names
    assert "Packaged Foods" in names
    assert "Indian Dishes" in names
    assert "International Dishes" in names


def test_unified_7_tables_storage_and_filters():
    db = TestingSessionLocal()
    try:
        cats_map = ensure_unified_seed_data(db)
        assert db.query(FoodSource).count() == 4
        assert db.query(FoodCategory).count() == 16

        _upsert_food_bundle(
            db,
            cats_map,
            {
                "id": "test:usda_apple",
                "source_id": "999999",
                "source_name": "USDA FoodData Central",
                "name": "Test Fresh Apple",
                "category_name": "Fruits",
                "dietary_classification": "Vegan",
                "calories_100g": 52.0,
                "protein_100g": 0.3,
                "carbohydrates_100g": 14.0,
                "fat_100g": 0.2,
                "fiber_100g": 2.4,
                "sugar_100g": 10.4,
                "vitamins": {"Vitamin C": "4.6 mg"},
                "minerals": {"Potassium": "107 mg"},
                "servings": [{"label": "1 medium (182g)", "grams": 182.0}],
                "ingredients_text": "Apple",
                "image_url": "https://example.org/test-apple.jpg",
                "image_source": "Wikimedia Commons",
                "image_attribution": "Test",
            },
        )
        db.commit()

        assert db.get(FoodRecord, "test:usda_apple") is not None
        assert db.get(FoodNutrient, "test:usda_apple") is not None
        assert db.get(FoodImage, "test:usda_apple") is not None
        assert db.get(FoodIngredient, "test:usda_apple") is not None
        assert db.query(FoodServing).filter_by(food_id="test:usda_apple").count() == 1
    finally:
        db.close()

    d = client.get("/api/unified-foods/test:usda_apple")
    assert d.status_code == 200
    detail = d.json()
    assert detail["calories_100g"] == 52.0
    assert detail["vitamins"]["Vitamin C"] == "4.6 mg"

    r = client.get("/api/unified-foods", params={"q": "Test Fresh Apple", "dietary": "Vegan", "page_size": 60})
    assert r.status_code == 200
    items = r.json()["items"]
    assert any(i["id"] == "test:usda_apple" for i in items), f"Got {len(items)} items: {[i['id'] for i in items[:5]]}"


def test_live_4_apis_connectivity():
    import httpx

    async def _probe():
        used = set()
        async with httpx.AsyncClient() as hc:
            usda = await fetch_usda_foods(hc, "banana raw", "Fruits", used, page_size=2)
            off = await fetch_openfoodfacts_foods(hc, "oatmeal", "Packaged Foods", used, page_size=2)
            mealdb = await fetch_themealdb_foods(hc, "Indian Dishes", used, search_query="curry", limit=2)
            fc = await fetch_foodiecrisp_foods(hc, "fruits", "Fruits", used, limit=2)
        return usda, off, mealdb, fc

    usda, off, mealdb, fc = asyncio.run(_probe())
    assert len(usda) >= 1
    assert len(off) >= 1
    assert len(mealdb) >= 1
    assert len(fc) >= 1
    # TheMealDB recipes must not fabricate nutrition values
    assert "calories_100g" not in mealdb[0] or mealdb[0].get("calories_100g") is None
