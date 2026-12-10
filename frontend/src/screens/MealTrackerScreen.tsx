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
import { DailyNutritionSummary } from "../components/diet/DailyNutritionSummary";
import { UnifiedFoodMenu } from "../components/diet/UnifiedFoodMenu";
import { FoodMealCard, SwapOption } from "../components/diet/FoodMealCard";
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

type DietSubTab = "ai_plan" | "explorer" | "tracker" | "prefs" | "builder";

export const MealTrackerScreen: React.FC<MealTrackerScreenProps> = ({
  userId,
  savedConfig,
}) => {
  const [subTab, setSubTab] = useState<DietSubTab>("explorer");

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
  const [dietPrompt, setDietPrompt] = useState("");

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
  }, [diet, cuisine, goal]);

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
            <h1 className="text-lg font-extrabold text-slate-900">FOOD &amp; DIET GUIDE</h1>
            <p className="text-[11px] text-slate-500">USDA • Open Food Facts • TheMealDB • FoodieCrisp</p>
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

      {/* Daily Summary Ring & Macro Gradient Bars */}
      <div className="px-4 mt-1">
        <DailyNutritionSummary
          eatenCalories={totals.calories}
          targetCalories={targetKcal}
          eatenProtein={totals.protein}
          targetProtein={targetProtein}
          eatenCarbs={totals.carbohydrates}
          targetCarbs={targetCarbs}
          eatenFat={totals.fat}
          targetFat={targetFat}
        />
      </div>

      {/* Sub-navigation */}
      <div className="px-4 mt-2.5">
        <div className="flex gap-1 bg-slate-200/70 p-1 rounded-xl text-[11px] font-semibold">
          {[
            { id: "explorer" as DietSubTab, label: "Food Menu" },
            { id: "ai_plan" as DietSubTab, label: "Daily Planner" },
            { id: "tracker" as DietSubTab, label: "My Log" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`flex-1 px-2.5 py-2 rounded-lg transition-all whitespace-nowrap ${
                subTab === t.id ? "bg-white text-emerald-700 shadow-sm font-bold" : "text-slate-600"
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

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={dietPrompt}
                onChange={(e) => setDietPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    setSubTab("explorer");
                    setSearchQ(dietPrompt);
                  }
                }}
                placeholder="Prompt / search food (e.g. high protein paneer, oats, dal)..."
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-emerald-500"
              />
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

          {aiLoading && (
            <div className="space-y-3">
              {[1, 2].map((sk) => (
                <div key={sk} className="rounded-3xl bg-white border border-slate-200 p-3.5 space-y-2.5 animate-pulse">
                  <div className="h-36 rounded-2xl bg-slate-200" />
                  <div className="h-4 w-2/3 rounded bg-slate-200" />
                  <div className="flex gap-2">
                    <div className="h-5 w-16 rounded-full bg-slate-200" />
                    <div className="h-5 w-16 rounded-full bg-slate-200" />
                    <div className="h-5 w-16 rounded-full bg-slate-200" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {!aiLoading && aiPlan && aiPlan.meals.length === 0 && (
            <GlassCard className="p-6 text-center text-xs text-slate-500">
              No meals matched your filters. Try broadening your cuisine or dietary preference and tap Regenerate.
            </GlassCard>
          )}

          {!aiLoading &&
            aiPlan?.meals.map((meal) => {
              const mealPct = Math.min(100, Math.round((meal.total_calories / Math.max(meal.target_kcal, 1)) * 100));
              return (
                <div key={meal.meal_slot} className="space-y-2.5">
                  <GlassCard className="p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-extrabold text-slate-900">{meal.title}</h3>
                        <p className="text-[10px] text-slate-400">
                          {meal.time} • Target {meal.target_kcal} kcal
                        </p>
                      </div>
                      <div className="text-right text-[11px]">
                        <p className="font-extrabold text-emerald-700">{meal.total_calories} kcal</p>
                        <p className="text-[10px] text-slate-500">
                          P {meal.total_protein}g • C {meal.total_carbohydrates}g • F {meal.total_fat}g
                        </p>
                      </div>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-orange-400 via-amber-400 to-emerald-500 transition-all duration-500"
                        style={{ width: `${mealPct}%` }}
                      />
                    </div>
                  </GlassCard>

                  {meal.items.map((item) => (
                    <FoodMealCard
                      key={item.food_id}
                      item={item}
                      onLog={(loggedItem) =>
                        handleLogFood(
                          loggedItem.food_id,
                          loggedItem.food_name,
                          loggedItem.quantity_g,
                          meal.meal_slot as any,
                          {
                            calories: loggedItem.calories,
                            protein: loggedItem.protein,
                            carbohydrates: loggedItem.carbohydrates,
                            fat: loggedItem.fat,
                            fiber: loggedItem.fiber ?? 0,
                          }
                        )
                      }
                      onSwap={(oldFoodId, swap: SwapOption) => {
                        setAiPlan((prev) => {
                          if (!prev) return prev;
                          return {
                            ...prev,
                            meals: prev.meals.map((m) => {
                              if (m.meal_slot !== meal.meal_slot) return m;
                              const nextItems = m.items.map((it) =>
                                it.food_id === oldFoodId
                                  ? {
                                      ...it,
                                      food_id: swap.food_id,
                                      food_name: swap.food_name,
                                      food_category: swap.food_category,
                                      food_region: swap.food_region,
                                      dietary_tag: swap.dietary_tag || it.dietary_tag,
                                      quantity_g: swap.quantity_g,
                                      calories: swap.calories,
                                      protein: swap.protein,
                                      carbohydrates: swap.carbohydrates,
                                      fat: swap.fat,
                                      fiber: swap.fiber ?? null,
                                      reason: swap.reason || "Swapped to macro-similar alternative.",
                                    }
                                  : it
                              );
                              return {
                                ...m,
                                items: nextItems,
                                total_calories: Math.round(nextItems.reduce((s, x) => s + x.calories, 0) * 10) / 10,
                                total_protein: Math.round(nextItems.reduce((s, x) => s + x.protein, 0) * 10) / 10,
                                total_carbohydrates: Math.round(nextItems.reduce((s, x) => s + x.carbohydrates, 0) * 10) / 10,
                                total_fat: Math.round(nextItems.reduce((s, x) => s + x.fat, 0) * 10) / 10,
                              };
                            }),
                          };
                        });
                        flash(`Swapped to ${swap.food_name}`);
                      }}
                    />
                  ))}
                </div>
              );
            })}
        </div>
      )}

      {/* TAB 2: UNIFIED FOOD MENU (4 APIs) */}
      {subTab === "explorer" && (
        <div className="px-4 mt-3">
          <UnifiedFoodMenu onAddToDailyDiet={handleLogFood} />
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

      <p className="mx-4 mt-4 mb-2 text-center text-[10px] text-slate-400">
        Nutrition values are estimates. This is general guidance, not medical advice.
      </p>
    </div>
  );
};
