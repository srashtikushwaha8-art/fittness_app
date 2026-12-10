import React, { useState } from "react";
import { CheckCircle2, Circle, Plus, Sparkles } from "lucide-react";
import { GlassCard } from "../components/GlassCard";
import { HabitGrid } from "../components/HabitGrid";
import { ProgressRing } from "../components/ProgressRing";
import { WeeklyTrendChart } from "../components/WeeklyTrendChart";
import { DailyTask, Habit, MindsetCheckIn } from "../types";

interface TrackerScreenProps {
  habits: Habit[];
  tasks: DailyTask[];
  mindset: MindsetCheckIn;
  activeDayIndex: number;
  onToggleHabitCell: (habitId: string, dayIndex: number) => void;
  onAddHabit: (name: string) => void;
  onRemoveHabit: (habitId: string) => void;
  onToggleTask: (taskId: string) => void;
  onUpdateMindset: (next: MindsetCheckIn) => void;
}

export const TrackerScreen: React.FC<TrackerScreenProps> = ({
  habits,
  tasks,
  mindset,
  activeDayIndex,
  onToggleHabitCell,
  onAddHabit,
  onRemoveHabit,
  onToggleTask,
  onUpdateMindset,
}) => {
  const [newHabitName, setNewHabitName] = useState("");

  // Daily progress calculation (habits today + daily tasks)
  const completedHabitsToday = habits.filter((h) => h.days[activeDayIndex]).length;
  const completedTasksCount = tasks.filter((t) => t.completed).length;
  const notCompletedTasksCount = tasks.length - completedTasksCount;

  const totalDailyItems = habits.length + tasks.length;
  const totalDailyDone = completedHabitsToday + completedTasksCount;
  const dailyProgressPct =
    totalDailyItems > 0 ? Math.round((totalDailyDone / totalDailyItems) * 100) : 0;

  // Overall monthly progress across all 28 days
  const totalMonthlyCells = habits.length * 28;
  const completedMonthlyCells = habits.reduce(
    (sum, h) => sum + h.days.filter(Boolean).length,
    0
  );
  const monthlyPct =
    totalMonthlyCells > 0 ? Math.round((completedMonthlyCells / totalMonthlyCells) * 100) : 0;

  // Weekly completion rates for line chart
  const weeklyRates = [0, 1, 2, 3].map((weekIdx) => {
    const start = weekIdx * 7;
    const end = start + 7;
    const total = habits.length * 7;
    if (total === 0) return 0;
    const done = habits.reduce(
      (sum, h) => sum + h.days.slice(start, end).filter(Boolean).length,
      0
    );
    return Math.round((done / total) * 100);
  });

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHabitName.trim()) return;
    onAddHabit(newHabitName.trim());
    setNewHabitName("");
  };

  return (
    <div className="flex flex-col gap-3.5 px-4 pt-2 pb-4">
      {/* Emerald Hero Summary Card (matching Page 3 Overview) */}
      <div className="rounded-3xl bg-gradient-to-br from-emerald-600 via-emerald-500 to-green-600 text-white p-4 shadow-md space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] uppercase tracking-widest text-emerald-100 font-bold">
              Day {activeDayIndex + 1} of 28
            </p>
            <h1 className="text-lg font-extrabold leading-tight">Habit Tracker</h1>
            <p className="text-[11px] text-emerald-50/90 mt-0.5">
              {monthlyPct}% monthly completion across {habits.length} habits
            </p>
          </div>
          <div className="shrink-0 bg-white/15 backdrop-blur-sm rounded-2xl p-1.5">
            <ProgressRing percentage={dailyProgressPct} size={74} strokeWidth={7} label="Daily" />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-2xl bg-white/15 backdrop-blur-sm px-2.5 py-2 text-center">
            <p className="text-[10px] text-emerald-100 font-semibold">Habits</p>
            <p className="text-base font-extrabold mt-0.5 tabular-nums">{habits.length}</p>
          </div>
          <div className="rounded-2xl bg-white/15 backdrop-blur-sm px-2.5 py-2 text-center">
            <p className="text-[10px] text-emerald-100 font-semibold">Done Today</p>
            <p className="text-base font-extrabold mt-0.5 tabular-nums">
              {completedHabitsToday}/{habits.length}
            </p>
          </div>
          <div className="rounded-2xl bg-white/15 backdrop-blur-sm px-2.5 py-2 text-center">
            <p className="text-[10px] text-emerald-100 font-semibold">Month</p>
            <p className="text-base font-extrabold mt-0.5 tabular-nums">{monthlyPct}%</p>
          </div>
        </div>
      </div>

      {/* Monthly Habit Sheet */}
      <GlassCard className="p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-slate-900">Monthly Habit Sheet</h2>
          <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-700">
            Tap any cell
          </span>
        </div>

        <HabitGrid
          habits={habits}
          activeDayIndex={activeDayIndex}
          onToggleCell={onToggleHabitCell}
          onRemoveHabit={onRemoveHabit}
        />

        {/* Add Habit Inline Form */}
        <form onSubmit={handleAddSubmit} className="flex gap-2 pt-2 border-t border-slate-100">
          <input
            type="text"
            value={newHabitName}
            onChange={(e) => setNewHabitName(e.target.value)}
            placeholder="Add new habit (e.g. Creatine, Reading)..."
            maxLength={24}
            className="flex-1 rounded-full inset-field px-4 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-emerald-500"
          />
          <button
            type="submit"
            aria-label="Add habit"
            className="px-4 py-2 rounded-full bg-emerald-600 text-white font-bold text-xs inline-flex items-center gap-1 hover:bg-emerald-700 transition-all shrink-0"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Add</span>
          </button>
        </form>
      </GlassCard>

      {/* Daily Task Checklist */}
      <GlassCard className="p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-slate-900">Daily Task Checklist</h2>
          <div className="flex items-center gap-2 text-[11px] font-bold">
            <span className="text-emerald-600">{completedTasksCount} Done</span>
            <span className="text-slate-300">•</span>
            <span className="text-slate-500">{notCompletedTasksCount} Left</span>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          {tasks.map((task) => (
            <button
              key={task.id}
              type="button"
              onClick={() => onToggleTask(task.id)}
              className={`w-full flex items-center gap-3 p-3 rounded-2xl text-left transition-all border ${
                task.completed
                  ? "bg-emerald-50/80 border-emerald-200 text-slate-700"
                  : "inset-field text-slate-800 hover:border-emerald-300"
              }`}
            >
              {task.completed ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <Circle className="w-4 h-4 text-slate-400 shrink-0" />
              )}
              <span className={`text-xs font-semibold ${task.completed ? "line-through text-slate-400" : ""}`}>
                {task.title}
              </span>
            </button>
          ))}
        </div>
      </GlassCard>

      {/* Mindset Check-In Card (Energy, Focus, Motivation 1-5) */}
      <GlassCard className="p-4 flex flex-col gap-3.5">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-emerald-600" />
          <h2 className="text-sm font-extrabold text-slate-900">Mindset Check-In</h2>
        </div>

        {(
          [
            { key: "energy", label: "Energy", activeBg: "bg-emerald-600 text-white" },
            { key: "focus", label: "Focus", activeBg: "bg-teal-600 text-white" },
            { key: "motivation", label: "Motivation", activeBg: "bg-green-600 text-white" },
          ] as const
        ).map((item) => (
          <div key={item.key} className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-700 w-20">{item.label}</span>
            <div className="flex items-center gap-1.5 flex-1 justify-end">
              {[1, 2, 3, 4, 5].map((score) => {
                const selected = mindset[item.key] === score;
                return (
                  <button
                    key={score}
                    type="button"
                    onClick={() => onUpdateMindset({ ...mindset, [item.key]: score })}
                    className={`w-9 h-8 rounded-xl text-xs font-bold transition-all border ${
                      selected
                        ? `${item.activeBg} border-transparent shadow-sm`
                        : "inset-field text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    {score}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </GlassCard>

      {/* Dark Emerald Weekly Analysis Trends Card (matching Page 3 Weight Trend) */}
      <div className="rounded-3xl bg-gradient-to-b from-[#071510] via-[#091E16] to-[#040D0A] text-white p-4 border border-emerald-950 shadow-lg flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-extrabold text-white">Weekly Analysis Trends</h2>
            <p className="text-[10px] text-slate-400">Habits, Energy &amp; Motivation (W1–W4)</p>
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-[10px] font-bold text-emerald-300">
            {monthlyPct}% Avg
          </span>
        </div>
        <WeeklyTrendChart
          habitRates={weeklyRates}
          energyScore={mindset.energy}
          motivationScore={mindset.motivation}
        />
      </div>
    </div>
  );
};
