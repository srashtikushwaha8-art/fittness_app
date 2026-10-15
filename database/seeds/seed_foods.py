import csv
import sys
from decimal import Decimal, InvalidOperation
from pathlib import Path

from database.models import FoodItem
from database.session import SessionLocal


CSV_PATH = Path(__file__).with_name("foods.csv")
NUMERIC_FIELDS = ("calories", "protein_g", "carbs_g", "fat_g", "fiber_g")
ALLOWED_VEG_TYPES = {"vegan", "vegetarian", "eggetarian", "non_vegetarian"}
ALLOWED_MEAL_TYPES = {"breakfast", "lunch", "snack", "dinner", "any"}
REQUIRED_COLUMNS = {
    "name", "serving_desc", *NUMERIC_FIELDS, "category", "veg_type", "meal_type"
}


def load_rows() -> list[dict[str, object]]:
    rows: list[dict[str, object]] = []
    with CSV_PATH.open("r", encoding="utf-8", newline="") as csv_file:
        reader = csv.DictReader(csv_file)
        if set(reader.fieldnames or ()) != REQUIRED_COLUMNS:
            raise ValueError(f"{CSV_PATH}: header must contain exactly {', '.join(sorted(REQUIRED_COLUMNS))}")
        for line_number, row in enumerate(reader, start=2):
            label = f"{CSV_PATH.name}:{line_number} ({row.get('name', '') or 'unnamed food'})"
            for field in ("name", "serving_desc", "category"):
                if not (row.get(field) or "").strip():
                    raise ValueError(f"{label}: {field} is required")
            veg_type = (row.get("veg_type") or "").strip()
            if veg_type not in ALLOWED_VEG_TYPES:
                raise ValueError(f"{label}: veg_type must be one of {', '.join(sorted(ALLOWED_VEG_TYPES))}")
            meal_type = (row.get("meal_type") or "").strip()
            if meal_type not in ALLOWED_MEAL_TYPES:
                raise ValueError(f"{label}: meal_type must be one of {', '.join(sorted(ALLOWED_MEAL_TYPES))}")
            values: dict[str, Decimal] = {}
            for field in NUMERIC_FIELDS:
                raw_value = (row.get(field) or "").strip()
                if not raw_value:
                    raise ValueError(f"{label}: {field} is blank; verify the IFCT 2017 value before seeding")
                try:
                    number = Decimal(raw_value)
                except InvalidOperation as exc:
                    raise ValueError(f"{label}: {field} must be a number, got {raw_value!r}") from exc
                if not number.is_finite() or number < 0:
                    raise ValueError(f"{label}: {field} must be a finite number >= 0, got {raw_value!r}")
                values[field] = number
            rows.append({
                "name": row["name"].strip(),
                "serving_desc": row["serving_desc"].strip(),
                **values,
                "category": row["category"].strip(),
                "veg_type": veg_type,
                "meal_type": meal_type,
            })
    return rows


def seed() -> tuple[int, int]:
    rows = load_rows()
    inserted = updated = 0
    with SessionLocal() as session:
        for row in rows:
            item = session.query(FoodItem).filter_by(name=row["name"]).one_or_none()
            if item is None:
                session.add(FoodItem(**row))
                inserted += 1
            else:
                for field, value in row.items():
                    setattr(item, field, value)
                updated += 1
        session.commit()
    return inserted, updated


def main() -> int:
    try:
        inserted, updated = seed()
    except Exception as exc:
        print(f"Food seed failed: {exc}", file=sys.stderr)
        return 1
    print(f"Food seed complete: {inserted} inserted, {updated} updated.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
