import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  ExternalLink,
  Flame,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Utensils,
  X,
} from "lucide-react";

export interface UnifiedCategory {
  id: number;
  slug: string;
  name: string;
  icon: string;
  color_gradient: string;
  count: number;
}

export interface UnifiedFoodItem {
  id: string;
  source_id: string;
  source_name: string;
  name: string;
  category: string;
  dietary_classification: string;
  image_url: string | null;
  image_source: string | null;
  calories_100g: number | null;
  protein_100g: number | null;
  carbohydrates_100g: number | null;
  fat_100g: number | null;
  fiber_100g: number | null;
  sugar_100g: number | null;
  barcode: string | null;
}

export interface UnifiedFoodDetail extends UnifiedFoodItem {
  source_url: string | null;
  allergens: string | null;
  instructions: string | null;
  image_attribution: string | null;
  vitamins: Record<string, string> | null;
  minerals: Record<string, string> | null;
  ingredients_text: string | null;
  measurements: Array<{ ingredient: string; measure: string }> | null;
  servings: Array<{ label: string; grams: number | null }>;
}

interface UnifiedFoodMenuProps {
  onAddToDailyDiet: (
    foodId: string,
    foodName: string,
    quantityG: number,
    slot: "breakfast" | "lunch" | "snacks" | "dinner",
    macros: { calories: number; protein: number; carbohydrates: number; fat: number; fiber: number }
  ) => Promise<void>;
}

const SOURCE_BADGE_STYLE: Record<string, string> = {
  "USDA FoodData Central": "bg-blue-50 text-blue-700 border-blue-200",
  "Open Food Facts": "bg-violet-50 text-violet-700 border-violet-200",
  TheMealDB: "bg-amber-50 text-amber-700 border-amber-200",
  FoodieCrisp: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

const DIET_PILLS = ["All", "Vegetarian", "Non-Vegetarian", "Vegan"] as const;

export const UnifiedFoodMenu: React.FC<UnifiedFoodMenuProps> = ({ onAddToDailyDiet }) => {
  const [categories, setCategories] = useState<UnifiedCategory[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [dietary, setDietary] = useState<(typeof DIET_PILLS)[number]>("All");
  const [macroPreset, setMacroPreset] = useState<"all" | "high_protein" | "low_cal">("all");
  const [sortBy, setSortBy] = useState<"relevance" | "calories_asc" | "protein_desc">("relevance");

  const [foods, setFoods] = useState<UnifiedFoodItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const [detail, setDetail] = useState<UnifiedFoodDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [servingGrams, setServingGrams] = useState(100);
  const [mealSlot, setMealSlot] = useState<"breakfast" | "lunch" | "snacks" | "dinner">("lunch");
  const [logging, setLogging] = useState(false);

  // Fetch 16 categories once
  useEffect(() => {
    fetch("/api/unified-foods/categories")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.categories) setCategories(d.categories);
      })
      .catch(() => {});
  }, []);

  // Debounce search input
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQ(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  const showMenuGrid =
    !selectedCategory && !debouncedQ && dietary === "All" && macroPreset === "all";

  // Fetch foods when a category is opened or filter/search is active
  useEffect(() => {
    if (showMenuGrid) return;
    let cancelled = false;
    setLoading(true);

    const sp = new URLSearchParams({
      page: String(page),
      page_size: "18",
      sort_by: sortBy,
    });
    if (debouncedQ) sp.set("q", debouncedQ);
    if (selectedCategory) sp.set("category", selectedCategory);
    if (dietary !== "All") sp.set("dietary", dietary);
    if (macroPreset === "high_protein") sp.set("min_protein", "15");
    if (macroPreset === "low_cal") sp.set("max_calories", "200");

    fetch(`/api/unified-foods?${sp.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        setFoods((prev) => (page === 1 ? data.items : [...prev, ...data.items]));
        setTotal(data.total || 0);
        setHasMore(Boolean(data.has_more));
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [showMenuGrid, selectedCategory, debouncedQ, dietary, macroPreset, sortBy, page]);

  const openDetail = (food: UnifiedFoodItem) => {
    setDetailLoading(true);
    setServingGrams(100);
    fetch(`/api/unified-foods/${encodeURIComponent(food.id)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setDetail(data);
      })
      .catch(() => {})
      .finally(() => setDetailLoading(false));
  };

  const scaleVal = (val: number | null) => {
    if (val === null || val === undefined) return null;
    return Math.round(((val * servingGrams) / 100) * 10) / 10;
  };

  const handleAdd = async () => {
    if (!detail) return;
    setLogging(true);
    try {
      await onAddToDailyDiet(detail.id, detail.name, servingGrams, mealSlot, {
        calories: scaleVal(detail.calories_100g) ?? 0,
        protein: scaleVal(detail.protein_100g) ?? 0,
        carbohydrates: scaleVal(detail.carbohydrates_100g) ?? 0,
        fat: scaleVal(detail.fat_100g) ?? 0,
        fiber: scaleVal(detail.fiber_100g) ?? 0,
      });
      setDetail(null);
    } finally {
      setLogging(false);
    }
  };

  const isPackaged = (cat: string) =>
    cat === "Packaged Foods" || cat === "Beverages and Drinks";

  return (
    <div className="space-y-4">
      {/* Top Filter & Search Menu Bar */}
      <div className="rounded-2xl bg-white border border-slate-200/80 p-3.5 shadow-sm space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search any food, fruit, packaged product, or dish..."
            className="w-full pl-9 pr-9 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-emerald-500"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Veg / Non-Veg + Macro Filters */}
        <div className="flex flex-wrap items-center gap-1.5">
          {DIET_PILLS.map((pill) => (
            <button
              key={pill}
              type="button"
              onClick={() => {
                setDietary(pill);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-full text-[11px] font-semibold transition-all ${
                dietary === pill
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {pill === "Vegetarian"
                ? "🟢 Veg"
                : pill === "Non-Vegetarian"
                ? "🔴 Non-Veg"
                : pill === "Vegan"
                ? "🌱 Vegan"
                : "All Diet"}
            </button>
          ))}

          <select
            value={macroPreset}
            onChange={(e) => {
              setMacroPreset(e.target.value as any);
              setPage(1);
            }}
            className="ml-auto rounded-full bg-slate-100 border border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-slate-700"
          >
            <option value="all">All Macros</option>
            <option value="high_protein">High Protein (15g+)</option>
            <option value="low_cal">Low Calorie (&le;200 kcal)</option>
          </select>

          {!showMenuGrid && (
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as any);
                setPage(1);
              }}
              className="rounded-full bg-slate-100 border border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-slate-700"
            >
              <option value="relevance">Sort: Best Match</option>
              <option value="calories_asc">Lowest Calories</option>
              <option value="protein_desc">Highest Protein</option>
            </select>
          )}
        </div>
      </div>

      {/* Category Menu Grid */}
      {showMenuGrid ? (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-0.5">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Browse Food Categories
            </h2>
            <span className="text-[11px] text-slate-400">
              USDA • Open Food Facts • TheMealDB • FoodieCrisp
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
            {categories.map((cat) => (
              <button
                key={cat.slug}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat.name);
                  setPage(1);
                }}
                className="group text-left rounded-2xl bg-white border border-slate-200/80 p-3 shadow-sm hover:shadow-md hover:border-emerald-300 transition-all active:scale-[0.98]"
              >
                <div
                  className={`w-10 h-10 rounded-xl bg-gradient-to-br ${cat.color_gradient} flex items-center justify-center text-lg shadow-sm mb-2.5 group-hover:scale-105 transition-transform`}
                >
                  {cat.icon}
                </div>
                <p className="text-xs font-bold text-slate-900 leading-snug line-clamp-1">
                  {cat.name}
                </p>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  {cat.count > 0 ? `${cat.count} items cached` : "Tap to explore"}
                </p>
              </button>
            ))}
          </div>
        </div>
      ) : (
        /* Category / Search Results */
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                setSelectedCategory(null);
                setSearchInput("");
                setDebouncedQ("");
                setDietary("All");
                setMacroPreset("all");
                setPage(1);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:text-emerald-800"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              All Categories
            </button>

            <span className="text-[11px] font-semibold text-slate-500">
              {selectedCategory || "Search Results"} • {total} items
            </span>
          </div>

          {loading && page === 1 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div
                  key={n}
                  className="rounded-2xl bg-white border border-slate-200/70 p-2.5 space-y-2 animate-pulse"
                >
                  <div className="h-32 rounded-xl bg-slate-200" />
                  <div className="h-3.5 w-3/4 rounded bg-slate-200" />
                  <div className="h-3 w-1/2 rounded bg-slate-100" />
                </div>
              ))}
            </div>
          ) : foods.length === 0 ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center space-y-2">
              <Utensils className="w-7 h-7 text-slate-300 mx-auto" />
              <p className="text-xs font-semibold text-slate-700">No matching foods found</p>
              <p className="text-[11px] text-slate-400">
                Try another search term or clear the dietary/macro filters.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {foods.map((food) => {
                const showImg = food.image_url && !brokenImages[food.id];
                return (
                  <button
                    key={food.id}
                    type="button"
                    onClick={() => openDetail(food)}
                    className="text-left rounded-2xl bg-white border border-slate-200/80 overflow-hidden shadow-sm hover:shadow-md hover:border-emerald-300 transition-all flex flex-col"
                  >
                    <div
                      className={`relative h-32 w-full ${
                        isPackaged(food.category) ? "bg-white p-2" : "bg-slate-100"
                      } flex items-center justify-center overflow-hidden`}
                    >
                      {showImg ? (
                        <img
                          src={food.image_url!}
                          alt={food.name}
                          loading="lazy"
                          onError={() =>
                            setBrokenImages((prev) => ({ ...prev, [food.id]: true }))
                          }
                          className={`w-full h-full ${
                            isPackaged(food.category) ? "object-contain" : "object-cover"
                          }`}
                        />
                      ) : (
                        <div className="flex flex-col items-center justify-center text-slate-400 gap-1">
                          <Utensils className="w-5 h-5 opacity-60" />
                          <span className="text-[9px] font-semibold uppercase tracking-wider">
                            {food.category}
                          </span>
                        </div>
                      )}
                      <span
                        className={`absolute top-2 left-2 px-2 py-0.5 rounded-full text-[9px] font-bold border ${
                          food.dietary_classification === "Non-Vegetarian"
                            ? "bg-rose-50 text-rose-700 border-rose-200"
                            : "bg-emerald-50 text-emerald-700 border-emerald-200"
                        }`}
                      >
                        {food.dietary_classification}
                      </span>
                    </div>

                    <div className="p-2.5 flex-1 flex flex-col justify-between space-y-2">
                      <div>
                        <p className="text-xs font-bold text-slate-900 line-clamp-2 leading-snug">
                          {food.name}
                        </p>
                        <span
                          className={`inline-block mt-1 px-1.5 py-0.5 rounded text-[9px] font-semibold border ${
                            SOURCE_BADGE_STYLE[food.source_name] ||
                            "bg-slate-50 text-slate-600 border-slate-200"
                          }`}
                        >
                          {food.source_name}
                        </span>
                      </div>

                      {food.calories_100g !== null || food.protein_100g !== null ? (
                        <div className="flex flex-wrap gap-1 pt-1 border-t border-slate-100 text-[10px]">
                          <span className="px-1.5 py-0.5 rounded bg-slate-900 text-white font-bold">
                            {food.calories_100g ?? "N/A"} kcal
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-orange-50 text-orange-700 font-semibold">
                            P {food.protein_100g ?? "—"}g
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 font-semibold">
                            C {food.carbohydrates_100g ?? "—"}g
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold">
                            F {food.fat_100g ?? "—"}g
                          </span>
                        </div>
                      ) : (
                        <p className="text-[10px] text-slate-400 pt-1 border-t border-slate-100">
                          Recipe &bull; Tap for ingredients
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {hasMore && (
            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => setPage((p) => p + 1)}
                disabled={loading}
                className="px-4 py-2 rounded-full bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {loading ? "Loading..." : "Load More Foods"}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Food Detail Modal */}
      {(detail || detailLoading) && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl">
            {detailLoading || !detail ? (
              <div className="p-10 flex flex-col items-center justify-center gap-2 text-slate-500">
                <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
                <p className="text-xs font-semibold">Loading nutrition & source details...</p>
              </div>
            ) : (
              <div className="pb-6">
                <div
                  className={`relative h-56 w-full ${
                    isPackaged(detail.category) ? "bg-slate-50 p-4" : "bg-slate-100"
                  } flex items-center justify-center`}
                >
                  {detail.image_url && !brokenImages[detail.id] ? (
                    <img
                      src={detail.image_url}
                      alt={detail.name}
                      className={`w-full h-full ${
                        isPackaged(detail.category) ? "object-contain" : "object-cover"
                      }`}
                    />
                  ) : (
                    <div className="flex flex-col items-center text-slate-400 gap-1">
                      <Utensils className="w-8 h-8 opacity-60" />
                      <span className="text-xs font-semibold">No image available</span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setDetail(null)}
                    className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/90 text-slate-800 flex items-center justify-center shadow hover:bg-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-5 space-y-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">
                        {detail.category}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                        {detail.dietary_classification}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          SOURCE_BADGE_STYLE[detail.source_name] || "bg-slate-50 text-slate-600"
                        }`}
                      >
                        {detail.source_name}
                      </span>
                    </div>
                    <h3 className="text-lg font-extrabold text-slate-900 leading-snug">
                      {detail.name}
                    </h3>
                    {detail.barcode && (
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Barcode: {detail.barcode}
                      </p>
                    )}
                  </div>

                  {/* Serving Size Selector */}
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      Serving Size
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {[50, 100, 150, 200].map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => setServingGrams(g)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                            servingGrams === g
                              ? "bg-emerald-600 text-white"
                              : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                          }`}
                        >
                          {g}g
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Nutrition Breakdown */}
                  <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                        <Flame className="w-4 h-4 text-orange-500" />
                        Nutrition ({servingGrams}g)
                      </span>
                      <span className="text-sm font-extrabold text-slate-900">
                        {scaleVal(detail.calories_100g) !== null
                          ? `${scaleVal(detail.calories_100g)} kcal`
                          : "Not available"}
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-2 pt-1">
                      {[
                        { label: "Protein", val: scaleVal(detail.protein_100g), cls: "bg-orange-50 text-orange-700" },
                        { label: "Carbs", val: scaleVal(detail.carbohydrates_100g), cls: "bg-amber-50 text-amber-700" },
                        { label: "Fat", val: scaleVal(detail.fat_100g), cls: "bg-emerald-50 text-emerald-700" },
                        { label: "Fiber", val: scaleVal(detail.fiber_100g), cls: "bg-sky-50 text-sky-700" },
                      ].map((m) => (
                        <div key={m.label} className={`rounded-xl p-2 text-center ${m.cls}`}>
                          <p className="text-[10px] font-semibold">{m.label}</p>
                          <p className="text-xs font-extrabold mt-0.5">
                            {m.val !== null ? `${m.val}g` : "N/A"}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Vitamins & Minerals */}
                  {(detail.vitamins || detail.minerals) && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                        Vitamins & Minerals (per 100g)
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {Object.entries({ ...(detail.vitamins || {}), ...(detail.minerals || {}) })
                          .slice(0, 8)
                          .map(([k, v]) => (
                            <span
                              key={k}
                              className="px-2 py-1 rounded-lg bg-slate-100 text-[10px] font-medium text-slate-700"
                            >
                              {k}: <strong>{v}</strong>
                            </span>
                          ))}
                      </div>
                    </div>
                  )}

                  {detail.allergens && (
                    <p className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                      <strong>Allergens:</strong> {detail.allergens}
                    </p>
                  )}

                  {detail.ingredients_text && (
                    <div className="space-y-1">
                      <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                        Ingredients
                      </p>
                      <p className="text-xs text-slate-700 leading-relaxed">
                        {detail.ingredients_text}
                      </p>
                    </div>
                  )}

                  {detail.instructions && (
                    <div className="space-y-1">
                      <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                        Preparation Instructions
                      </p>
                      <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line max-h-40 overflow-y-auto">
                        {detail.instructions}
                      </p>
                    </div>
                  )}

                  {/* Add to Daily Diet */}
                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                    <select
                      value={mealSlot}
                      onChange={(e) => setMealSlot(e.target.value as any)}
                      className="rounded-xl bg-slate-100 border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-700"
                    >
                      <option value="breakfast">Breakfast</option>
                      <option value="lunch">Lunch</option>
                      <option value="snacks">Snacks</option>
                      <option value="dinner">Dinner</option>
                    </select>

                    <button
                      type="button"
                      onClick={handleAdd}
                      disabled={logging}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 text-white py-2.5 px-4 text-xs font-bold hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <Plus className="w-4 h-4" />
                      {logging ? "Adding..." : "Add to Daily Diet"}
                    </button>
                  </div>

                  {detail.source_url && (
                    <a
                      href={detail.source_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-emerald-700"
                    >
                      Source: {detail.source_name}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
