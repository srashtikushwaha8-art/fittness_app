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
    <div className="flex flex-col gap-5 px-4 pt-5 pb-4">
      <header className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold text-blue-600 uppercase tracking-wider">
            Day {activeDayIndex + 1} of 28
          </p>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900">Habit Tracker</h1>
        </div>
        <span className="px-3 py-1 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-700">
          {monthlyPct}% Month
        </span>
      </header>

      {/* Top Summary Row + Daily Progress Ring (Ref D) */}
      <GlassCard glow className="p-4 flex items-center justify-between gap-4">
        <div className="flex-1 min-w-0 flex flex-col gap-2.5">
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl inset-field p-2.5">
              <div className="text-[11px] text-slate-500">Habits</div>
              <div className="text-lg font-bold text-slate-900 tabular-nums">{habits.length}</div>
            </div>
            <div className="rounded-xl inset-field p-2.5">
              <div className="text-[11px] text-slate-500">Done Today</div>
              <div className="text-lg font-bold text-blue-600 tabular-nums">
                {completedHabitsToday}/{habits.length}
              </div>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px] font-medium">
              <span className="text-slate-500">Monthly Overall</span>
              <span className="text-blue-600 font-semibold tabular-nums">{monthlyPct}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-blue-600 transition-all duration-300"
                style={{ width: `${monthlyPct}%` }}
              />
            </div>
          </div>
        </div>

        <ProgressRing percentage={dailyProgressPct} size={96} strokeWidth={8} label="Daily" />
      </GlassCard>

      {/* Monthly Habit Grid with 4 Weekly Color Bands (Ref D) */}
      <GlassCard className="p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">Monthly Habit Sheet</h2>
          <span className="text-[11px] text-slate-400">Tap any cell</span>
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
            className="flex-1 rounded-full inset-field px-4 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-500"
          />
          <button
            type="submit"
            aria-label="Add habit"
            className="px-4 py-2 rounded-full bg-blue-600 text-white font-semibold text-xs inline-flex items-center gap-1 hover:bg-blue-700 transition-all shrink-0"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Add</span>
          </button>
        </form>
      </GlassCard>

      {/* Daily Task Checklist */}
      <GlassCard className="p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">Daily Task Checklist</h2>
          <div className="flex items-center gap-2 text-[11px] font-medium">
            <span className="text-emerald-600 font-semibold">{completedTasksCount} Done</span>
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
                  ? "bg-blue-50/70 border-blue-200 text-slate-700"
                  : "inset-field text-slate-800 hover:border-slate-300"
              }`}
            >
              {task.completed ? (
                <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
              ) : (
                <Circle className="w-4 h-4 text-slate-400 shrink-0" />
              )}
              <span className={`text-xs font-medium ${task.completed ? "line-through text-slate-400" : ""}`}>
                {task.title}
              </span>
            </button>
          ))}
        </div>
      </GlassCard>

      {/* Mindset Check-In Card (Energy, Focus, Motivation 1-5) */}
      <GlassCard className="p-4 flex flex-col gap-3.5">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-amber-500" />
          <h2 className="text-sm font-bold text-slate-900">Mindset Check-In</h2>
        </div>

        {(
          [
            { key: "energy", label: "Energy", activeBg: "bg-indigo-600 text-white" },
            { key: "focus", label: "Focus", activeBg: "bg-blue-600 text-white" },
            { key: "motivation", label: "Motivation", activeBg: "bg-pink-600 text-white" },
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

      {/* Weekly Analysis Line Chart */}
      <GlassCard className="p-4 flex flex-col gap-3">
        <h2 className="text-sm font-bold text-slate-900">Weekly Analysis Trends</h2>
        <WeeklyTrendChart
          habitRates={weeklyRates}
          energyScore={mindset.energy}
          motivationScore={mindset.motivation}
        />
      </GlassCard>
    </div>
  );
};
