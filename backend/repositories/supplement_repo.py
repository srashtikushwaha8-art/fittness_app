import json
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import httpx
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from database.models.supplement import Supplement
from database.session import engine

Supplement.__table__.create(bind=engine, checkfirst=True)

_ROOT = Path(__file__).resolve().parent.parent.parent
_JSON_CANDIDATES = [
    _ROOT / "backend" / "data" / "fitness_supplement_dataset" / "fitness_supplement_dataset" / "supplements.json",
    _ROOT / "database" / "fitness_supplement_dataset" / "supplements.json",
]


def _resolve_json_path() -> Optional[Path]:
    for p in _JSON_CANDIDATES:
        if p.exists():
            return p
    return None


def ensure_supplements_seeded(db: Session) -> int:
    """Load all records from supplements.json into SQLite once without duplicates."""
    existing_count = db.query(func.count(Supplement.id)).scalar() or 0
    if existing_count > 0:
        return existing_count

    json_path = _resolve_json_path()
    if json_path is None:
        return 0

    raw = json.loads(json_path.read_text(encoding="utf-8"))
    rows = raw.get("supplements", []) if isinstance(raw, dict) else raw

    seen_ids = set()
    seen_slugs = set()
    batch: List[Supplement] = []

    for r in rows:
        if not isinstance(r, dict) or not r.get("id"):
            continue
        sid = str(r["id"]).strip()
        slug = str(r.get("slug") or sid.lower()).strip()
        if sid in seen_ids or slug in seen_slugs:
            continue
        seen_ids.add(sid)
        seen_slugs.add(slug)

        nps = r.get("nutrition_per_serving")
        batch.append(
            Supplement(
                id=sid,
                slug=slug[:255],
                name=str(r.get("name", ""))[:255],
                display_name=str(r.get("display_name") or r.get("name") or sid)[:255],
                category=str(r.get("category") or "Other nutrition")[:120],
                ingredient_or_type=str(r.get("ingredient_or_type") or "")[:255],
                catalogue_form=str(r.get("catalogue_form") or "Unspecified")[:80],
                form_verified=bool(r.get("form_verified", False)),
                description=str(r.get("description") or ""),
                claimed_benefits_json=json.dumps(r.get("claimed_benefits") or []),
                nutrition_per_serving_json=json.dumps(nps) if nps is not None else None,
                serving_size=str(r["serving_size"])[:120] if r.get("serving_size") else None,
                allergens_json=json.dumps(r.get("allergens") or []),
                safety_notes=str(r.get("safety_notes") or ""),
                contraindications=str(r.get("contraindications") or ""),
                image_url=r.get("image_url"),
                image_search_url=r.get("image_search_url"),
                image_source=r.get("image_source"),
                reference_search_url=r.get("reference_search_url"),
                data_status=str(r.get("data_status") or "catalogue")[:64],
            )
        )
        if len(batch) >= 500:
            db.bulk_save_objects(batch)
            db.commit()
            batch.clear()

    if batch:
        db.bulk_save_objects(batch)
        db.commit()

    return db.query(func.count(Supplement.id)).scalar() or 0


def serialize_supplement(s: Supplement) -> Dict[str, Any]:
    return {
        "id": s.id,
        "slug": s.slug,
        "name": s.name,
        "display_name": s.display_name,
        "category": s.category,
        "ingredient_or_type": s.ingredient_or_type,
        "catalogue_form": s.catalogue_form,
        "form_verified": s.form_verified,
        "description": s.description,
        "claimed_benefits": json.loads(s.claimed_benefits_json),
        "nutrition_per_serving": json.loads(s.nutrition_per_serving_json)
        if s.nutrition_per_serving_json
        else None,
        "serving_size": s.serving_size,
        "allergens": json.loads(s.allergens_json),
        "safety_notes": s.safety_notes,
        "contraindications": s.contraindications,
        "image_url": s.image_url,
        "image_search_url": s.image_search_url,
        "image_source": s.image_source,
        "reference_search_url": s.reference_search_url,
        "data_status": s.data_status,
    }


def search_supplements(
    db: Session,
    q: Optional[str] = None,
    category: Optional[str] = None,
    form: Optional[str] = None,
    limit: int = 30,
    offset: int = 0,
) -> Tuple[List[Dict[str, Any]], int]:
    ensure_supplements_seeded(db)
    query = db.query(Supplement)

    if q and q.strip():
        term = f"%{q.strip()}%"
        query = query.filter(
            or_(
                Supplement.name.ilike(term),
                Supplement.display_name.ilike(term),
                Supplement.ingredient_or_type.ilike(term),
                Supplement.category.ilike(term),
            )
        )
    if category and category.strip():
        query = query.filter(Supplement.category == category.strip())
    if form and form.strip():
        query = query.filter(Supplement.catalogue_form.ilike(form.strip()))

    total = query.count()
    items = query.order_by(Supplement.id.asc()).offset(offset).limit(limit).all()
    return [serialize_supplement(s) for s in items], total


def get_supplement_categories(db: Session) -> List[Dict[str, Any]]:
    ensure_supplements_seeded(db)
    rows = (
        db.query(Supplement.category, func.count(Supplement.id))
        .group_by(Supplement.category)
        .order_by(Supplement.category.asc())
        .all()
    )
    return [{"category": cat, "count": cnt} for cat, cnt in rows]


def get_supplement_by_id(db: Session, supplement_id: str) -> Optional[Dict[str, Any]]:
    ensure_supplements_seeded(db)
    row = (
        db.query(Supplement)
        .filter(or_(Supplement.id == supplement_id, Supplement.slug == supplement_id))
        .first()
    )
    return serialize_supplement(row) if row else None


_WIKIMEDIA_API = "https://commons.wikimedia.org/w/api.php"
_WIKIMEDIA_HEADERS = {"User-Agent": "FitWiseApp/1.0 (https://fitwise.local; dev@fitwise.local)"}
_IMAGE_QUERY_CACHE: Dict[str, Optional[str]] = {}


def _query_wikimedia_image(query: str) -> Optional[str]:
    key = query.strip().lower()
    if not key:
        return None
    if key in _IMAGE_QUERY_CACHE:
        return _IMAGE_QUERY_CACHE[key]

    params = {
        "action": "query",
        "format": "json",
        "generator": "search",
        "gsrsearch": f"filetype:bitmap {query}",
        "gsrnamespace": 6,
        "gsrlimit": 1,
        "prop": "imageinfo",
        "iiprop": "url",
        "iiurlwidth": 700,
    }
    try:
        res = httpx.get(_WIKIMEDIA_API, params=params, headers=_WIKIMEDIA_HEADERS, timeout=8.0)
        res.raise_for_status()
        pages = res.json().get("query", {}).get("pages", {})
        page = next(iter(pages.values()), None)
        info = (page or {}).get("imageinfo", [{}])[0]
        url = info.get("thumburl") or info.get("url")
        _IMAGE_QUERY_CACHE[key] = url
        return url
    except Exception:
        return None


def resolve_and_cache_supplement_image(db: Session, supplement_id: str) -> Optional[str]:
    """Return cached image_url or resolve via Wikimedia Commons and persist to SQLite."""
    ensure_supplements_seeded(db)
    row = (
        db.query(Supplement)
        .filter(or_(Supplement.id == supplement_id, Supplement.slug == supplement_id))
        .first()
    )
    if row is None:
        return None
    if row.image_url:
        return row.image_url

    candidates = [
        row.name,
        row.ingredient_or_type,
        f"{row.category} supplement",
    ]
    resolved_url: Optional[str] = None
    for q in candidates:
        if not q or not q.strip():
            continue
        resolved_url = _query_wikimedia_image(q.strip())
        if resolved_url:
            break

    if resolved_url:
        row.image_url = resolved_url
        row.image_source = "Wikimedia Commons (verified via MediaSearch API)"
        db.commit()

    return resolved_url
