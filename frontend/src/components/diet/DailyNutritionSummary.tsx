import React from "react";
import { Flame } from "lucide-react";

interface DailyNutritionSummaryProps {
  eatenCalories: number;
  targetCalories: number;
  eatenProtein: number;
  targetProtein: number;
  eatenCarbs: number;
  targetCarbs: number;
  eatenFat: number;
  targetFat: number;
}

export const DailyNutritionSummary: React.FC<DailyNutritionSummaryProps> = ({
  eatenCalories,
  targetCalories,
  eatenProtein,
  targetProtein,
  eatenCarbs,
  targetCarbs,
  eatenFat,
  targetFat,
}) => {
  const safeTargetKcal = Math.max(targetCalories, 1);
  const kcalPct = Math.min(100, Math.round((eatenCalories / safeTargetKcal) * 100));
  const remainingKcal = Math.max(0, Math.round(targetCalories - eatenCalories));

  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (kcalPct / 100) * circumference;

  const macroBars = [
    {
      label: "Protein",
      eaten: eatenProtein,
      target: targetProtein,
      gradient: "bg-gradient-to-r from-orange-400 via-orange-500 to-rose-500",
      cardBg: "bg-gradient-to-br from-orange-50 to-rose-50/80 border-orange-200/80",
      text: "text-orange-700",
    },
    {
      label: "Carbs",
      eaten: eatenCarbs,
      target: targetCarbs,
      gradient: "bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500",
      cardBg: "bg-gradient-to-br from-amber-50 to-yellow-50/80 border-amber-200/80",
      text: "text-amber-700",
    },
    {
      label: "Fat",
      eaten: eatenFat,
      target: targetFat,
      gradient: "bg-gradient-to-r from-emerald-400 via-green-500 to-teal-500",
      cardBg: "bg-gradient-to-br from-emerald-50 to-green-50/80 border-emerald-200/80",
      text: "text-emerald-700",
    },
  ];

  return (
    <div className="rounded-3xl bg-white border border-slate-200/90 shadow-sm p-3.5 space-y-3">
      <div className="flex items-center gap-3.5">
        {/* Animated Calorie Ring */}
        <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
          <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96">
            <circle
              cx="48"
              cy="48"
              r={radius}
              stroke="#E2E8F0"
              strokeWidth="8"
              fill="none"
            />
            <circle
              cx="48"
              cy="48"
              r={radius}
              stroke="url(#calRingGrad)"
              strokeWidth="8"
              strokeLinecap="round"
              fill="none"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              className="transition-all duration-500 ease-out"
            />
            <defs>
              <linearGradient id="calRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FB923C" />
                <stop offset="50%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#10B981" />
              </linearGradient>
            </defs>
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <Flame className="w-3.5 h-3.5 text-orange-500 mb-0.5" />
            <span className="text-sm font-extrabold text-slate-900 leading-none">
              {Math.round(eatenCalories)}
            </span>
            <span className="text-[9px] text-slate-400 font-semibold mt-0.5">
              / {targetCalories}
            </span>
          </div>
        </div>

        {/* Calorie Summary + Macro Gradient Cards */}
        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Today&apos;s Nutrition
              </p>
              <p className="text-xs font-extrabold text-slate-900">
                {remainingKcal} kcal left today
              </p>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-700">
              {kcalPct}%
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {macroBars.map((m) => {
              const pct = Math.min(100, Math.round((m.eaten / Math.max(m.target, 1)) * 100));
              return (
                <div
                  key={m.label}
                  className={`rounded-2xl border p-2 ${m.cardBg}`}
                >
                  <p className={`text-[9px] font-bold uppercase ${m.text}`}>{m.label}</p>
                  <p className="text-xs font-extrabold text-slate-900 leading-tight mt-0.5">
                    {Math.round(m.eaten)}g
                  </p>
                  <p className="text-[9px] text-slate-500">/ {m.target}g</p>
                  <div className="h-1.5 rounded-full bg-white/80 overflow-hidden mt-1.5">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ease-out ${m.gradient}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
