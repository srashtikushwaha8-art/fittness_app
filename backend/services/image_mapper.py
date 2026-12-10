"""Unique, verified image resolution across Spoonacular, Open Food Facts, and NIH DSLD."""

from __future__ import annotations

import re
from typing import Any, Dict, List, Optional, Set

import httpx
from sqlalchemy.orm import Session

from backend.core import config
from database.models.image_mapping import ImageMapping
from database.session import engine

ImageMapping.__table__.create(bind=engine, checkfirst=True)

_HEADERS = {"User-Agent": "FitWiseApp/1.0 (https://fitwise.local; dev@fitwise.local)"}

VALID_CATEGORIES = ("dish", "fruit_veg", "packaged", "supplement")


def normalize_image_category(raw_category: str, food_name: str = "") -> str:
    cat = (raw_category or "").strip().lower()
    if cat in VALID_CATEGORIES:
        return cat
    if "supplement" in cat or "protein" in cat or "amino" in cat or "vitamin" in cat or "mineral" in cat or "herb" in cat:
        return "supplement"
    if any(k in cat for k in ("fruit", "vegetable", "produce", "greens")):
        return "fruit_veg"
    if any(k in cat for k in ("packaged", "cereal", "snack", "beverage", "dairy", "bakery", "condiment")):
        return "packaged"

    # Infer from name if category is generic
    n = (food_name or "").lower()
    if any(k in n for k in ("apple", "banana", "mango", "broccoli", "spinach", "carrot", "tomato", "orange", "berry", "berries", "cucumber", "avocado", "onion", "potato")):
        return "fruit_veg"
    if any(k in n for k in ("creatine", "whey", "isolate", "mass gainer", "bcaa", "pre-workout", "preworkout", "glutamine", "omega", "multivitamin")):
        return "supplement"
    return "dish"


def _clean_query(name: str) -> str:
    base = re.split(r"[,(]", name or "")[0].strip()
    return base[:64] or (name or "").strip()[:64]


def _verify_image_url(url: str) -> bool:
    if not url or not url.startswith("http"):
        return False
    try:
        r = httpx.head(url, headers=_HEADERS, timeout=6.0, follow_redirects=True)
        if r.status_code == 405:
            r = httpx.get(url, headers=_HEADERS, timeout=6.0, follow_redirects=True)
        ctype = (r.headers.get("content-type") or "").lower()
        return 200 <= r.status_code < 300 and (ctype.startswith("image/") or "octet-stream" in ctype)
    except Exception:
        return False


def _fetch_pexels_candidates(name: str) -> List[Dict[str, Any]]:
    import os
    pexels_key = os.getenv("PEXELS_API_KEY", "").strip()
    if not pexels_key:
        return []
    q = _clean_query(name)
    try:
        r = httpx.get(
            "https://api.pexels.com/v1/search",
            params={"query": f"{q} food", "per_page": 5},
            headers={"Authorization": pexels_key, **_HEADERS},
            timeout=8.0,
        )
        if r.status_code != 200:
            return []
        out = []
        for p in r.json().get("photos") or []:
            src = (p.get("src") or {}).get("medium") or (p.get("src") or {}).get("large")
            if src:
                out.append(
                    {
                        "imageUrl": str(src),
                        "brand": None,
                        "imageSource": "Pexels",
                        "barcode": None,
                    }
                )
        return out
    except Exception:
        return []


def _fetch_spoonacular_dish_candidates(name: str) -> List[Dict[str, Any]]:
    key = config.FOOD_API_KEY
    if not key:
        return []
    q = _clean_query(name)
    try:
        r = httpx.get(
            "https://api.spoonacular.com/recipes/complexSearch",
            params={"query": q, "number": 6, "apiKey": key},
            headers=_HEADERS,
            timeout=8.0,
        )
        if r.status_code != 200:
            return []
        out = []
        for item in r.json().get("results") or []:
            img = item.get("image")
            if img:
                out.append(
                    {
                        "imageUrl": str(img),
                        "brand": None,
                        "imageSource": "Spoonacular",
                        "barcode": None,
                    }
                )
        return out
    except Exception:
        return []


def _fetch_spoonacular_ingredient_candidates(name: str) -> List[Dict[str, Any]]:
    key = config.FOOD_API_KEY
    if not key:
        return []
    q = _clean_query(name)
    try:
        r = httpx.get(
            "https://api.spoonacular.com/food/ingredients/search",
            params={"query": q, "number": 6, "apiKey": key},
            headers=_HEADERS,
            timeout=8.0,
        )
        if r.status_code != 200:
            return []
        out = []
        for item in r.json().get("results") or []:
            img = item.get("image")
            if img:
                out.append(
                    {
                        "imageUrl": f"https://img.spoonacular.com/ingredients_500x500/{img}",
                        "brand": None,
                        "imageSource": "Spoonacular Ingredient DB",
                        "barcode": None,
                    }
                )
        return out
    except Exception:
        return []


def _pick_off_front_url(product: Dict[str, Any]) -> Optional[str]:
    selected = product.get("selected_images") or {}
    front = selected.get("front") or {}
    for size_key in ("display", "small", "thumb"):
        lang_map = front.get(size_key) or {}
        if isinstance(lang_map, dict):
            if "en" in lang_map and lang_map["en"]:
                return str(lang_map["en"])
            for val in lang_map.values():
                if val:
                    return str(val)
    return product.get("image_front_url") or product.get("image_url")


def _fetch_openfoodfacts_packaged_candidates(name: str) -> List[Dict[str, Any]]:
    q = _clean_query(name)
    try:
        r = httpx.get(
            "https://search.openfoodfacts.org/search",
            params={
                "q": q,
                "page_size": 8,
                "fields": "code,product_name,brands,selected_images,image_front_url,image_front_small_url",
            },
            headers=_HEADERS,
            timeout=8.0,
        )
        if r.status_code != 200:
            return []
        out = []
        for prod in r.json().get("hits") or []:
            img = _pick_off_front_url(prod)
            if not img:
                continue
            barcode = str(prod.get("code") or "").strip() or None
            brand = str(prod.get("brands") or "").split(",")[0].strip() or None
            out.append(
                {
                    "imageUrl": str(img),
                    "brand": brand,
                    "imageSource": "Open Food Facts",
                    "barcode": barcode,
                }
            )
        return out
    except Exception:
        return []


def _fetch_nih_dsld_supplement_candidates(name: str) -> List[Dict[str, Any]]:
    q = _clean_query(name)
    try:
        r = httpx.get(
            "https://api.ods.od.nih.gov/dsld/v9/search-filter",
            params={"q": q, "size": 10},
            headers=_HEADERS,
            timeout=10.0,
        )
        if r.status_code != 200:
            return []
        out = []
        for hit in r.json().get("hits") or []:
            dsld_id = str(hit.get("_id") or "").strip()
            if not dsld_id:
                continue
            src = hit.get("_source") or {}
            brand = str(src.get("brandName") or "").strip() or None
            upc = str(src.get("upcSku") or "").strip() or None
            out.append(
                {
                    "imageUrl": f"https://api.ods.od.nih.gov/dsld/s3/pdf/thumbnails/{dsld_id}.jpg",
                    "brand": brand,
                    "imageSource": "NIH DSLD",
                    "barcode": upc,
                }
            )
        return out
    except Exception:
        return []


def serialize_mapping(row: ImageMapping) -> Dict[str, Any]:
    return {
        "id": row.id,
        "name": row.name,
        "category": row.category,
        "brand": row.brand,
        "imageUrl": row.image_url,
        "imageSource": row.image_source,
        "barcode": row.barcode,
    }


def resolve_unique_image(
    db: Session,
    *,
    item_id: str,
    name: str,
    category: str,
) -> Dict[str, Any]:
    """Resolve, verify, deduplicate, and persist a unique image mapping for an item ID."""
    ImageMapping.__table__.create(bind=engine, checkfirst=True)
    norm_cat = normalize_image_category(category, name)

    existing = db.query(ImageMapping).filter(ImageMapping.id == item_id).first()
    if existing is not None and existing.image_url:
        return serialize_mapping(existing)

    used_urls: Set[str] = {
        row[0]
        for row in db.query(ImageMapping.image_url)
        .filter(ImageMapping.image_url.isnot(None), ImageMapping.id != item_id)
        .all()
        if row[0]
    }

    if norm_cat == "dish":
        candidates = _fetch_pexels_candidates(name) or _fetch_openfoodfacts_packaged_candidates(name) or _fetch_spoonacular_dish_candidates(name)
        default_source = "Pexels"
    elif norm_cat == "fruit_veg":
        candidates = _fetch_pexels_candidates(name) or _fetch_openfoodfacts_packaged_candidates(name) or _fetch_spoonacular_ingredient_candidates(name)
        default_source = "Pexels"
    elif norm_cat == "packaged":
        candidates = _fetch_openfoodfacts_packaged_candidates(name)
        default_source = "Open Food Facts"
    else:
        candidates = _fetch_nih_dsld_supplement_candidates(name)
        default_source = "NIH DSLD"

    chosen: Optional[Dict[str, Any]] = None
    for cand in candidates:
        url = cand["imageUrl"]
        if url in used_urls:
            continue
        if _verify_image_url(url):
            chosen = cand
            break

    if existing is None:
        existing = ImageMapping(
            id=item_id,
            name=name[:255],
            category=norm_cat,
            brand=chosen["brand"] if chosen else None,
            image_url=chosen["imageUrl"] if chosen else None,
            image_source=chosen["imageSource"] if chosen else default_source,
            barcode=chosen["barcode"] if chosen else None,
        )
        db.add(existing)
    else:
        existing.name = name[:255]
        existing.category = norm_cat
        existing.brand = chosen["brand"] if chosen else existing.brand
        existing.image_url = chosen["imageUrl"] if chosen else None
        existing.image_source = chosen["imageSource"] if chosen else default_source
        existing.barcode = chosen["barcode"] if chosen else existing.barcode

    db.commit()
    db.refresh(existing)
    return serialize_mapping(existing)
