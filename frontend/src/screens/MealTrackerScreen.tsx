import React, { useEffect, useState } from "react";
import {
  Brain,
  Database,
  Flame,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Utensils,
} from "lucide-react";
import { GlassCard } from "../components/GlassCard";
import {
  AiRecommendationResponse,
  apiCreateFoodLog,
  apiDeleteFoodLog,
  apiGetAnalysis,
  apiGetDatasetCategories,
  apiGetDietPreferences,
  apiGetFoodLogs,
  apiGenerateAiRecommendations,
  apiSaveDietPreferences,
  apiSearchDatasetFoods,
  CombinedFoodItem,
  FoodLogEntry,
} from "../services/api";
import { DietCategory, MealTrackerConfig } from "../types";

interface MealTrackerScreenProps {
  userId?: number | null;
  savedConfig?: MealTrackerConfig;
  savedLoggedIds?: string[];
  onSaveMealState?: (config: MealTrackerConfig, loggedIds: string[]) => void;
}

type DietSubTab = "ai_plan" | "explorer" | "tracker" | "prefs";

export const MealTrackerScreen: React.FC<MealTrackerScreenProps> = ({
  userId,
  savedConfig,
}) => {
  const [subTab, setSubTab] = useState<DietSubTab>("ai_plan");

  // User targets (hydrated from /api/analysis when signed in)
  const [targetKcal, setTargetKcal] = useState(2100);
  const [targetProtein, setTargetProtein] = useState(110);
  const [targetCarbs, setTargetCarbs] = useState(240);
  const [targetFat, setTargetFat] = useState(60);

  // Preferences & AI Recommendation inputs
  const [diet, setDiet] = useState<DietCategory>(savedConfig?.diet || "vegetarian");
  const [goal, setGoal] = useState<
    "fat_loss" | "muscle_gain" | "weight_gain" | "maintenance" | "general_fitness"
  >("muscle_gain");
  const [cuisine, setCuisine] = useState<"indian" | "international" | "both">("both");
  const [allergiesText, setAllergiesText] = useState("");
  const [dislikesText, setDislikesText] = useState("");
  const [dailyMeals, setDailyMeals] = useState(savedConfig?.mealsPerDay || 4);

  // AI Recommendations state
  const [aiPlan, setAiPlan] = useState<AiRecommendationResponse | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  // Food Explorer state (13,972 combined foods)
  const [searchQ, setSearchQ] = useState("");
  const [regionFilter, setRegionFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [dietFilter, setDietFilter] = useState("");
  const [minProtein, setMinProtein] = useState("");
  const [foods, setFoods] = useState<CombinedFoodItem[]>([]);
  const [totalFoods, setTotalFoods] = useState(0);
  const [categories, setCategories] = useState<string[]>([]);
  const [explorerLoading, setExplorerLoading] = useState(false);
  const [selectedFood, setSelectedFood] = useState<CombinedFoodItem | null>(null);
  const [gramsInput, setGramsInput] = useState("150");
  const [slotInput, setSlotInput] = useState<"breakfast" | "lunch" | "snacks" | "dinner">("lunch");

  // Daily Food Log state
  const [logs, setLogs] = useState<FoodLogEntry[]>([]);
  const [totals, setTotals] = useState({ calories: 0, protein: 0, carbohydrates: 0, fat: 0, fiber: 0 });
  const [weekly, setWeekly] = useState<Array<{ date: string; calories: number; protein: number }>>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const flash = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 2600);
  };

  useEffect(() => {
    apiGetDatasetCategories()
      .then((res) => setCategories(res.categories))
      .catch(() => {});

    apiGetAnalysis()
      .then((a) => {
        setTargetKcal(a.target_kcal);
        setTargetProtein(a.protein_g);
        setTargetCarbs(a.carbs_g);
        setTargetFat(a.fat_g);
      })
      .catch(() => {});

    if (userId) {
      apiGetDietPreferences()
        .then((p) => {
          setAllergiesText(p.allergies.join(", "));
          setDislikesText(p.dislikes.join(", "));
          setCuisine(p.preferred_cuisine);
          setDailyMeals(p.daily_meals);
        })
        .catch(() => {});

      apiGetFoodLogs(userId)
        .then((res) => {
          setLogs(res.entries);
          setTotals(res.totals);
          setWeekly(res.weekly);
        })
        .catch(() => {});
    }
  }, [userId]);

  const runAiRecommendation = async () => {
    setAiLoading(true);
    try {
      const allergies = allergiesText.split(",").map((s) => s.trim()).filter(Boolean);
      const dislikes = dislikesText.split(",").map((s) => s.trim()).filter(Boolean);
      const res = await apiGenerateAiRecommendations({
        goal,
        dietary_preference: diet,
        cuisine,
        allergies,
        dislikes,
        target_kcal: targetKcal,
        protein_g: targetProtein,
      });
      setAiPlan(res);
    } catch (err) {
      flash(err instanceof Error ? err.message : "Could not generate AI plan");
    } finally {
      setAiLoading(false);
    }
  };

  useEffect(() => {
    runAiRecommendation();
  }, []);

  useEffect(() => {
    if (subTab !== "explorer") return;
    let cancelled = false;
    setExplorerLoading(true);
    const t = setTimeout(() => {
      apiSearchDatasetFoods({
        q: searchQ.trim() || undefined,
        region: regionFilter || undefined,
        category: categoryFilter || undefined,
        dietary_tag: dietFilter || undefined,
        min_protein: minProtein ? Number(minProtein) : undefined,
        limit: 25,
      })
        .then((res) => {
          if (!cancelled) {
            setFoods(res.items);
            setTotalFoods(res.total);
          }
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) setExplorerLoading(false);
        });
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [subTab, searchQ, regionFilter, categoryFilter, dietFilter, minProtein]);

  const handleLogFood = async (
    foodId: string,
    foodName: string,
    grams: number,
    slot: "breakfast" | "lunch" | "snacks" | "dinner",
    fallbackMacros?: { calories: number; protein: number; carbohydrates: number; fat: number; fiber: number }
  ) => {
    if (userId) {
      try {
        await apiCreateFoodLog({ food_id: foodId, quantity_g: grams, meal_slot: slot });
        const refreshed = await apiGetFoodLogs(userId);
        setLogs(refreshed.entries);
        setTotals(refreshed.totals);
        setWeekly(refreshed.weekly);
        flash(`Logged ${foodName} (${grams}g) to ${slot}`);
        return;
      } catch {
        // Fall through to local preview state if unauthenticated
      }
    }

    if (fallbackMacros) {
      const localEntry: FoodLogEntry = {
        id: Date.now(),
        food_id: foodId,
        food_name: foodName,
        quantity_g: grams,
        meal_slot: slot,
        log_date: new Date().toISOString().slice(0, 10),
        ...fallbackMacros,
      };
      setLogs((prev) => [localEntry, ...prev]);
      setTotals((t) => ({
        calories: Math.round((t.calories + fallbackMacros.calories) * 10) / 10,
        protein: Math.round((t.protein + fallbackMacros.protein) * 10) / 10,
        carbohydrates: Math.round((t.carbohydrates + fallbackMacros.carbohydrates) * 10) / 10,
        fat: Math.round((t.fat + fallbackMacros.fat) * 10) / 10,
        fiber: Math.round((t.fiber + fallbackMacros.fiber) * 10) / 10,
      }));
      flash(`Logged ${foodName} (${grams}g) locally`);
    }
  };

  const remainingKcal = Math.max(0, Math.round(targetKcal - totals.calories));

  return (
    <div className="flex flex-col h-full overflow-y-auto no-scrollbar pb-8 bg-[#F5F7FA]">
      {/* Header */}
      <div className="px-4 pt-5 pb-2 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center">
            <Utensils className="w-4 h-4 text-emerald-600" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-slate-900">AI DIET &amp; NUTRITION</h1>
            <p className="text-[11px] text-slate-500">Indian &amp; International • 13,972 foods</p>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-700">
          {targetKcal} kcal/day
        </span>
      </div>

      {statusMsg && (
        <div className="mx-4 mt-1 px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold">
          {statusMsg}
        </div>
      )}

      {/* Sub-navigation */}
      <div className="px-4 mt-2">
        <div className="grid grid-cols-4 gap-1 bg-slate-200/70 p-1 rounded-xl text-[11px] font-semibold">
          {[
            { id: "ai_plan" as DietSubTab, label: "AI Plan" },
            { id: "explorer" as DietSubTab, label: "Explorer" },
            { id: "tracker" as DietSubTab, label: "Tracker" },
            { id: "prefs" as DietSubTab, label: "Prefs" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`py-2 rounded-lg transition-all ${
                subTab === t.id ? "bg-white text-emerald-700 shadow-sm" : "text-slate-600"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: AI DIET RECOMMENDATION */}
      {subTab === "ai_plan" && (
        <div className="px-4 mt-3 space-y-3">
          <GlassCard className="p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <Brain className="w-4 h-4 text-emerald-600" />
                Scikit-learn Diet Engine
              </span>
              <button
                type="button"
                onClick={runAiRecommendation}
                disabled={aiLoading}
                className="px-3 py-1 rounded-full bg-emerald-600 text-white text-[11px] font-bold hover:bg-emerald-700 disabled:opacity-50"
              >
                {aiLoading ? "Generating…" : "Regenerate"}
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              <select
                value={diet}
                onChange={(e) => setDiet(e.target.value as DietCategory)}
                className="rounded-xl bg-slate-50 border border-slate-200 px-2 py-1.5 text-[11px] font-medium text-slate-700"
              >
                <option value="vegetarian">Vegetarian</option>
                <option value="vegan">Vegan</option>
                <option value="eggetarian">Eggetarian</option>
                <option value="non_vegetarian">Non-Veg</option>
              </select>

              <select
                value={cuisine}
                onChange={(e) => setCuisine(e.target.value as any)}
                className="rounded-xl bg-slate-50 border border-slate-200 px-2 py-1.5 text-[11px] font-medium text-slate-700"
              >
                <option value="both">Indian + Intl</option>
                <option value="indian">Indian Only</option>
                <option value="international">International</option>
              </select>

              <select
                value={goal}
                onChange={(e) => setGoal(e.target.value as any)}
                className="rounded-xl bg-slate-50 border border-slate-200 px-2 py-1.5 text-[11px] font-medium text-slate-700"
              >
                <option value="fat_loss">Weight Loss</option>
                <option value="muscle_gain">Muscle Gain</option>
                <option value="weight_gain">Weight Gain</option>
                <option value="maintenance">Maintenance</option>
                <option value="general_fitness">General Fit</option>
              </select>
            </div>

            {aiPlan && (
              <p className="text-[10px] text-slate-500">
                {aiPlan.engine} • Pool: {aiPlan.dataset_pool_size} foods • {aiPlan.clusters_used} clusters
              </p>
            )}
          </GlassCard>

          {aiPlan?.meals.map((meal) => (
            <GlassCard key={meal.meal_slot} className="p-3.5 space-y-2.5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{meal.title}</h3>
                  <p className="text-[10px] text-slate-400">{meal.time} • Target {meal.target_kcal} kcal</p>
                </div>
                <div className="text-right text-[11px]">
                  <p className="font-bold text-emerald-700">{meal.total_calories} kcal</p>
                  <p className="text-slate-500">P {meal.total_protein}g • C {meal.total_carbohydrates}g • F {meal.total_fat}g</p>
                </div>
              </div>

              {meal.items.map((item) => (
                <div key={item.food_id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900">{item.food_name}</p>
                      <p className="text-[10px] text-slate-500">
                        {item.quantity_g}g • {item.food_region} • {item.calories} kcal • P:{item.protein}g C:{item.carbohydrates}g F:{item.fat}g
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleLogFood(
                          item.food_id,
                          item.food_name,
                          item.quantity_g,
                          meal.meal_slot as any,
                          {
                            calories: item.calories,
                            protein: item.protein,
                            carbohydrates: item.carbohydrates,
                            fat: item.fat,
                            fiber: item.fiber,
                          }
                        )
                      }
                      className="shrink-0 px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[10px] font-bold hover:bg-emerald-700"
                    >
                      + Log
                    </button>
                  </div>
                  <p className="text-[10px] text-emerald-700 flex items-center gap-1">
                    <Sparkles className="w-3 h-3 shrink-0" />
                    {item.reason}
                  </p>
                </div>
              ))}
            </GlassCard>
          ))}
        </div>
      )}

      {/* TAB 2: FOOD NUTRITION EXPLORER */}
      {subTab === "explorer" && (
        <div className="px-4 mt-3 space-y-3">
          <div className="flex items-center gap-2 rounded-full bg-white border border-slate-200 px-3.5 py-2.5 shadow-sm">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Search Indian & international foods (e.g. dal, paneer, chicken, oats)..."
              className="w-full bg-transparent text-xs text-slate-900 placeholder-slate-400 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <select
              value={regionFilter}
              onChange={(e) => setRegionFilter(e.target.value)}
              className="rounded-xl bg-white border border-slate-200 px-2.5 py-2 text-[11px] font-medium text-slate-700"
            >
              <option value="">All Regions (13,972)</option>
              <option value="Indian">Indian Foods (618)</option>
              <option value="International">International (13,354)</option>
            </select>

            <select
              value={dietFilter}
              onChange={(e) => setDietFilter(e.target.value)}
              className="rounded-xl bg-white border border-slate-200 px-2.5 py-2 text-[11px] font-medium text-slate-700"
            >
              <option value="">All Dietary Tags</option>
              <option value="vegan">Vegan</option>
              <option value="vegetarian">Vegetarian</option>
              <option value="eggetarian">Eggetarian</option>
              <option value="non_vegetarian">Non-Vegetarian</option>
            </select>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-xl bg-white border border-slate-200 px-2.5 py-2 text-[11px] font-medium text-slate-700"
            >
              <option value="">All Categories</option>
              {categories.slice(0, 45).map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <input
              type="number"
              value={minProtein}
              onChange={(e) => setMinProtein(e.target.value)}
              placeholder="Min protein g/100g"
              className="rounded-xl bg-white border border-slate-200 px-2.5 py-2 text-[11px] text-slate-900 placeholder-slate-400"
            />
          </div>

          <p className="text-[11px] text-slate-500">
            Showing {foods.length} of {totalFoods.toLocaleString()} matching foods (nutrition per 100g)
          </p>

          {selectedFood && (
            <GlassCard className="p-3.5 border-emerald-300 bg-emerald-50/40 space-y-2.5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-bold text-slate-900">{selectedFood.food_name}</p>
                  <p className="text-[10px] text-slate-500">{selectedFood.food_source}</p>
                </div>
                <button type="button" onClick={() => setSelectedFood(null)} className="text-xs text-slate-500">Close</button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  value={gramsInput}
                  onChange={(e) => setGramsInput(e.target.value)}
                  className="rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs text-slate-900"
                  placeholder="Grams (e.g. 150)"
                />
                <select
                  value={slotInput}
                  onChange={(e) => setSlotInput(e.target.value as any)}
                  className="rounded-xl bg-white border border-slate-200 px-2.5 py-2 text-xs text-slate-800"
                >
                  <option value="breakfast">Breakfast</option>
                  <option value="lunch">Lunch</option>
                  <option value="snacks">Evening Snacks</option>
                  <option value="dinner">Dinner</option>
                </select>
              </div>
              {(() => {
                const g = Math.max(1, Number(gramsInput) || 100);
                const f = g / 100;
                const scaled = {
                  calories: Math.round((selectedFood.calories || 0) * f * 10) / 10,
                  protein: Math.round((selectedFood.protein || 0) * f * 10) / 10,
                  carbohydrates: Math.round((selectedFood.carbohydrates || 0) * f * 10) / 10,
                  fat: Math.round((selectedFood.fat || 0) * f * 10) / 10,
                  fiber: Math.round((selectedFood.fiber || 0) * f * 10) / 10,
                };
                return (
                  <button
                    type="button"
                    onClick={() => {
                      handleLogFood(selectedFood.food_id, selectedFood.food_name, g, slotInput, scaled);
                      setSelectedFood(null);
                    }}
                    className="w-full py-2.5 rounded-full bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
                  >
                    Add {g}g ({scaled.calories} kcal, {scaled.protein}g protein) to {slotInput}
                  </button>
                );
              })()}
            </GlassCard>
          )}

          {explorerLoading ? (
            <GlassCard className="p-5 text-center text-xs text-slate-500">Searching database…</GlassCard>
          ) : (
            <div className="space-y-2">
              {foods.map((f) => (
                <GlassCard key={f.food_id} className="p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900">{f.food_name}</p>
                      <p className="text-[10px] text-slate-500 mt-0.5">
                        {f.food_region} • {f.food_category} • {f.preparation_type} • {f.dietary_tag}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedFood(f)}
                      className="shrink-0 w-7 h-7 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center hover:bg-emerald-600 hover:text-white"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-2 text-[10px] font-semibold">
                    <span className="text-orange-600">{f.calories} kcal/100g</span>
                    <span className="text-emerald-700">P: {f.protein ?? "—"}g</span>
                    <span className="text-blue-700">C: {f.carbohydrates ?? "—"}g</span>
                    <span className="text-amber-700">F: {f.fat ?? "—"}g</span>
                    <span className="text-slate-500">Fib: {f.fiber ?? "—"}g</span>
                  </div>
                  <p className="text-[9px] text-slate-400 mt-1 flex items-center gap-1">
                    <Database className="w-2.5 h-2.5" /> {f.food_source}
                  </p>
                </GlassCard>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: DAILY CALORIE & MACRO TRACKER */}
      {subTab === "tracker" && (
        <div className="px-4 mt-3 space-y-3">
          <GlassCard className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500">Consumed Today</p>
                <p className="text-2xl font-extrabold text-slate-900">
                  {totals.calories} <span className="text-xs font-medium text-slate-400">/ {targetKcal} kcal</span>
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500">Remaining</p>
                <p className="text-lg font-extrabold text-emerald-600 flex items-center gap-1 justify-end">
                  <Flame className="w-4 h-4" /> {remainingKcal} kcal
                </p>
              </div>
            </div>

            {[
              { label: "Protein", val: totals.protein, tgt: targetProtein, color: "bg-emerald-600" },
              { label: "Carbs", val: totals.carbohydrates, tgt: targetCarbs, color: "bg-blue-600" },
              { label: "Fat", val: totals.fat, tgt: targetFat, color: "bg-amber-500" },
            ].map((m) => (
              <div key={m.label} className="space-y-1">
                <div className="flex justify-between text-[11px] font-semibold">
                  <span className="text-slate-600">{m.label}</span>
                  <span className="text-slate-900">{m.val}g / {m.tgt}g</span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${m.color} rounded-full transition-all`}
                    style={{ width: `${Math.min(100, Math.round((m.val / Math.max(1, m.tgt)) * 100))}%` }}
                  />
                </div>
              </div>
            ))}
          </GlassCard>

          <GlassCard className="p-3.5 space-y-2">
            <h3 className="text-xs font-bold text-slate-900">Logged Foods ({logs.length})</h3>
            {logs.length === 0 ? (
              <p className="text-xs text-slate-400">No foods logged today yet. Add from AI Plan or Explorer.</p>
            ) : (
              logs.map((entry) => (
                <div key={entry.id} className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0 text-xs">
                  <div className="min-w-0 pr-2">
                    <p className="font-semibold text-slate-900 truncate">{entry.food_name}</p>
                    <p className="text-[10px] text-slate-500 capitalize">
                      {entry.meal_slot} • {entry.quantity_g}g • {entry.calories} kcal • P:{entry.protein}g
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      if (userId) {
                        await apiDeleteFoodLog(entry.id).catch(() => {});
                        const refreshed = await apiGetFoodLogs(userId).catch(() => null);
                        if (refreshed) {
                          setLogs(refreshed.entries);
                          setTotals(refreshed.totals);
                          setWeekly(refreshed.weekly);
                          return;
                        }
                      }
                      setLogs((prev) => prev.filter((x) => x.id !== entry.id));
                    }}
                    className="p-1.5 text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </GlassCard>

          {weekly.length > 0 && (
            <GlassCard className="p-3.5">
              <h3 className="text-xs font-bold text-slate-900 mb-2">7-Day History</h3>
              <div className="space-y-1.5">
                {weekly.map((w) => (
                  <div key={w.date} className="flex justify-between text-[11px] text-slate-600">
                    <span>{w.date}</span>
                    <span className="font-semibold text-slate-900">{w.calories} kcal • {w.protein}g protein</span>
                  </div>
                ))}
              </div>
            </GlassCard>
          )}
        </div>
      )}

      {/* TAB 4: DIETARY PREFERENCES */}
      {subTab === "prefs" && (
        <div className="px-4 mt-3">
          <GlassCard className="p-4 space-y-3">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-emerald-600" />
              <h2 className="text-sm font-bold text-slate-900">Allergies, Dislikes &amp; Cuisine</h2>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Food Allergies (comma-separated)</label>
              <input
                type="text"
                value={allergiesText}
                onChange={(e) => setAllergiesText(e.target.value)}
                placeholder="e.g. peanut, shellfish, soy"
                className="w-full inset-field rounded-xl px-3 py-2 text-xs text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Food Dislikes (comma-separated)</label>
              <input
                type="text"
                value={dislikesText}
                onChange={(e) => setDislikesText(e.target.value)}
                placeholder="e.g. mushroom, broccoli"
                className="w-full inset-field rounded-xl px-3 py-2 text-xs text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Daily Meals ({dailyMeals})</label>
              <input
                type="range"
                min={2}
                max={6}
                value={dailyMeals}
                onChange={(e) => setDailyMeals(Number(e.target.value))}
                className="w-full accent-emerald-600"
              />
            </div>
            <button
              type="button"
              onClick={async () => {
                const allergies = allergiesText.split(",").map((s) => s.trim()).filter(Boolean);
                const dislikes = dislikesText.split(",").map((s) => s.trim()).filter(Boolean);
                if (userId) {
                  await apiSaveDietPreferences({
                    allergies,
                    dislikes,
                    preferred_cuisine: cuisine,
                    daily_meals: dailyMeals,
                  }).catch(() => {});
                }
                flash("Dietary preferences saved!");
                runAiRecommendation();
              }}
              className="w-full py-3 rounded-full bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
            >
              Save &amp; Update Recommendations
            </button>
          </GlassCard>
        </div>
      )}
    </div>
  );
};
