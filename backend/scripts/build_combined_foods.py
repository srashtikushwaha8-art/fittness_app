"""
Standardize and combine the Indian and International food nutrition datasets
into backend/datasets/combined_foods.csv without fabricating missing values.
"""
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
INDIAN_CSV = ROOT / "datasets" / "indian-nutrition-data-main" / "indian-foods.csv"
INTL_CSV = ROOT / "datasets" / "FOOD-NUTRITION-DATASET--main" / "food_nutrition_dataset" / "data" / "foods.csv"
OUT_CSV = ROOT / "datasets" / "combined_foods.csv"

NON_VEG_CATS = {
    "animal meat", "poultry", "marine fish", "fresh water fish",
    "shellfish & mollusks", "poultry products", "beef products",
    "pork products", "lamb, veal, and game products",
    "finfish and shellfish products", "sausages and luncheon meats",
}
EGG_CATS = {"egg and egg products", "dairy and egg products"}
PLANT_CATS = {
    "cereals and millets", "grain legumes", "green leafy vegetables",
    "other vegetables", "fruits", "roots and tubers", "nuts and oil seeds",
    "mushrooms", "condiments and spices", "edible oils and fats", "sugars",
    "fruits and fruit juices", "vegetables and vegetable products",
    "legumes and legume products", "nut and seed products", "cereal grains and pasta",
}
ANIMAL_WORDS = (
    "chicken", "beef", "pork", "lamb", "mutton", "fish", "salmon", "tuna",
    "shrimp", "prawn", "crab", "turkey", "duck", "bacon", "ham", "sausage",
    "meat", "veal", "anchovy", "sardine", "mackerel", "tilapia", "cod",
)
DAIRY_WORDS = ("milk", "cheese", "paneer", "curd", "yogurt", "butter", "ghee", "cream", "whey")


def infer_preparation_type(name: str) -> str:
    n = name.lower()
    if any(w in n for w in ("raw", "fresh", "uncooked")):
        return "raw"
    if any(w in n for w in ("boiled", "steamed", "roasted", "grilled", "baked", "fried", "cooked", "braised", "sauteed", "poached")):
        return "cooked"
    if any(w in n for w in ("canned", "frozen", "dried", "powder", "flour", "bread", "biscuit", "cereal", "snack", "sauce")):
        return "prepared"
    return "unknown"


def infer_dietary_tag(name: str, category: str) -> str:
    n = name.lower()
    c = category.lower().strip()
    if c in NON_VEG_CATS or any(w in n for w in ANIMAL_WORDS):
        return "non_vegetarian"
    if "egg" in n or c == "egg and egg products":
        return "eggetarian"
    if c == "milk and milk products" or any(w in n for w in DAIRY_WORDS):
        return "vegetarian"
    if c in PLANT_CATS:
        return "vegan"
    return "unknown"


def build_combined() -> pd.DataFrame:
    # 1. Indian dataset (per 100g, CC0-1.0)
    ind_raw = pd.read_csv(INDIAN_CSV)
    ind = pd.DataFrame({
        "food_id": "ind:" + ind_raw["id"].astype(str).str.strip(),
        "food_name": ind_raw["name"].astype(str).str.strip(),
        "food_category": ind_raw["category"].fillna("Uncategorized").astype(str).str.strip(),
        "food_region": "Indian",
        "calories": pd.to_numeric(ind_raw["energy_kcal"], errors="coerce"),
        "protein": pd.to_numeric(ind_raw["protein_g"], errors="coerce"),
        "carbohydrates": pd.to_numeric(ind_raw["carbs_g"], errors="coerce"),
        "fat": pd.to_numeric(ind_raw["fat_g"], errors="coerce"),
        "fiber": pd.to_numeric(ind_raw["fiber_g"], errors="coerce"),
        "sugar": float("nan"),  # Not present in indian-foods.csv
        "calcium": pd.to_numeric(ind_raw["calcium_mg"], errors="coerce"),
        "iron": pd.to_numeric(ind_raw["iron_mg"], errors="coerce"),
        "serving_size": "100g",
        "food_source": "Indian Nutrition Data / IFCT (CC0-1.0)",
    })

    # 2. International dataset (per 100g, USDA FoodData Central)
    intl_raw = pd.read_csv(INTL_CSV, low_memory=False)
    intl = pd.DataFrame({
        "food_id": intl_raw["food_id"].astype(str).str.strip(),
        "food_name": intl_raw["name"].astype(str).str.strip(),
        "food_category": intl_raw["category"].fillna("Uncategorized").astype(str).str.strip(),
        "food_region": "International",
        "calories": pd.to_numeric(intl_raw["energy_kcal_100g"], errors="coerce"),
        "protein": pd.to_numeric(intl_raw["protein_g_100g"], errors="coerce"),
        "carbohydrates": pd.to_numeric(intl_raw["carbohydrate_g_100g"], errors="coerce"),
        "fat": pd.to_numeric(intl_raw["fat_g_100g"], errors="coerce"),
        "fiber": pd.to_numeric(intl_raw["fiber_g_100g"], errors="coerce"),
        "sugar": pd.to_numeric(intl_raw["sugars_g_100g"], errors="coerce"),
        "calcium": pd.to_numeric(intl_raw["calcium_mg_100g"], errors="coerce"),
        "iron": pd.to_numeric(intl_raw["iron_mg_100g"], errors="coerce"),
        "serving_size": "100g",
        "food_source": "USDA FoodData Central (" + intl_raw["source_type"].fillna("USDA").astype(str) + ")",
    })

    combined = pd.concat([ind, intl], ignore_index=True)

    # Drop rows without valid food_name or calories
    combined = combined[combined["food_name"].str.len() > 0]
    combined = combined.dropna(subset=["calories"])

    # Deduplicate by normalized food_name + food_region
    combined["_dedup_key"] = (
        combined["food_name"].str.lower().str.replace(r"\s+", " ", regex=True).str.strip()
        + "|"
        + combined["food_region"]
    )
    combined = combined.drop_duplicates(subset=["_dedup_key"], keep="first").drop(columns=["_dedup_key"])

    combined["preparation_type"] = combined["food_name"].apply(infer_preparation_type)
    combined["dietary_tag"] = [
        infer_dietary_tag(n, c) for n, c in zip(combined["food_name"], combined["food_category"])
    ]

    # Round numeric columns cleanly while preserving NaNs
    for col in ("calories", "protein", "carbohydrates", "fat", "fiber", "sugar", "calcium", "iron"):
        combined[col] = pd.to_numeric(combined[col], errors="coerce").round(2)

    combined.to_csv(OUT_CSV, index=False, encoding="utf-8")
    print(f"SAVED {OUT_CSV} | Total rows: {len(combined)}")
    print("By region:", combined["food_region"].value_counts().to_dict())
    print("By dietary_tag:", combined["dietary_tag"].value_counts().to_dict())
    print("By preparation_type:", combined["preparation_type"].value_counts().to_dict())
    return combined


if __name__ == "__main__":
    build_combined()
