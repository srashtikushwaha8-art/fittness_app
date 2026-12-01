# Fitness Supplement Dataset

## Contents
- `supplements.json` — 1648 generic catalogue entries
- `supplements.csv` — same records in spreadsheet/import format
- `schema_postgresql.sql` — PostgreSQL table and indexes
- `resolve_images.py` — fetches candidate direct image URLs from Wikimedia Commons

## Important data-quality note
This is a **generic supplement ingredient/type catalogue**, not 1648 verified products or commercial SKUs. The catalogue expands each ingredient into eight presentation-form browse variants. `form_verified` is false because not every ingredient is necessarily sold in every form. Verify the form and product label before showing it as available.

The dataset intentionally leaves nutrition facts, serving sizes, allergens, and benefit claims blank rather than inventing them. Fill these from reliable product labels or authoritative references. Do not use this catalogue to prescribe doses or diagnose/treat conditions.

## Resolve image links
1. Install Python 3.9+.
2. Put `supplements.json` and `resolve_images.py` in the same folder.
3. Run `pip install requests`.
4. Run `python resolve_images.py`.
5. It creates `supplements_with_images.json` with candidate direct thumbnail URLs and source-page URLs.
6. Manually inspect every image and its licence/attribution requirements before production use. Search results can be irrelevant; don't assume a match is correct.

The original `image_search_url` in each record is a working Wikimedia Commons image search link, not a direct image file.

## PostgreSQL setup
Run `schema_postgresql.sql` in your PostgreSQL database, then import the JSON/CSV using your preferred importer or a small Python ETL script. Keep `id` as the primary key.

## Suggested production workflow
- Add only ingredient/form combinations verified from a real label.
- Store a direct image URL plus the Commons source-page URL, licence and attribution.
- Add nutrient amounts only with serving-size units and source details.
- Review health/safety text with a qualified professional.
