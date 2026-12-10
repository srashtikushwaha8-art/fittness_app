import asyncio
import datetime
import json
import os
import re
from typing import Any

import httpx
from sqlalchemy import asc, desc, func, or_, select
from sqlalchemy.orm import Session

from database.models.unified_food import (
    FoodCategory,
    FoodImage,
    FoodIngredient,
    FoodNutrient,
    FoodRecord,
    FoodServing,
    FoodSource,
)

SOURCES_SEED = [
    {
        "name": "USDA FoodData Central",
        "api_url": "https://api.nal.usda.gov/fdc/v1",
        "license_info": "USDA FoodData Central (CC0 1.0 Public Domain)",
    },
    {
        "name": "Open Food Facts",
        "api_url": "https://search.openfoodfacts.org/search",
        "license_info": "Open Food Facts (ODbL / CC BY-SA)",
    },
    {
        "name": "TheMealDB",
        "api_url": "https://www.themealdb.com/api/json/v1/1",
        "license_info": "TheMealDB Free V1 API",
    },
    {
        "name": "FoodieCrisp",
        "api_url": "https://foodiecrisp.com/api/v1",
        "license_info": "FoodieCrisp Public Nutrition JSON API",
    },
]

CATEGORIES_SEED = [
    {"slug": "fruits", "name": "Fruits", "icon": "🍎", "color_gradient": "from-rose-500 to-red-500"},
    {"slug": "vegetables", "name": "Vegetables", "icon": "🥦", "color_gradient": "from-emerald-500 to-green-600"},
    {"slug": "vegetarian-food", "name": "Vegetarian Food", "icon": "🥗", "color_gradient": "from-lime-500 to-emerald-600"},
    {"slug": "non-vegetarian-food", "name": "Non-Vegetarian Food", "icon": "🍖", "color_gradient": "from-orange-500 to-red-600"},
    {"slug": "chicken", "name": "Chicken", "icon": "🍗", "color_gradient": "from-amber-500 to-orange-600"},
    {"slug": "fish-and-seafood", "name": "Fish and Seafood", "icon": "🐟", "color_gradient": "from-sky-500 to-blue-600"},
    {"slug": "eggs", "name": "Eggs", "icon": "🥚", "color_gradient": "from-yellow-400 to-amber-500"},
    {"slug": "dairy-products", "name": "Dairy Products", "icon": "🥛", "color_gradient": "from-blue-400 to-indigo-500"},
    {"slug": "grains-and-cereals", "name": "Grains and Cereals", "icon": "🌾", "color_gradient": "from-amber-400 to-yellow-600"},
    {"slug": "pulses-and-legumes", "name": "Pulses and Legumes", "icon": "🫘", "color_gradient": "from-orange-400 to-amber-600"},
    {"slug": "nuts-and-dry-fruits", "name": "Nuts and Dry Fruits", "icon": "🥜", "color_gradient": "from-yellow-600 to-amber-700"},
    {"slug": "beverages-and-drinks", "name": "Beverages and Drinks", "icon": "🥤", "color_gradient": "from-cyan-500 to-teal-600"},
    {"slug": "packaged-foods", "name": "Packaged Foods", "icon": "📦", "color_gradient": "from-violet-500 to-purple-600"},
    {"slug": "indian-dishes", "name": "Indian Dishes", "icon": "🍛", "color_gradient": "from-orange-500 to-rose-600"},
    {"slug": "international-dishes", "name": "International Dishes", "icon": "🍝", "color_gradient": "from-indigo-500 to-blue-600"},
    {"slug": "snacks-and-desserts", "name": "Snacks and Desserts", "icon": "🍪", "color_gradient": "from-pink-500 to-rose-500"},
]

CATEGORY_FETCH_PLAN: dict[str, dict[str, Any]] = {
    "Fruits": {"foodiecrisp": "fruits", "usda": ["apple raw", "banana raw", "mango raw", "orange raw", "strawberry raw", "watermelon raw"]},
    "Vegetables": {"foodiecrisp": "vegetables", "usda": ["broccoli raw", "spinach raw", "carrot raw", "tomato raw", "cucumber raw"]},
    "Vegetarian Food": {"themealdb_cat": "Vegetarian", "usda": ["tofu firm", "paneer", "chickpeas cooked"]},
    "Non-Vegetarian Food": {"themealdb_cat": "Beef", "usda": ["lamb cooked", "turkey breast"]},
    "Chicken": {"themealdb_cat": "Chicken", "usda": ["chicken breast roasted", "chicken thigh"]},
    "Fish and Seafood": {"themealdb_cat": "Seafood", "foodiecrisp": "seafood", "usda": ["salmon atlantic", "tuna light"]},
    "Eggs": {"usda": ["egg whole raw", "egg whole boiled", "egg white raw", "omelet"]},
    "Dairy Products": {"foodiecrisp": "dairy", "usda": ["milk whole", "greek yogurt", "cheddar cheese", "butter"], "off": ["greek yogurt", "cheese"]},
    "Grains and Cereals": {"foodiecrisp": "grains", "usda": ["oats", "brown rice cooked", "quinoa cooked", "whole wheat bread"]},
    "Pulses and Legumes": {"foodiecrisp": "legumes", "usda": ["lentils cooked", "black beans cooked", "kidney beans", "mung beans"]},
    "Nuts and Dry Fruits": {"foodiecrisp": "nuts", "usda": ["almonds", "walnuts", "peanuts", "cashews", "raisins"]},
    "Beverages and Drinks": {"foodiecrisp": "beverages", "off": ["orange juice", "coconut water", "green tea", "protein shake"]},
    "Packaged Foods": {"off": ["oatmeal", "protein bar", "peanut butter", "granola", "dark chocolate"]},
    "Indian Dishes": {"themealdb_area": "Indian", "usda": ["dal", "basmati rice", "naan"]},
    "International Dishes": {"themealdb_area": "Italian", "themealdb_cat": "Pasta"},
    "Snacks and Desserts": {"foodiecrisp": "sweets", "off": ["biscuits", "almonds snack", "dark chocolate"], "themealdb_cat": "Dessert"},
}

HTTP_HEADERS = {"User-Agent": "DOJO-Fitness-App/1.0 (https://github.com/fitness-app; contact@dojo.local)"}

_FOODIECRISP_CACHE: dict[str, list[dict[str, Any]]] = {}


def _round_opt(val: Any) -> float | None:
    if val is None or val == "":
        return None
    try:
        num = float(val)
        return round(num, 2)
    except (TypeError, ValueError):
        return None


def _classify_dietary(name: str, category: str, ingredients: str | None = None) -> str:
    text = f"{name} {category} {ingredients or ''}".lower()
    if any(w in text for w in ("chicken", "beef", "pork", "lamb", "mutton", "fish", "salmon", "tuna", "shrimp", "prawn", "meat", "turkey", "bacon", "sardine", "crab")):
        return "Non-Vegetarian"
    if any(w in text for w in ("egg", "omelet", "omelette", "frittata")):
        return "Non-Vegetarian"
    if any(w in text for w in ("milk", "cheese", "paneer", "yogurt", "curd", "butter", "ghee", "whey", "cream", "dairy", "honey")):
        return "Vegetarian"
    if category in ("Fruits", "Vegetables", "Pulses and Legumes", "Grains and Cereals", "Nuts and Dry Fruits"):
        return "Vegan"
    if category in ("Chicken", "Fish and Seafood", "Non-Vegetarian Food", "Eggs"):
        return "Non-Vegetarian"
    if category == "Dairy Products":
        return "Vegetarian"
    return "Vegetarian"


def ensure_unified_seed_data(db: Session) -> dict[str, FoodCategory]:
    bind = db.get_bind()
    for tbl in (
        FoodSource.__table__,
        FoodCategory.__table__,
        FoodRecord.__table__,
        FoodNutrient.__table__,
        FoodImage.__table__,
        FoodIngredient.__table__,
        FoodServing.__table__,
    ):
        tbl.create(bind=bind, checkfirst=True)

    existing_sources = {s.name: s for s in db.scalars(select(FoodSource)).all()}
    for src in SOURCES_SEED:
        if src["name"] not in existing_sources:
            db.add(FoodSource(**src))

    existing_cats = {c.name: c for c in db.scalars(select(FoodCategory)).all()}
    for cat in CATEGORIES_SEED:
        if cat["name"] not in existing_cats:
            obj = FoodCategory(**cat)
            db.add(obj)
            existing_cats[cat["name"]] = obj
    db.flush()
    return existing_cats


def _get_used_image_urls(db: Session) -> set[str]:
    rows = db.scalars(select(FoodImage.image_url).where(FoodImage.image_url.is_not(None))).all()
    return {r for r in rows if r}


async def _fetch_wikimedia_image(client: httpx.AsyncClient, food_name: str, used_urls: set[str]) -> tuple[str | None, str | None]:
    clean_query = re.sub(r",.*$", "", food_name).strip()
    clean_query = re.sub(r"\b(raw|cooked|boiled|roasted|canned|dried|fresh)\b", "", clean_query, flags=re.IGNORECASE).strip()
    if not clean_query:
        return None, None
    try:
        resp = await client.get(
            "https://en.wikipedia.org/w/api.php",
            params={
                "action": "query",
                "generator": "search",
                "gsrsearch": clean_query,
                "gsrlimit": 3,
                "prop": "pageimages",
                "pithumbsize": 500,
                "format": "json",
            },
            headers=HTTP_HEADERS,
            timeout=6.0,
        )
        if resp.status_code == 200:
            pages = (resp.json().get("query") or {}).get("pages") or {}
            for page in pages.values():
                thumb = (page.get("thumbnail") or {}).get("source")
                if thumb and not thumb.lower().endswith(".svg") and thumb not in used_urls:
                    used_urls.add(thumb)
                    return thumb, "Wikimedia Commons / Wikipedia"
    except Exception:
        pass
    return None, None


def _upsert_food_bundle(
    db: Session,
    categories_map: dict[str, FoodCategory],
    payload: dict[str, Any],
) -> FoodRecord | None:
    food_id = payload["id"]
    existing = db.get(FoodRecord, food_id)
    if existing:
        return existing

    cat_name = payload["category_name"]
    cat_obj = categories_map.get(cat_name) or categories_map.get("Packaged Foods")
    if not cat_obj:
        return None

    record = FoodRecord(
        id=food_id,
        source_id=str(payload["source_id"]),
        source_name=payload["source_name"],
        name=payload["name"][:250],
        category_id=cat_obj.id,
        category_name=cat_obj.name,
        dietary_classification=payload.get("dietary_classification") or "Vegetarian",
        barcode=payload.get("barcode"),
        allergens=payload.get("allergens"),
        instructions=payload.get("instructions"),
        source_url=payload.get("source_url"),
    )
    db.add(record)

    nutr = FoodNutrient(
        food_id=food_id,
        calories_100g=_round_opt(payload.get("calories_100g")),
        protein_100g=_round_opt(payload.get("protein_100g")),
        carbohydrates_100g=_round_opt(payload.get("carbohydrates_100g")),
        fat_100g=_round_opt(payload.get("fat_100g")),
        fiber_100g=_round_opt(payload.get("fiber_100g")),
        sugar_100g=_round_opt(payload.get("sugar_100g")),
        vitamins_json=json.dumps(payload.get("vitamins")) if payload.get("vitamins") else None,
        minerals_json=json.dumps(payload.get("minerals")) if payload.get("minerals") else None,
    )
    db.add(nutr)

    img = FoodImage(
        food_id=food_id,
        image_url=payload.get("image_url"),
        source=payload.get("image_source"),
        attribution=payload.get("image_attribution"),
    )
    db.add(img)

    ing = FoodIngredient(
        food_id=food_id,
        ingredients_text=payload.get("ingredients_text"),
        measurements_json=json.dumps(payload.get("measurements")) if payload.get("measurements") else None,
    )
    db.add(ing)

    servings = payload.get("servings") or []
    for srv in servings:
        label = str(srv.get("label") or "").strip()
        if label:
            db.add(
                FoodServing(
                    food_id=food_id,
                    serving_label=label[:120],
                    grams=_round_opt(srv.get("grams")),
                )
            )
    return record


async def fetch_usda_foods(
    client: httpx.AsyncClient,
    query: str,
    category_name: str,
    used_urls: set[str],
    page_size: int = 6,
) -> list[dict[str, Any]]:
    api_key = os.getenv("USDA_API_KEY", "").strip() or "DEMO_KEY"
    try:
        resp = await client.get(
            "https://api.nal.usda.gov/fdc/v1/foods/search",
            params={"api_key": api_key, "query": query, "pageSize": page_size},
            timeout=10.0,
        )
        if resp.status_code != 200:
            return []
        foods = resp.json().get("foods") or []
    except Exception:
        return []

    results: list[dict[str, Any]] = []
    for item in foods:
        fdc_id = item.get("fdcId")
        name = (item.get("description") or "").strip()
        if not fdc_id or not name:
            continue

        cal = prot = carb = fat = fiber = sugar = None
        vitamins: dict[str, str] = {}
        minerals: dict[str, str] = {}
        for fn in item.get("foodNutrients") or []:
            num = str(fn.get("nutrientNumber") or "")
            nname = (fn.get("nutrientName") or "").lower()
            val = fn.get("value")
            unit = fn.get("unitName") or ""
            if val is None:
                continue
            if num == "208" or (nname == "energy" and unit.lower() == "kcal"):
                cal = val
            elif num == "203" or "protein" in nname:
                prot = val
            elif num == "205" or "carbohydrate" in nname:
                carb = val
            elif num == "204" or "total lipid" in nname:
                fat = val
            elif num == "291" or "fiber, total dietary" in nname:
                fiber = val
            elif num == "269" or "sugars, total" in nname:
                sugar = val
            elif "vitamin" in nname or "folate" in nname or "niacin" in nname or "riboflavin" in nname or "thiamin" in nname:
                vitamins[fn.get("nutrientName")] = f"{round(float(val), 2)} {unit}".strip()
            elif any(m in nname for m in ("calcium", "iron", "magnesium", "phosphorus", "potassium", "sodium", "zinc")):
                minerals[fn.get("nutrientName")] = f"{round(float(val), 2)} {unit}".strip()

        img_url, img_attr = await _fetch_wikimedia_image(client, name, used_urls)
        servings = [{"label": "100 g", "grams": 100.0}]
        if item.get("servingSize") and item.get("servingSizeUnit"):
            servings.append({"label": f"1 serving ({item['servingSize']} {item['servingSizeUnit']})", "grams": item["servingSize"]})

        results.append(
            {
                "id": f"usda:{fdc_id}",
                "source_id": str(fdc_id),
                "source_name": "USDA FoodData Central",
                "name": name.title() if name.isupper() else name,
                "category_name": category_name,
                "dietary_classification": _classify_dietary(name, category_name, item.get("ingredients")),
                "calories_100g": cal,
                "protein_100g": prot,
                "carbohydrates_100g": carb,
                "fat_100g": fat,
                "fiber_100g": fiber,
                "sugar_100g": sugar,
                "vitamins": vitamins or None,
                "minerals": minerals or None,
                "servings": servings,
                "ingredients_text": item.get("ingredients"),
                "image_url": img_url,
                "image_source": "Wikimedia Commons" if img_url else None,
                "image_attribution": img_attr,
                "source_url": f"https://fdc.nal.usda.gov/fdc-app.html#/food-details/{fdc_id}/nutrients",
            }
        )
    return results


async def fetch_openfoodfacts_foods(
    client: httpx.AsyncClient,
    query: str,
    category_name: str,
    used_urls: set[str],
    page_size: int = 8,
) -> list[dict[str, Any]]:
    try:
        resp = await client.get(
            "https://search.openfoodfacts.org/search",
            params={
                "q": query,
                "page_size": page_size,
                "fields": "code,product_name,brands,nutriments,ingredients_text,image_front_url,selected_images,allergens_tags,serving_size",
            },
            headers=HTTP_HEADERS,
            timeout=10.0,
        )
        if resp.status_code != 200:
            return []
        hits = resp.json().get("hits") or []
    except Exception:
        return []

    results: list[dict[str, Any]] = []
    for hit in hits:
        code = str(hit.get("code") or "").strip()
        name = (hit.get("product_name") or "").strip()
        if not code or not name:
            continue

        img_url = hit.get("image_front_url")
        if not img_url:
            sel = hit.get("selected_images")
            if isinstance(sel, dict):
                front = sel.get("front")
                if isinstance(front, dict):
                    display = front.get("display")
                    if isinstance(display, dict):
                        img_url = display.get("en") or next(iter(display.values()), None)
        if not img_url or img_url in used_urls:
            continue
        used_urls.add(img_url)

        nutr = hit.get("nutriments") if isinstance(hit.get("nutriments"), dict) else {}
        cal = nutr.get("energy-kcal_100g")
        prot = nutr.get("proteins_100g")
        carb = nutr.get("carbohydrates_100g")
        fat = nutr.get("fat_100g")
        if cal is None and prot is None and carb is None and fat is None:
            continue

        minerals: dict[str, str] = {}
        if nutr.get("sodium_100g") is not None:
            minerals["Sodium"] = f"{round(float(nutr['sodium_100g']) * 1000, 1)} mg"

        brands_raw = hit.get("brands")
        brands = ", ".join(str(b) for b in brands_raw if b) if isinstance(brands_raw, list) else (str(brands_raw) if brands_raw else "")
        display_name = f"{name} ({brands})" if brands and brands.lower() not in name.lower() else name
        allergens_list = [a.replace("en:", "").replace("-", " ").title() for a in (hit.get("allergens_tags") or [])]

        servings = [{"label": "100 g", "grams": 100.0}]
        if hit.get("serving_size"):
            servings.append({"label": str(hit["serving_size"]), "grams": None})

        results.append(
            {
                "id": f"off:{code}",
                "source_id": code,
                "source_name": "Open Food Facts",
                "name": display_name,
                "category_name": category_name,
                "dietary_classification": _classify_dietary(display_name, category_name, hit.get("ingredients_text")),
                "barcode": code,
                "allergens": ", ".join(allergens_list) if allergens_list else None,
                "calories_100g": cal,
                "protein_100g": prot,
                "carbohydrates_100g": carb,
                "fat_100g": fat,
                "fiber_100g": nutr.get("fiber_100g"),
                "sugar_100g": nutr.get("sugars_100g"),
                "minerals": minerals or None,
                "servings": servings,
                "ingredients_text": hit.get("ingredients_text"),
                "image_url": img_url,
                "image_source": "Open Food Facts",
                "image_attribution": "Open Food Facts contributors (ODbL)",
                "source_url": f"https://world.openfoodfacts.org/product/{code}",
            }
        )
    return results


async def fetch_themealdb_foods(
    client: httpx.AsyncClient,
    category_name: str,
    used_urls: set[str],
    search_query: str | None = None,
    meal_category: str | None = None,
    meal_area: str | None = None,
    limit: int = 8,
) -> list[dict[str, Any]]:
    meals_raw: list[dict[str, Any]] = []
    try:
        if search_query:
            r = await client.get(f"https://www.themealdb.com/api/json/v1/1/search.php", params={"s": search_query}, timeout=10.0)
            if r.status_code == 200:
                meals_raw = (r.json().get("meals") or [])[:limit]
        else:
            params = {"c": meal_category} if meal_category else {"a": meal_area or "Indian"}
            r = await client.get("https://www.themealdb.com/api/json/v1/1/filter.php", params=params, timeout=10.0)
            if r.status_code == 200:
                stubs = (r.json().get("meals") or [])[:limit]
                detail_tasks = [
                    client.get("https://www.themealdb.com/api/json/v1/1/lookup.php", params={"i": s["idMeal"]}, timeout=8.0)
                    for s in stubs
                    if s.get("idMeal")
                ]
                detail_resps = await asyncio.gather(*detail_tasks, return_exceptions=True)
                for dr in detail_resps:
                    if isinstance(dr, httpx.Response) and dr.status_code == 200:
                        m = (dr.json().get("meals") or [None])[0]
                        if m:
                            meals_raw.append(m)
    except Exception:
        return []

    results: list[dict[str, Any]] = []
    for m in meals_raw:
        meal_id = str(m.get("idMeal") or "").strip()
        name = (m.get("strMeal") or "").strip()
        thumb = (m.get("strMealThumb") or "").strip()
        if not meal_id or not name:
            continue
        if thumb and thumb in used_urls:
            thumb = ""
        if thumb:
            used_urls.add(thumb)

        measurements: list[dict[str, str]] = []
        ing_parts: list[str] = []
        for idx in range(1, 21):
            ing = (m.get(f"strIngredient{idx}") or "").strip()
            meas = (m.get(f"strMeasure{idx}") or "").strip()
            if ing:
                ing_parts.append(f"{ing} ({meas})" if meas else ing)
                measurements.append({"ingredient": ing, "measure": meas})

        results.append(
            {
                "id": f"mealdb:{meal_id}",
                "source_id": meal_id,
                "source_name": "TheMealDB",
                "name": name,
                "category_name": category_name,
                "dietary_classification": _classify_dietary(name, category_name, ", ".join(ing_parts)),
                "instructions": m.get("strInstructions"),
                "source_url": m.get("strSource") or f"https://www.themealdb.com/meal/{meal_id}",
                "ingredients_text": ", ".join(ing_parts) if ing_parts else None,
                "measurements": measurements or None,
                "servings": [{"label": "1 dish serving", "grams": None}],
                "image_url": thumb or None,
                "image_source": "TheMealDB" if thumb else None,
                "image_attribution": "TheMealDB Recipe Photo" if thumb else None,
            }
        )
    return results


async def fetch_foodiecrisp_foods(
    client: httpx.AsyncClient,
    category_slug: str,
    category_name: str,
    used_urls: set[str],
    query: str | None = None,
    limit: int = 8,
) -> list[dict[str, Any]]:
    items = _FOODIECRISP_CACHE.get(category_slug)
    if items is None:
        try:
            url = f"https://foodiecrisp.com/api/v1/foods/{category_slug}.json" if category_slug else "https://foodiecrisp.com/api/v1/foods.json"
            r = await client.get(url, headers=HTTP_HEADERS, timeout=15.0)
            if r.status_code == 200:
                data = r.json()
                items = data if isinstance(data, list) else data.get("foods") or []
                _FOODIECRISP_CACHE[category_slug or "all"] = items
            else:
                items = []
        except Exception:
            items = []

    filtered = items
    if query:
        ql = query.lower()
        filtered = [i for i in items if ql in (i.get("name") or "").lower()]

    results: list[dict[str, Any]] = []
    for item in filtered[:limit]:
        slug = str(item.get("slug") or "").strip()
        name = (item.get("name") or "").strip()
        if not slug or not name:
            continue
        p100 = item.get("per100g") or {}
        vitamins = {}
        minerals = {}
        for vk, vlabel in (("vitA", "Vitamin A"), ("vitC", "Vitamin C")):
            if p100.get(vk) is not None:
                vitamins[vlabel] = str(p100[vk])
        for mk, mlabel in (("calcium", "Calcium"), ("iron", "Iron"), ("magnesium", "Magnesium"), ("potassium", "Potassium"), ("sodium", "Sodium"), ("zinc", "Zinc")):
            if p100.get(mk) is not None:
                minerals[mlabel] = f"{p100[mk]} mg"

        img_url, img_attr = await _fetch_wikimedia_image(client, name, used_urls)
        results.append(
            {
                "id": f"foodiecrisp:{slug}",
                "source_id": slug,
                "source_name": "FoodieCrisp",
                "name": name,
                "category_name": category_name,
                "dietary_classification": _classify_dietary(name, category_name),
                "calories_100g": p100.get("energy"),
                "protein_100g": p100.get("protein"),
                "carbohydrates_100g": p100.get("carbs"),
                "fat_100g": p100.get("fat"),
                "fiber_100g": p100.get("fiber"),
                "sugar_100g": p100.get("sugars"),
                "vitamins": vitamins or None,
                "minerals": minerals or None,
                "servings": item.get("servings") or [{"label": "100 g", "grams": 100.0}],
                "image_url": img_url,
                "image_source": "Wikimedia Commons" if img_url else None,
                "image_attribution": img_attr,
                "source_url": f"https://foodiecrisp.com/foods/{slug}",
            }
        )
    return results


async def hydrate_category_if_needed(db: Session, category_name: str, force: bool = False) -> None:
    categories_map = ensure_unified_seed_data(db)
    count = db.scalar(select(func.count(FoodRecord.id)).where(FoodRecord.category_name == category_name)) or 0
    if count >= 6 and not force:
        return

    plan = CATEGORY_FETCH_PLAN.get(category_name)
    if not plan:
        return

    used_urls = _get_used_image_urls(db)
    batches: list[dict[str, Any]] = []
    async with httpx.AsyncClient() as client:
        tasks = []
        if plan.get("foodiecrisp"):
            tasks.append(fetch_foodiecrisp_foods(client, plan["foodiecrisp"], category_name, used_urls, limit=6))
        for q in (plan.get("usda") or [])[:3]:
            tasks.append(fetch_usda_foods(client, q, category_name, used_urls, page_size=3))
        for q in (plan.get("off") or [])[:2]:
            tasks.append(fetch_openfoodfacts_foods(client, q, category_name, used_urls, page_size=4))
        if plan.get("themealdb_cat"):
            tasks.append(fetch_themealdb_foods(client, category_name, used_urls, meal_category=plan["themealdb_cat"], limit=6))
        if plan.get("themealdb_area"):
            tasks.append(fetch_themealdb_foods(client, category_name, used_urls, meal_area=plan["themealdb_area"], limit=6))

        responses = await asyncio.gather(*tasks, return_exceptions=True)
        for r in responses:
            if isinstance(r, list):
                batches.extend(r)

    for item in batches:
        _upsert_food_bundle(db, categories_map, item)
    db.commit()


async def hydrate_search_if_needed(db: Session, query: str, category_name: str | None = None) -> None:
    q_clean = query.strip()
    if len(q_clean) < 2:
        return
    categories_map = ensure_unified_seed_data(db)
    stmt = select(func.count(FoodRecord.id)).where(FoodRecord.name.ilike(f"%{q_clean}%"))
    if category_name:
        stmt = stmt.where(FoodRecord.category_name == category_name)
    existing_count = db.scalar(stmt) or 0
    if existing_count >= 5:
        return

    target_cat = category_name or "International Dishes"
    used_urls = _get_used_image_urls(db)
    async with httpx.AsyncClient() as client:
        tasks = [
            fetch_usda_foods(client, q_clean, category_name or "Grains and Cereals", used_urls, page_size=4),
            fetch_openfoodfacts_foods(client, q_clean, category_name or "Packaged Foods", used_urls, page_size=4),
            fetch_themealdb_foods(client, target_cat, used_urls, search_query=q_clean, limit=4),
        ]
        responses = await asyncio.gather(*tasks, return_exceptions=True)

    for r in responses:
        if isinstance(r, list):
            for item in r:
                _upsert_food_bundle(db, categories_map, item)
    db.commit()


def list_unified_categories(db: Session) -> list[dict[str, Any]]:
    ensure_unified_seed_data(db)
    db.commit()
    cats = db.scalars(select(FoodCategory).order_by(FoodCategory.id)).all()
    counts = dict(db.execute(select(FoodRecord.category_name, func.count(FoodRecord.id)).group_by(FoodRecord.category_name)).all())
    out = []
    for c in cats:
        out.append(
            {
                "id": c.id,
                "slug": c.slug,
                "name": c.name,
                "icon": c.icon,
                "color_gradient": c.color_gradient,
                "count": counts.get(c.name, 0),
            }
        )
    return out


def query_unified_foods(
    db: Session,
    q: str = "",
    category: str | None = None,
    dietary: str | None = None,
    max_calories: float | None = None,
    min_protein: float | None = None,
    max_carbs: float | None = None,
    max_fat: float | None = None,
    sort_by: str = "relevance",
    page: int = 1,
    page_size: int = 24,
) -> dict[str, Any]:
    ensure_unified_seed_data(db)
    stmt = (
        select(FoodRecord, FoodNutrient, FoodImage)
        .join(FoodNutrient, FoodRecord.id == FoodNutrient.food_id, isouter=True)
        .join(FoodImage, FoodRecord.id == FoodImage.food_id, isouter=True)
    )

    if q.strip():
        like = f"%{q.strip()}%"
        stmt = stmt.where(or_(FoodRecord.name.ilike(like), FoodRecord.category_name.ilike(like)))
    if category and category != "All":
        stmt = stmt.where(FoodRecord.category_name == category)
    if dietary and dietary != "All":
        if dietary == "Vegetarian":
            stmt = stmt.where(FoodRecord.dietary_classification.in_(["Vegetarian", "Vegan"]))
        else:
            stmt = stmt.where(FoodRecord.dietary_classification == dietary)
    if max_calories is not None:
        stmt = stmt.where(FoodNutrient.calories_100g <= max_calories)
    if min_protein is not None:
        stmt = stmt.where(FoodNutrient.protein_100g >= min_protein)
    if max_carbs is not None:
        stmt = stmt.where(FoodNutrient.carbohydrates_100g <= max_carbs)
    if max_fat is not None:
        stmt = stmt.where(FoodNutrient.fat_100g <= max_fat)

    if sort_by == "calories_asc":
        stmt = stmt.order_by(asc(func.coalesce(FoodNutrient.calories_100g, 99999)))
    elif sort_by == "calories_desc":
        stmt = stmt.order_by(desc(func.coalesce(FoodNutrient.calories_100g, -1)))
    elif sort_by == "protein_desc":
        stmt = stmt.order_by(desc(func.coalesce(FoodNutrient.protein_100g, -1)))
    else:
        stmt = stmt.order_by(desc(FoodImage.image_url.is_not(None)), asc(FoodRecord.name))

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.execute(stmt.offset((page - 1) * page_size).limit(page_size)).all()

    items = []
    for rec, nutr, img in rows:
        items.append(
            {
                "id": rec.id,
                "source_id": rec.source_id,
                "source_name": rec.source_name,
                "name": rec.name,
                "category": rec.category_name,
                "dietary_classification": rec.dietary_classification,
                "image_url": img.image_url if img else None,
                "image_source": img.source if img else None,
                "calories_100g": nutr.calories_100g if nutr else None,
                "protein_100g": nutr.protein_100g if nutr else None,
                "carbohydrates_100g": nutr.carbohydrates_100g if nutr else None,
                "fat_100g": nutr.fat_100g if nutr else None,
                "fiber_100g": nutr.fiber_100g if nutr else None,
                "sugar_100g": nutr.sugar_100g if nutr else None,
                "barcode": rec.barcode,
            }
        )

    return {
        "items": items,
        "total": total,
        "page": page,
        "page_size": page_size,
        "has_more": (page * page_size) < total,
    }


def get_unified_food_detail(db: Session, food_id: str) -> dict[str, Any] | None:
    rec = db.get(FoodRecord, food_id)
    if not rec:
        return None
    nutr = db.get(FoodNutrient, food_id)
    img = db.get(FoodImage, food_id)
    ing = db.get(FoodIngredient, food_id)
    servings = db.scalars(select(FoodServing).where(FoodServing.food_id == food_id)).all()

    return {
        "id": rec.id,
        "source_id": rec.source_id,
        "source_name": rec.source_name,
        "source_url": rec.source_url,
        "name": rec.name,
        "category": rec.category_name,
        "dietary_classification": rec.dietary_classification,
        "barcode": rec.barcode,
        "allergens": rec.allergens,
        "instructions": rec.instructions,
        "image_url": img.image_url if img else None,
        "image_source": img.source if img else None,
        "image_attribution": img.attribution if img else None,
        "calories_100g": nutr.calories_100g if nutr else None,
        "protein_100g": nutr.protein_100g if nutr else None,
        "carbohydrates_100g": nutr.carbohydrates_100g if nutr else None,
        "fat_100g": nutr.fat_100g if nutr else None,
        "fiber_100g": nutr.fiber_100g if nutr else None,
        "sugar_100g": nutr.sugar_100g if nutr else None,
        "vitamins": json.loads(nutr.vitamins_json) if nutr and nutr.vitamins_json else None,
        "minerals": json.loads(nutr.minerals_json) if nutr and nutr.minerals_json else None,
        "ingredients_text": ing.ingredients_text if ing else None,
        "measurements": json.loads(ing.measurements_json) if ing and ing.measurements_json else None,
        "servings": [{"label": s.serving_label, "grams": s.grams} for s in servings],
    }
