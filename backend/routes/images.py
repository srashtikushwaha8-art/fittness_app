from collections import Counter
from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from backend.dependencies import get_db
from backend.services.image_mapper import resolve_unique_image, serialize_mapping
from database.models.image_mapping import ImageMapping

router = APIRouter(prefix="/api/images", tags=["images"])


@router.get("/resolve")
async def resolve_item_image(
    id: str = Query(..., min_length=1, max_length=120),
    name: str = Query(..., min_length=1, max_length=255),
    category: str = Query("dish", max_length=60),
    db: Session = Depends(get_db),
):
    return resolve_unique_image(db, item_id=id, name=name, category=category)


@router.get("/mappings")
async def list_image_mappings(
    category: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    query = db.query(ImageMapping)
    if category:
        query = query.filter(ImageMapping.category == category.strip().lower())
    rows = query.all()
    items = [serialize_mapping(r) for r in rows]
    urls = [i["imageUrl"] for i in items if i["imageUrl"]]
    url_counts = Counter(urls)
    duplicates = [u for u, cnt in url_counts.items() if cnt > 1]
    return {
        "total": len(items),
        "fetched": len(urls),
        "missing": len(items) - len(urls),
        "duplicate_urls": len(duplicates),
        "items": items,
    }
