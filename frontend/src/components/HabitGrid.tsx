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
  { label: "W1", start: 0, end: 7 },
  { label: "W2", start: 7, end: 14 },
  { label: "W3", start: 14, end: 21 },
  { label: "W4", start: 21, end: 28 },
];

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
        <div className="grid grid-cols-[132px_repeat(28,minmax(18px,1fr))] gap-1 mb-1.5 items-center">
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider pl-1">
            Habit
          </div>
          {WEEK_BANDS.map((week) => (
            <div
              key={week.label}
              style={{ gridColumn: "span 7 / span 7" }}
              className="text-center text-[10px] font-bold uppercase tracking-widest py-1 rounded-lg bg-emerald-50 border border-emerald-200/70 text-emerald-700"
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
                className={`text-center text-[10px] font-bold tabular-nums rounded-md ${
                  isToday
                    ? "text-emerald-700 bg-emerald-100 py-0.5"
                    : "text-slate-400"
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
                <span className="text-xs font-semibold text-slate-800 truncate flex items-center gap-1.5">
                  <span>{habit.icon}</span>
                  <span className="truncate">{habit.name}</span>
                </span>
                {habits.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onRemoveHabit(habit.id)}
                    aria-label={`Remove ${habit.name}`}
                    className="text-slate-400 hover:text-rose-500 transition-colors p-0.5 shrink-0"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>

              {habit.days.map((done, dayIdx) => {
                const isToday = dayIdx === activeDayIndex;
                return (
                  <button
                    key={dayIdx}
                    type="button"
                    onClick={() => onToggleCell(habit.id, dayIdx)}
                    aria-label={`${habit.name} day ${dayIdx + 1}: ${done ? "done" : "not done"}`}
                    className={`h-5 w-full rounded-md flex items-center justify-center transition-all border ${
                      done
                        ? "bg-gradient-to-br from-emerald-400 to-green-600 border-emerald-500 text-white shadow-sm"
                        : isToday
                        ? "bg-emerald-50 border-emerald-400 hover:border-emerald-600"
                        : "bg-slate-100 border-slate-200/80 hover:border-emerald-300"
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
