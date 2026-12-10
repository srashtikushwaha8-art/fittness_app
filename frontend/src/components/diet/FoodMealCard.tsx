import React from "react";
import { ArrowLeftRight, Plus, Sparkles } from "lucide-react";
import { inferFoodImageCategory, SmartImage } from "../SmartImage";

export interface SwapOption {
  food_id: string;
  food_name: string;
  food_category: string;
  food_region: string;
  dietary_tag?: string | null;
  quantity_g: number;
  calories: number;
  protein: number;
  carbohydrates: number;
  fat: number;
  fiber?: number | null;
  kcal_diff: number;
  reason?: string;
}

export interface RecommendedFoodItem {
  food_id: string;
  food_name: string;
  food_category: string;
  food_region: string;
  dietary_tag?: string | null;
  quantity_g: number;
  calories: number;
  protein: number;
  carbohydrates: number;
  fat: number;
  fiber?: number | null;
  reason: string;
  swaps?: SwapOption[];
}

interface FoodMealCardProps {
  item: RecommendedFoodItem;
  onLog: (item: RecommendedFoodItem) => void;
  onSwap?: (oldFoodId: string, swap: SwapOption) => void;
}

export const FoodMealCard: React.FC<FoodMealCardProps> = ({ item, onLog, onSwap }) => {
  const imgCategory = inferFoodImageCategory(item.food_category, item.food_name);

  return (
    <div className="rounded-3xl bg-white border border-slate-200/90 shadow-sm overflow-hidden transition-all duration-200 hover:shadow-md">
      {/* Large Rounded Photo Header with Dark Contrast Overlay */}
      <div className="relative h-36 w-full overflow-hidden bg-slate-100">
        <SmartImage
          itemId={`food-${item.food_id}`}
          name={item.food_name}
          category={imgCategory}
          alt={item.food_name}
          className="w-full h-full"
        />

        {/* Dark gradient overlay for crisp text contrast */}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent" />

        {/* Top chips: Cuisine & Portion */}
        <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="px-2.5 py-0.5 rounded-full bg-slate-950/75 backdrop-blur-sm text-white text-[10px] font-bold">
              {item.food_region}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-white/90 text-slate-800 text-[10px] font-bold">
              {item.quantity_g} g
            </span>
          </div>

          <button
            type="button"
            onClick={() => onLog(item)}
            className="px-3.5 py-1.5 rounded-full bg-gradient-to-r from-emerald-500 to-green-600 text-white text-[11px] font-extrabold shadow-md hover:from-emerald-600 hover:to-green-700 active:scale-95 transition-all flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Log
          </button>
        </div>

        {/* Bottom food title overlay */}
        <div className="absolute bottom-2.5 left-3 right-3">
          <h4 className="text-sm font-extrabold text-white leading-snug line-clamp-2 drop-shadow">
            {item.food_name}
          </h4>
        </div>
      </div>

      {/* Macro Chips & Reason */}
      <div className="p-3 space-y-2.5">
        <div className="flex flex-wrap gap-1.5">
          <span className="px-2.5 py-1 rounded-full bg-slate-900 text-white text-[10px] font-bold">
            {item.calories} kcal
          </span>
          <span className="px-2.5 py-1 rounded-full bg-gradient-to-r from-orange-100 to-rose-100 border border-orange-200 text-orange-800 text-[10px] font-bold">
            P: {item.protein}g
          </span>
          <span className="px-2.5 py-1 rounded-full bg-gradient-to-r from-amber-100 to-yellow-100 border border-amber-200 text-amber-800 text-[10px] font-bold">
            C: {item.carbohydrates}g
          </span>
          <span className="px-2.5 py-1 rounded-full bg-gradient-to-r from-emerald-100 to-green-100 border border-emerald-200 text-emerald-800 text-[10px] font-bold">
            F: {item.fat}g
          </span>
          {item.fiber !== null && item.fiber !== undefined && (
            <span className="px-2.5 py-1 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-[10px] font-bold">
              Fiber: {item.fiber}g
            </span>
          )}
        </div>

        <p className="text-[11px] text-slate-600 flex items-start gap-1.5 leading-relaxed">
          <Sparkles className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
          <span>{item.reason}</span>
        </p>

        {/* Swap Row (from Reference 1) */}
        {item.swaps && item.swaps.length > 0 && onSwap && (
          <div className="pt-2 border-t border-slate-100">
            <p className="text-[10px] font-bold text-slate-500 flex items-center gap-1 mb-1.5">
              <ArrowLeftRight className="w-3 h-3 text-slate-400" />
              Not in the mood? Swap for:
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {item.swaps.slice(0, 3).map((sw) => {
                const swCategory = inferFoodImageCategory(sw.food_category, sw.food_name);
                return (
                  <button
                    key={sw.food_id}
                    type="button"
                    onClick={() => onSwap(item.food_id, sw)}
                    className="flex flex-col items-center text-center p-1.5 rounded-2xl bg-slate-50 hover:bg-emerald-50/70 border border-slate-200/80 hover:border-emerald-300 transition-all active:scale-95"
                  >
                    <div className="w-9 h-9 rounded-full overflow-hidden border border-white shadow-sm mb-1 bg-slate-200 shrink-0">
                      <SmartImage
                        itemId={`food-${sw.food_id}`}
                        name={sw.food_name}
                        category={swCategory}
                        alt={sw.food_name}
                        className="w-full h-full"
                      />
                    </div>
                    <span className="text-[10px] font-bold text-slate-800 line-clamp-1 w-full">
                      {sw.food_name}
                    </span>
                    <span className="text-[9px] font-semibold text-slate-500">
                      {sw.kcal_diff >= 0 ? `+${sw.kcal_diff}` : sw.kcal_diff} kcal
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
