"""Real-time Supplement Discovery service integrating Open Food Facts & NIH DSLD."""

from __future__ import annotations

import time
from typing import Any, Dict, List, Optional, Set

import httpx

_HEADERS = {"User-Agent": "FitWiseApp/1.0 (https://fitwise.local; dev@fitwise.local)"}
_CACHE_TTL_SEC = 900
_DISCOVERY_CACHE: Dict[str, tuple[float, List[Dict[str, Any]]]] = {}
_DETAIL_CACHE: Dict[str, Dict[str, Any]] = {}

DISCOVERY_CATEGORIES: List[Dict[str, str]] = [
    {"id": "Whey Protein", "label": "Whey Protein", "query": "whey protein", "icon": "🥛"},
    {"id": "Plant-Based Protein", "label": "Plant-Based Protein", "query": "plant protein powder", "icon": "🌱"},
    {"id": "Vegan Protein", "label": "Vegan Protein", "query": "vegan protein powder", "icon": "🌿"},
    {"id": "Pea Protein", "label": "Pea Protein", "query": "pea protein", "icon": "🫛"},
    {"id": "Soy Protein", "label": "Soy Protein", "query": "soy protein isolate", "icon": "🫘"},
    {"id": "Casein Protein", "label": "Casein Protein", "query": "casein protein", "icon": "🥣"},
    {"id": "Creatine", "label": "Creatine", "query": "creatine monohydrate", "icon": "⚡"},
    {"id": "Pre-Workout", "label": "Pre-Workout", "query": "pre workout supplement", "icon": "🔥"},
    {"id": "Mass Gainer", "label": "Mass Gainer", "query": "mass gainer protein", "icon": "💪"},
    {"id": "BCAA / EAA", "label": "BCAA / EAA", "query": "bcaa amino acids", "icon": "🧬"},
    {"id": "Multivitamins", "label": "Multivitamins", "query": "multivitamin", "icon": "💊"},
    {"id": "Omega-3", "label": "Omega-3", "query": "omega 3 fish oil", "icon": "🐟"},
    {"id": "Vitamins", "label": "Vitamins", "query": "vitamin d3", "icon": "☀️"},
    {"id": "Minerals", "label": "Minerals", "query": "magnesium zinc supplement", "icon": "🪨"},
]


def _clean_off_brand(raw: Any) -> str:
    if isinstance(raw, list) and raw:
        val = str(raw[0])
    else:
        val = str(raw or "")
    val = val.split(",")[0].strip()
    if ":" in val:
        val = val.split(":", 1)[1].strip()
    return val or "Unknown Brand"


def _pick_off_front_image(prod: Dict[str, Any]) -> Optional[str]:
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


def _num_or_none(val: Any) -> Optional[float]:
    if val is None or val == "":
        return None
    try:
        return round(float(val), 1)
    except (TypeError, ValueError):
        return None


def _fetch_openfoodfacts(query: str, category: str, limit: int = 10) -> List[Dict[str, Any]]:
    try:
        r = httpx.get(
            "https://search.openfoodfacts.org/search",
            params={
                "q": query,
                "page_size": min(max(limit, 1), 20),
                "fields": "code,product_name,brands,brands_tags,serving_size,nutriments,ingredients_text,image_front_url,image_front_small_url,selected_images",
            },
            headers=_HEADERS,
            timeout=10.0,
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
        brand = _clean_off_brand(p.get("brands") or p.get("brands_tags"))
        serving_size = str(p.get("serving_size") or "").strip() or None
        front_img = _pick_off_front_image(p)
        calories = _num_or_none(nutr.get("energy-kcal_serving") or nutr.get("energy-kcal_100g"))
        protein = _num_or_none(nutr.get("proteins_serving") or nutr.get("proteins_100g"))
        carbs = _num_or_none(nutr.get("carbohydrates_serving") or nutr.get("carbohydrates_100g"))
        fat = _num_or_none(nutr.get("fat_serving") or nutr.get("fat_100g"))
        fiber = _num_or_none(nutr.get("fiber_serving") or nutr.get("fiber_100g"))

        item = {
            "id": f"off-{code}",
            "raw_id": code,
            "source": "Open Food Facts",
            "name": name,
            "brand": brand,
            "category": category,
            "serving_size": serving_size,
            "calories": calories,
            "protein": protein,
            "carbohydrates": carbs,
            "fat": fat,
            "fiber": fiber,
            "ingredients": str(p.get("ingredients_text") or "").strip() or None,
            "barcode": code,
            "price": None,
            "image_url": front_img,
            "label_image_url": None,
            "is_front_packaging": bool(front_img),
        }
        _DETAIL_CACHE[item["id"]] = item
        out.append(item)
    return out


def _fetch_nih_dsld(query: str, category: str, limit: int = 8) -> List[Dict[str, Any]]:
    try:
        r = httpx.get(
            "https://api.ods.od.nih.gov/dsld/v9/search-filter",
            params={"q": query, "size": min(max(limit, 1), 15)},
            headers=_HEADERS,
            timeout=10.0,
        )
        if r.status_code != 200:
            return []
        hits = r.json().get("hits") or []
    except Exception:
        return []

    out: List[Dict[str, Any]] = []
    for h in hits:
        dsld_id = str(h.get("_id") or "").strip()
        src = h.get("_source") or {}
        name = str(src.get("fullName") or "").strip()
        if not dsld_id or not name:
            continue
        brand = str(src.get("brandName") or "").strip() or "Unknown Brand"
        upc = str(src.get("upcSku") or "").strip() or None
        servings = src.get("servingSizes") or []
        serving_size = None
        if isinstance(servings, list) and servings:
            s0 = servings[0]
            if isinstance(s0, dict):
                q_val = s0.get("minQuantity") or s0.get("maxQuantity") or ""
                u_val = s0.get("unit") or ""
                serving_size = f"{q_val} {u_val}".strip() or None

        item = {
            "id": f"dsld-{dsld_id}",
            "raw_id": dsld_id,
            "source": "NIH DSLD",
            "name": name,
            "brand": brand,
            "category": category,
            "serving_size": serving_size,
            "calories": None,
            "protein": None,
            "carbohydrates": None,
            "fat": None,
            "fiber": None,
            "ingredients": None,
            "barcode": upc,
            "price": None,
            # Per requirement 5: do not use nutrition-label images as front product images
            "image_url": None,
            "label_image_url": f"https://api.ods.od.nih.gov/dsld/s3/pdf/thumbnails/{dsld_id}.jpg",
            "is_front_packaging": False,
        }
        _DETAIL_CACHE[item["id"]] = item
        out.append(item)
    return out


def discover_supplements(
    *,
    category: str = "Whey Protein",
    q: Optional[str] = None,
    brand: Optional[str] = None,
    limit: int = 16,
) -> Dict[str, Any]:
    cat_meta = next(
        (c for c in DISCOVERY_CATEGORIES if c["id"].lower() == (category or "").strip().lower()),
        DISCOVERY_CATEGORIES[0],
    )
    search_query = q.strip() if q and q.strip() else cat_meta["query"]
    cache_key = f"{cat_meta['id'].lower()}::{search_query.lower()}"

    now = time.time()
    cached = _DISCOVERY_CACHE.get(cache_key)
    if cached and (now - cached[0]) < _CACHE_TTL_SEC:
        items = list(cached[1])
    else:
        off_items = _fetch_openfoodfacts(search_query, cat_meta["id"], limit=12)
        dsld_items = _fetch_nih_dsld(search_query, cat_meta["id"], limit=8)

        # Prioritize products with verified unique front packaging images, then others;
        # enforce zero duplicate image URLs across all cards.
        combined = off_items + dsld_items
        seen_ids: Set[str] = set()
        used_urls: Set[str] = set()
        deduped: List[Dict[str, Any]] = []

        for item in combined:
            if item["id"] in seen_ids:
                continue
            seen_ids.add(item["id"])
            img = item.get("image_url")
            if img:
                if img in used_urls:
                    item = {**item, "image_url": None, "is_front_packaging": False}
                else:
                    used_urls.add(img)
            deduped.append(item)

        # Sort so products with front-packaging photos appear first in the carousel
        deduped.sort(key=lambda x: (0 if x.get("image_url") else 1, x["name"].lower()))
        _DISCOVERY_CACHE[cache_key] = (now, deduped)
        items = deduped

    brands = sorted({it["brand"] for it in items if it.get("brand") and it["brand"] != "Unknown Brand"})
    if brand and brand.strip():
        b_low = brand.strip().lower()
        items = [it for it in items if (it.get("brand") or "").lower() == b_low]

    return {
        "category": cat_meta["id"],
        "categories": DISCOVERY_CATEGORIES,
        "brands": brands,
        "total": len(items),
        "items": items[:limit],
    }


def get_discovered_supplement_detail(item_id: str) -> Optional[Dict[str, Any]]:
    cached = _DETAIL_CACHE.get(item_id)
    if item_id.startswith("dsld-"):
        dsld_id = item_id.split("dsld-", 1)[1]
        try:
            r = httpx.get(
                f"https://api.ods.od.nih.gov/dsld/v9/label/{dsld_id}",
                headers=_HEADERS,
                timeout=10.0,
            )
            if r.status_code == 200:
                data = r.json()
                ing_rows = data.get("ingredientRows") or []
                ing_names = [
                    str(row.get("name") or "").strip()
                    for row in ing_rows
                    if isinstance(row, dict) and row.get("name")
                ]
                other_ing = str(data.get("otheringredients") or "").strip()
                ingredients_text = ", ".join(ing_names)
                if other_ing:
                    ingredients_text = (
                        f"{ingredients_text}. Other ingredients: {other_ing}"
                        if ingredients_text
                        else other_ing
                    )

                servings = data.get("servingSizes") or []
                serving_size = None
                if isinstance(servings, list) and servings and isinstance(servings[0], dict):
                    q_val = servings[0].get("minQuantity") or servings[0].get("maxQuantity") or ""
                    u_val = servings[0].get("unit") or ""
                    serving_size = f"{q_val} {u_val}".strip() or None

                # Extract Calories / Protein / Carbs / Fat from DSLD ingredientRows if present
                nutrients: Dict[str, Optional[float]] = {
                    "calories": None,
                    "protein": None,
                    "carbohydrates": None,
                    "fat": None,
                }
                for row in ing_rows:
                    if not isinstance(row, dict):
                        continue
                    r_name = str(row.get("name") or "").lower()
                    qty_list = row.get("quantity") or []
                    val = None
                    if isinstance(qty_list, list) and qty_list and isinstance(qty_list[0], dict):
                        val = _num_or_none(qty_list[0].get("quantity"))
                    if "calories" in r_name and nutrients["calories"] is None:
                        nutrients["calories"] = val
                    elif "protein" in r_name and nutrients["protein"] is None:
                        nutrients["protein"] = val
                    elif "carbohydrate" in r_name and nutrients["carbohydrates"] is None:
                        nutrients["carbohydrates"] = val
                    elif ("total fat" in r_name or r_name == "fat") and nutrients["fat"] is None:
                        nutrients["fat"] = val

                base = dict(cached or {})
                base.update(
                    {
                        "id": item_id,
                        "source": "NIH DSLD",
                        "name": data.get("fullName") or base.get("name") or f"DSLD #{dsld_id}",
                        "brand": data.get("brandName") or base.get("brand") or "Unknown Brand",
                        "category": base.get("category") or "Supplement",
                        "serving_size": serving_size or base.get("serving_size"),
                        "ingredients": ingredients_text or None,
                        "barcode": data.get("upcSku") or base.get("barcode"),
                        "calories": nutrients["calories"],
                        "protein": nutrients["protein"],
                        "carbohydrates": nutrients["carbohydrates"],
                        "fat": nutrients["fat"],
                        "label_image_url": f"https://api.ods.od.nih.gov/dsld/s3/pdf/thumbnails/{dsld_id}.jpg",
                    }
                )
                _DETAIL_CACHE[item_id] = base
                return base
        except Exception:
            pass

    return cached
