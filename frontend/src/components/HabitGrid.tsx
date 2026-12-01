import React from "react";
import { Check, Trash2 } from "lucide-react";
import { Habit } from "../types";

interface HabitGridProps {
  habits: Habit[];
  activeDayIndex: number;
  onToggleCell: (habitId: string, dayIndex: number) => void;
  onRemoveHabit: (habitId: string) => void;
}

const WEEK_BANDS = [
  { label: "W1", start: 0, end: 7, bg: "bg-indigo-500", border: "border-indigo-400", headerText: "text-indigo-700" },
  { label: "W2", start: 7, end: 14, bg: "bg-pink-500", border: "border-pink-400", headerText: "text-pink-700" },
  { label: "W3", start: 14, end: 21, bg: "bg-amber-500", border: "border-amber-400", headerText: "text-amber-700" },
  { label: "W4", start: 21, end: 28, bg: "bg-emerald-500", border: "border-emerald-400", headerText: "text-emerald-700" },
];

function getWeekStyle(dayIdx: number) {
  return WEEK_BANDS[Math.floor(dayIdx / 7)] || WEEK_BANDS[3];
}

export const HabitGrid: React.FC<HabitGridProps> = ({
  habits,
  activeDayIndex,
  onToggleCell,
  onRemoveHabit,
}) => {
  return (
    <div className="overflow-x-auto no-scrollbar pb-1">
      <div className="min-w-[680px]">
        {/* Week Band Header */}
        <div className="grid grid-cols-[132px_repeat(28,minmax(18px,1fr))] gap-1 mb-1 items-center">
          <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider pl-1">
            Habit
          </div>
          {WEEK_BANDS.map((week) => (
            <div
              key={week.label}
              style={{ gridColumn: "span 7 / span 7" }}
              className={`text-center text-[10px] font-bold uppercase tracking-widest py-1 rounded-md bg-white/[0.03] ${week.headerText}`}
            >
              {week.label}
            </div>
          ))}
        </div>

        {/* Day Numbers Row */}
        <div className="grid grid-cols-[132px_repeat(28,minmax(18px,1fr))] gap-1 mb-2 items-center">
          <div />
          {Array.from({ length: 28 }, (_, idx) => {
            const isToday = idx === activeDayIndex;
            return (
              <div
                key={idx}
                className={`text-center text-[10px] font-semibold tabular-nums rounded ${
                  isToday ? "text-emerald-400 bg-emerald-500/15 py-0.5" : "text-slate-500"
                }`}
              >
                {idx + 1}
              </div>
            );
          })}
        </div>

        {/* Habits Rows */}
        <div className="flex flex-col gap-1.5">
          {habits.map((habit) => (
            <div
              key={habit.id}
              className="grid grid-cols-[132px_repeat(28,minmax(18px,1fr))] gap-1 items-center"
            >
              <div className="flex items-center justify-between gap-1 pr-2 min-w-0">
                <span className="text-xs font-medium text-slate-800 truncate flex items-center gap-1.5">
                  <span>{habit.icon}</span>
                  <span className="truncate">{habit.name}</span>
                </span>
                {habits.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onRemoveHabit(habit.id)}
                    aria-label={`Remove ${habit.name}`}
                    className="text-slate-600 hover:text-rose-400 transition-colors p-0.5 shrink-0"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>

              {habit.days.map((done, dayIdx) => {
                const band = getWeekStyle(dayIdx);
                const isToday = dayIdx === activeDayIndex;
                return (
                  <button
                    key={dayIdx}
                    type="button"
                    onClick={() => onToggleCell(habit.id, dayIdx)}
                    aria-label={`${habit.name} day ${dayIdx + 1}: ${done ? "done" : "not done"}`}
                    className={`h-5 w-full rounded-[5px] flex items-center justify-center transition-all border ${
                      done
                        ? `${band.bg} ${band.border} text-slate-950 shadow-sm`
                        : `bg-[#0F131C] ${
                            isToday ? "border-emerald-500/50" : "border-white/[0.06]"
                          } hover:border-white/25`
                    }`}
                  >
                    {done && <Check className="w-3 h-3 stroke-[3]" />}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
