from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import RedirectResponse
from sqlalchemy.orm import Session

from backend.dependencies import get_db
from backend.repositories import supplement_repo

router = APIRouter(prefix="/api/supplements", tags=["supplements"])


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


@router.get("/{supplement_id}/image")
async def get_supplement_image(supplement_id: str, db: Session = Depends(get_db)):
    url = supplement_repo.resolve_and_cache_supplement_image(db, supplement_id)
    if not url:
        raise HTTPException(status_code=404, detail="Supplement image unavailable")
    return RedirectResponse(url=url, status_code=302)


@router.get("/{supplement_id}")
async def get_supplement(supplement_id: str, db: Session = Depends(get_db)):
    item = supplement_repo.get_supplement_by_id(db, supplement_id)
    if not item:
        raise HTTPException(status_code=404, detail="Supplement not found")
    return item
