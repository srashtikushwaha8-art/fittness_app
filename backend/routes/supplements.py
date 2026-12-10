from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from backend.dependencies import get_db
from backend.repositories import supplement_repo
from backend.services import supplement_discovery

router = APIRouter(prefix="/api/supplements", tags=["supplements"])


@router.get("/discover")
async def discover_supplements(
    category: str = Query("Whey Protein"),
    q: Optional[str] = Query(None, max_length=80),
    brand: Optional[str] = Query(None, max_length=80),
    limit: int = Query(16, ge=1, le=40),
):
    return supplement_discovery.discover_supplements(
        category=category,
        q=q,
        brand=brand,
        limit=limit,
    )


@router.get("/discover/{item_id}")
async def get_discovered_supplement(item_id: str):
    item = supplement_discovery.get_discovered_supplement_detail(item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Supplement not found")
    return item


@router.get("/categories")
async def list_supplement_categories(db: Session = Depends(get_db)):
    return {"categories": supplement_repo.get_supplement_categories(db)}


@router.get("")
async def list_supplements(
    q: Optional[str] = Query(None, max_length=80),
    category: Optional[str] = Query(None),
    form: Optional[str] = Query(None),
    limit: int = Query(30, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
):
    items, total = supplement_repo.search_supplements(
        db=db,
        q=q,
        category=category,
        form=form,
        limit=limit,
        offset=offset,
    )
    return {"total": total, "count": len(items), "items": items}


@router.get("/{supplement_id}")
async def get_supplement(supplement_id: str, db: Session = Depends(get_db)):
    item = supplement_repo.get_supplement_by_id(db, supplement_id)
    if not item:
        raise HTTPException(status_code=404, detail="Supplement not found")
    return item
