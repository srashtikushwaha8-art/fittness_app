from fastapi.testclient import TestClient

from backend.main import app


client = TestClient(app)


def test_supplements_categories_and_total_count():
    res = client.get("/api/supplements/categories")
    assert res.status_code == 200
    payload = res.json()
    categories = payload["categories"]
    assert len(categories) == 10
    total_from_categories = sum(item["count"] for item in categories)
    assert total_from_categories == 1648


def test_supplements_search_and_category_filter():
    res = client.get("/api/supplements", params={"q": "whey", "category": "Protein", "limit": 24, "offset": 0})
    assert res.status_code == 200
    payload = res.json()
    assert payload["total"] > 0
    assert payload["count"] == len(payload["items"])
    assert payload["count"] <= 24
    for item in payload["items"]:
        assert item["category"] == "Protein"
        searchable = " ".join(
            str(item.get(k) or "") for k in ("name", "display_name", "ingredient_or_type", "description")
        ).lower()
        assert "whey" in searchable


def test_supplements_no_duplicate_ids():
    seen_ids = []
    offset = 0
    total = None
    while True:
        res = client.get("/api/supplements", params={"limit": 100, "offset": offset})
        assert res.status_code == 200
        payload = res.json()
        if total is None:
            total = payload["total"]
        items = payload["items"]
        if not items:
            break
        seen_ids.extend(item["id"] for item in items)
        offset += len(items)
        if offset >= total:
            break

    assert total == 1648
    assert len(seen_ids) == 1648
    assert len(seen_ids) == len(set(seen_ids))


def test_supplement_detail_and_not_found():
    res = client.get("/api/supplements/SUP0001")
    assert res.status_code == 200
    detail = res.json()
    assert detail["id"] == "SUP0001"
    for key in (
        "safety_notes",
        "contraindications",
        "ingredient_or_type",
        "image_source",
        "allergens",
        "claimed_benefits",
    ):
        assert key in detail

    missing = client.get("/api/supplements/DOES_NOT_EXIST_9999")
    assert missing.status_code == 404


def test_supplement_discovery_categories_and_unique_images():
    res = client.get("/api/supplements/discover", params={"category": "Whey Protein", "limit": 12})
    assert res.status_code == 200
    payload = res.json()
    assert len(payload["categories"]) == 14
    urls = [it["image_url"] for it in payload["items"] if it.get("image_url")]
    assert len(urls) == len(set(urls))
    if payload["items"]:
        first_id = payload["items"][0]["id"]
        det = client.get(f"/api/supplements/discover/{first_id}")
        assert det.status_code == 200
