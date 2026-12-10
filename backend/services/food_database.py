"""Food & Nutrition Database service integrating USDA FoodData Central, Open Food Facts, Pexels, and SQLite cache."""

from __future__ import annotations

import os
import time
from typing import Any, Dict, List, Optional, Set, Tuple

import httpx
from sqlalchemy.orm import Session

from backend.repositories import diet_system_repo
from database.models.food_catalog_cache import FoodCatalogCache
from database.session import engine

FoodCatalogCache.__table__.create(bind=engine, checkfirst=True)

_HEADERS = {"User-Agent": "FitWiseApp/1.0 (https://fitwise.local; dev@fitwise.local)"}
_QUERY_CACHE: Dict[str, Tuple[float, List[Dict[str, Any]]]] = {}
_PEXELS_CACHE: Dict[str, Tuple[Optional[str], Optional[str]]] = {}
_CACHE_TTL_SEC = 900

FOOD_DB_CATEGORIES: List[Dict[str, str]] = [
    {"id": "All Foods", "label": "All Foods", "query": "healthy meal", "icon": "🍽️"},
    {"id": "Indian Meals", "label": "Indian Meals", "query": "dal paneer roti", "icon": "🍛"},
    {"id": "Breakfast", "label": "Breakfast", "query": "oatmeal eggs breakfast", "icon": "🥣"},
    {"id": "Fruits", "label": "Fruits", "query": "apple banana mango berries", "icon": "🍎"},
    {"id": "Vegetables", "label": "Vegetables", "query": "broccoli spinach vegetables", "icon": "🥦"},
    {"id": "Protein Foods", "label": "Protein Foods", "query": "chicken breast tofu eggs", "icon": "🍗"},
    {"id": "Dairy", "label": "Dairy", "query": "greek yogurt milk paneer", "icon": "🥛"},
    {"id": "Grains", "label": "Grains", "query": "brown rice quinoa oats", "icon": "🌾"},
    {"id": "Nuts & Seeds", "label": "Nuts & Seeds", "query": "almonds walnuts chia seeds", "icon": "🥜"},
    {"id": "Snacks", "label": "Snacks", "query": "protein bar roasted chickpeas", "icon": "🥨"},
    {"id": "Supplements", "label": "Supplements", "query": "whey protein creatine", "icon": "💊"},
]


def _num(val: Any) -> Optional[float]:
    if val is None or val == "":
        return None
    try:
        return round(float(val), 1)
    except (TypeError, ValueError):
        return None


def _classify_diet(name: str, raw_tag: Optional[str] = None) -> str:
    tag = (raw_tag or "").strip().lower()
    if "vegan" in tag:
        return "Vegan"
    if "vegetarian" in tag or "eggetarian" in tag:
        return "Vegetarian"
    if "non" in tag:
        return "Non-Vegetarian"

    n = (name or "").lower()
    if any(k in n for k in ("chicken", "beef", "pork", "fish", "salmon", "tuna", "shrimp", "mutton", "lamb", "turkey", "meat")):
        return "Non-Vegetarian"
    if any(k in n for k in ("milk", "cheese", "paneer", "yogurt", "curd", "butter", "ghee", "whey", "casein", "egg")):
        return "Vegetarian"
    return "Vegan"


def _fetch_pexels_food_photo(query: str) -> Tuple[Optional[str], Optional[str]]:
    api_key = os.getenv("PEXELS_API_KEY", "").strip()
    if not api_key:
        return None, None
    key = query.strip().lower()
    if key in _PEXELS_CACHE:
        return _PEXELS_CACHE[key]
    try:
        r = httpx.get(
            "https://api.pexels.com/v1/search",
            params={"query": f"{query} food", "per_page": 1},
            headers={"Authorization": api_key, **_HEADERS},
            timeout=6.0,
        )
        if r.status_code == 200:
            photos = r.json().get("photos") or []
            if photos:
                p0 = photos[0]
                url = (p0.get("src") or {}).get("medium") or (p0.get("src") or {}).get("large")
                photographer = p0.get("photographer")
                attr = f"Photo by {photographer} on Pexels" if photographer else "Pexels"
                _PEXELS_CACHE[key] = (url, attr)
                return url, attr
    except Exception:
        pass
    _PEXELS_CACHE[key] = (None, None)
    return None, None


def _fetch_usda_foods(query: str, category: str, limit: int = 8) -> List[Dict[str, Any]]:
    api_key = os.getenv("USDA_API_KEY", "").strip() or "DEMO_KEY"
    try:
        r = httpx.get(
            "https://api.nal.usda.gov/fdc/v1/foods/search",
            params={"query": query, "pageSize": min(max(limit, 1), 15), "api_key": api_key},
            headers=_HEADERS,
            timeout=8.0,
        )
        if r.status_code != 200:
            return []
        foods = r.json().get("foods") or []
    except Exception:
        return []

    out: List[Dict[str, Any]] = []
    for f in foods:
        fdc_id = f.get("fdcId")
        name = str(f.get("description") or "").strip()
        if not fdc_id or not name:
            continue

        nutr_map: Dict[str, float] = {}
        for n in f.get("foodNutrients") or []:
            n_name = str(n.get("nutrientName") or "").lower()
            val = _num(n.get("value"))
            if val is None:
                continue
            if "energy" in n_name and str(n.get("unitName") or "").upper() == "KCAL":
                nutr_map.setdefault("calories", val)
            elif n_name.startswith("protein"):
                nutr_map.setdefault("protein", val)
            elif "carbohydrate, by difference" in n_name:
                nutr_map.setdefault("carbohydrates", val)
            elif "total lipid (fat)" in n_name:
                nutr_map.setdefault("fat", val)
            elif "fiber, total dietary" in n_name:
                nutr_map.setdefault("fiber", val)
            elif "sugars, total" in n_name or n_name == "total sugars":
                nutr_map.setdefault("sugar", val)

        serving = "100 g"
        if f.get("servingSize") and f.get("servingSizeUnit"):
            serving = f"{f.get('servingSize')} {f.get('servingSizeUnit')}"

        px_url, px_attr = _fetch_pexels_food_photo(name.split(",")[0])
        out.append(
            {
                "id": f"usda-{fdc_id}",
                "name": name.title() if name.isupper() else name,
                "category": category,
                "dietary_classification": _classify_diet(name),
                "calories": nutr_map.get("calories"),
                "protein": nutr_map.get("protein"),
                "carbohydrates": nutr_map.get("carbohydrates"),
                "fat": nutr_map.get("fat"),
                "fiber": nutr_map.get("fiber"),
                "sugar": nutr_map.get("sugar"),
                "serving_size": serving,
                "image_url": px_url,
                "image_attribution": px_attr,
                "data_source": "USDA FoodData Central",
            }
        )
    return out


def _pick_off_front(prod: Dict[str, Any]) -> Optional[str]:
    selected = prod.get("selected_images")
    if isinstance(selected, dict):
        front = selected.get("front")
        if isinstance(front, dict):
            for size_key in ("display", "small", "thumb"):
                lang_map = front.get(size_key)
                if isinstance(lang_map, dict):
                    if lang_map.get("en"):
                        return str(lang_map["en"])
                    for v in lang_map.values():
                        if v:
                            return str(v)
    url = prod.get("image_front_url") or prod.get("image_front_small_url")
    return str(url) if url else None


def _fetch_openfoodfacts_foods(query: str, category: str, limit: int = 8) -> List[Dict[str, Any]]:
    try:
        r = httpx.get(
            "https://search.openfoodfacts.org/search",
            params={
                "q": query,
                "page_size": min(max(limit, 1), 15),
                "fields": "code,product_name,serving_size,nutriments,labels_tags,image_front_url,image_front_small_url,selected_images",
            },
            headers=_HEADERS,
            timeout=8.0,
        )
        if r.status_code != 200:
            return []
        hits = r.json().get("hits") or []
    except Exception:
        return []

    out: List[Dict[str, Any]] = []
    for p in hits:
        code = str(p.get("code") or "").strip()
        name = str(p.get("product_name") or "").strip()
        if not code or not name:
            continue
        nutr = p.get("nutriments") or {}
        labels = " ".join(str(x) for x in (p.get("labels_tags") or []))
        diet_cls = _classify_diet(name, labels)
        img_url = _pick_off_front(p)
        img_attr = "Open Food Facts" if img_url else None
        if not img_url:
            img_url, img_attr = _fetch_pexels_food_photo(name)

        out.append(
            {
                "id": f"off-{code}",
                "name": name,
                "category": category,
                "dietary_classification": diet_cls,
                "calories": _num(nutr.get("energy-kcal_100g") or nutr.get("energy-kcal_serving")),
                "protein": _num(nutr.get("proteins_100g") or nutr.get("proteins_serving")),
                "carbohydrates": _num(nutr.get("carbohydrates_100g") or nutr.get("carbohydrates_serving")),
                "fat": _num(nutr.get("fat_100g") or nutr.get("fat_serving")),
                "fiber": _num(nutr.get("fiber_100g") or nutr.get("fiber_serving")),
                "sugar": _num(nutr.get("sugars_100g") or nutr.get("sugars_serving")),
                "serving_size": str(p.get("serving_size") or "100 g"),
                "image_url": img_url,
                "image_attribution": img_attr,
                "data_source": "Open Food Facts",
            }
        )
    return out


def _fetch_local_foods(db: Session, query: str, category: str, limit: int = 8) -> List[Dict[str, Any]]:
    region = "Indian" if category == "Indian Meals" else None
    rows, _ = diet_system_repo.search_combined_foods(
        db=db,
        q=query if category != "Indian Meals" else (query if query != "dal paneer roti" else None),
        region=region,
        limit=limit,
        offset=0,
    )
    out: List[Dict[str, Any]] = []
    for f in rows:
        px_url, px_attr = _fetch_pexels_food_photo(f.food_name.split(",")[0])
        out.append(
            {
                "id": f"local-{f.food_id}",
                "food_id": f.food_id,
                "name": f.food_name,
                "category": category,
                "dietary_classification": _classify_diet(f.food_name, f.dietary_tag),
                "calories": _num(f.calories),
                "protein": _num(f.protein),
                "carbohydrates": _num(f.carbohydrates),
                "fat": _num(f.fat),
                "fiber": _num(f.fiber),
                "sugar": _num(f.sugar),
                "serving_size": f.serving_size or "100 g",
                "image_url": px_url,
                "image_attribution": px_attr,
                "data_source": f.food_source or "Local Food Dataset",
            }
        )
    return out


def _persist_cache_rows(db: Session, items: List[Dict[str, Any]]) -> None:
    FoodCatalogCache.__table__.create(bind=engine, checkfirst=True)
    for item in items:
        row = db.query(FoodCatalogCache).filter(FoodCatalogCache.id == item["id"]).first()
        if row is None:
            db.add(
                FoodCatalogCache(
                    id=item["id"][:120],
                    name=item["name"][:255],
                    category=item["category"][:80],
                    dietary_classification=item["dietary_classification"][:40],
                    calories=item.get("calories"),
                    protein=item.get("protein"),
                    carbohydrates=item.get("carbohydrates"),
                    fat=item.get("fat"),
                    fiber=item.get("fiber"),
                    sugar=item.get("sugar"),
                    serving_size=str(item.get("serving_size") or "100 g")[:80],
                    image_url=item.get("image_url"),
                    image_attribution=item.get("image_attribution"),
                    data_source=item["data_source"][:80],
                )
            )
    db.commit()


def query_food_database(
    db: Session,
    *,
    category: str = "All Foods",
    q: Optional[str] = None,
    high_protein: bool = False,
    low_carb: bool = False,
    low_fat: bool = False,
    vegetarian: bool = False,
    limit: int = 24,
) -> Dict[str, Any]:
    cat_meta = next(
        (c for c in FOOD_DB_CATEGORIES if c["id"].lower() == (category or "").strip().lower()),
        FOOD_DB_CATEGORIES[0],
    )
    search_q = q.strip() if q and q.strip() else cat_meta["query"]
    cache_key = f"{cat_meta['id'].lower()}::{search_q.lower()}"

    now = time.time()
    cached = _QUERY_CACHE.get(cache_key)
    if cached and (now - cached[0]) < _CACHE_TTL_SEC:
        items = list(cached[1])
    else:
        local_items = _fetch_local_foods(db, search_q, cat_meta["id"], limit=8)
        off_items = _fetch_openfoodfacts_foods(search_q, cat_meta["id"], limit=8)
        usda_items = _fetch_usda_foods(search_q, cat_meta["id"], limit=8)

        combined = off_items + usda_items + local_items
        seen_ids: Set[str] = set()
        used_urls: Set[str] = set()
        deduped: List[Dict[str, Any]] = []
        for it in combined:
            if it["id"] in seen_ids:
                continue
            seen_ids.add(it["id"])
            img = it.get("image_url")
            if img:
                if img in used_urls:
                    it = {**it, "image_url": None, "image_attribution": None}
                else:
                    used_urls.add(img)
            deduped.append(it)

        deduped.sort(key=lambda x: (0 if x.get("image_url") else 1, x["name"].lower()))
        _persist_cache_rows(db, deduped[:24])
        _QUERY_CACHE[cache_key] = (now, deduped)
        items = deduped

    if high_protein:
        items = [i for i in items if (i.get("protein") or 0) >= 12]
    if low_carb:
        items = [i for i in items if i.get("carbohydrates") is not None and i["carbohydrates"] <= 15]
    if low_fat:
        items = [i for i in items if i.get("fat") is not None and i["fat"] <= 5]
    if vegetarian:
        items = [i for i in items if i.get("dietary_classification") in ("Vegetarian", "Vegan")]

    return {
        "category": cat_meta["id"],
        "categories": FOOD_DB_CATEGORIES,
        "pexels_configured": bool(os.getenv("PEXELS_API_KEY", "").strip()),
        "total": len(items),
        "items": items[:limit],
    }
