"""
Resolve Wikimedia Commons image-search links to direct image URLs.
Install: pip install requests
Run: python resolve_images.py
Review every returned image before production use; Commons results can be mismatched.
"""
import json, time, requests
from urllib.parse import quote

INPUT = "supplements.json"
OUTPUT = "supplements_with_images.json"
API = "https://commons.wikimedia.org/w/api.php"
HEADERS = {"User-Agent": "FitnessSupplementCatalogue/1.0 (educational project)"}

with open(INPUT, encoding="utf-8") as f:
    data = json.load(f)

cache = {}
for i, item in enumerate(data["supplements"], 1):
    query = item["name"] + " supplement"
    if query not in cache:
        params = {
            "action": "query", "format": "json", "generator": "search",
            "gsrsearch": "filetype:bitmap " + query,
            "gsrnamespace": 6, "gsrlimit": 1,
            "prop": "imageinfo", "iiprop": "url|extmetadata",
            "iiurlwidth": 700
        }
        try:
            response = requests.get(API, params=params, headers=HEADERS, timeout=25)
            response.raise_for_status()
            pages = response.json().get("query", {}).get("pages", {})
            page = next(iter(pages.values()), None)
            info = (page or {}).get("imageinfo", [{}])[0]
            cache[query] = {
                "image_url": info.get("thumburl") or info.get("url"),
                "image_page_url": info.get("descriptionurl"),
                "image_source": "Wikimedia Commons; manually verify relevance and licence"
            }
        except Exception as exc:
            cache[query] = {"image_url": None, "image_page_url": None,
                            "image_source": "Image lookup failed: " + str(exc)}
        time.sleep(0.15)
    item.update(cache[query])
    if i % 25 == 0:
        print(f"Processed {i}/{len(data['supplements'])}")

with open(OUTPUT, "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, indent=2)
print("Saved", OUTPUT)
