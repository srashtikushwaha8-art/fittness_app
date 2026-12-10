from unittest.mock import patch

from fastapi.testclient import TestClient

from backend.main import app
from backend.services import image_mapper


client = TestClient(app)


def test_image_resolve_enforces_unique_urls_and_schema():
    shared_url = "https://example.com/shared.jpg"
    unique_url = "https://example.com/unique.jpg"

    with patch.object(
        image_mapper,
        "_fetch_nih_dsld_supplement_candidates",
        side_effect=[
            [
                {"imageUrl": shared_url, "brand": "BrandA", "imageSource": "NIH DSLD", "barcode": "111"},
            ],
            [
                {"imageUrl": shared_url, "brand": "BrandA", "imageSource": "NIH DSLD", "barcode": "111"},
                {"imageUrl": unique_url, "brand": "BrandB", "imageSource": "NIH DSLD", "barcode": "222"},
            ],
        ],
    ), patch.object(image_mapper, "_verify_image_url", return_value=True):
        r1 = client.get(
            "/api/images/resolve",
            params={"id": "test-sup-1", "name": "Creatine Monohydrate", "category": "supplement"},
        )
        r2 = client.get(
            "/api/images/resolve",
            params={"id": "test-sup-2", "name": "Whey Isolate", "category": "supplement"},
        )

    assert r1.status_code == 200
    assert r2.status_code == 200
    d1, d2 = r1.json(), r2.json()
    assert d1["imageUrl"] == shared_url
    assert d2["imageUrl"] == unique_url
    assert d1["imageUrl"] != d2["imageUrl"]
    assert d1["imageSource"] == "NIH DSLD"
    assert set(d1.keys()) == {"id", "name", "category", "brand", "imageUrl", "imageSource", "barcode"}
