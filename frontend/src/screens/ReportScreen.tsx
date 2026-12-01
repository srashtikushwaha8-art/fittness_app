import React, { useEffect, useState } from "react";
import { Flame, Trophy, Zap, Clock, TrendingUp } from "lucide-react";
import { GlassCard } from "../components/GlassCard";
import { apiGetAnalysis, BackendAnalysis } from "../services/api";
import { TrackerScreen } from "./TrackerScreen";
import { DailyTask, Habit, MindsetCheckIn } from "../types";

export interface ReportScreenProps {
  habits: Habit[];
  tasks: DailyTask[];
  mindset: MindsetCheckIn;
  activeDayIndex: number;
  weightLogs?: Array<{ day: string; kg: number }>;
  onAddWeightLog?: (kg: number) => void;
  onToggleHabitCell: (habitId: string, dayIndex: number) => void;
  onAddHabit: (name: string) => void;
  onRemoveHabit: (habitId: string) => void;
  onToggleTask: (taskId: string) => void;
  onUpdateMindset: (next: MindsetCheckIn) => void;
}

const DAYS = ["S", "M", "T", "W", "T", "F", "S"];
const TODAY_IDX = 4;
const WEEK_DATES = [22, 23, 24, 25, 26, 27, 28];

const WEIGHT_DATA = [
  { day: "23", kg: 74.5 },
  { day: "24", kg: 74.2 },
  { day: "25", kg: 73.8 },
  { day: "26", kg: 73.6 },
  { day: "27", kg: 73.4 },
  { day: "28", kg: 73.1 },
  { day: "29", kg: 72.9 },
];

function BMIGauge({ bmi }: { bmi: number }) {
  const zones = [
    { label: "< 18.5", color: "#3B82F6", width: 14 },
    { label: "18.5–25", color: "#14B8A6", width: 22 },
    { label: "25–30", color: "#FACC15", width: 17 },
    { label: "30–35", color: "#FB923C", width: 17 },
    { label: "> 35", color: "#EF4444", width: 15 },
  ];
  const pct = Math.min(100, Math.max(0, ((bmi - 15) / 25) * 100));
  return (
    <div className="mt-3">
      <div className="relative h-3.5 rounded-full overflow-hidden flex">
        {zones.map((z) => (
          <div key={z.label} style={{ width: `${z.width}%`, background: z.color }} />
        ))}
        <div
          className="absolute top-0 bottom-0 w-1.5 bg-slate-900 rounded-full shadow transition-all duration-500"
          style={{ left: `calc(${pct}% - 3px)` }}
        />
      </div>
      <div className="flex justify-between mt-1.5 text-[10px] text-slate-400 font-medium">
        <span>15</span><span>16</span><span>18.5</span><span>25</span><span>30</span><span>35</span><span>40</span>
      </div>
    </div>
  );
}

function WeightChart({ data }: { data: { day: string; kg: number }[] }) {
  const max = Math.max(...data.map((d) => d.kg));
  const min = Math.min(...data.map((d) => d.kg));
  const range = max - min || 1;
  const W = 280, H = 100, padX = 20, padY = 12;
  const xs = data.map((_, i) => padX + (i / (data.length - 1)) * (W - padX * 2));
  const ys = data.map((d) => padY + ((max - d.kg) / range) * (H - padY * 2 - 12));
  const polyline = xs.map((x, i) => `${x},${ys[i]}`).join(" ");
  const areaPath =
    `M${xs[0]},${ys[0]} ` +
    xs.slice(1).map((x, i) => `L${x},${ys[i + 1]}`).join(" ") +
    ` L${xs[xs.length - 1]},${H - 12} L${xs[0]},${H - 12} Z`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-24 mt-2">
      <defs>
        <linearGradient id="wGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2563EB" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#2563EB" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0, 1, 2, 3].map((i) => (
        <line
          key={i}
          x1={padX}
          x2={W - padX}
          y1={padY + (i / 3) * (H - padY * 2 - 12)}
          y2={padY + (i / 3) * (H - padY * 2 - 12)}
          stroke="#E2E8F0"
          strokeWidth="1"
        />
      ))}
      <path d={areaPath} fill="url(#wGrad)" />
      <polyline points={polyline} fill="none" stroke="#2563EB" strokeWidth="2.5" strokeLinejoin="round" />
      {xs.map((x, i) => (
        <circle key={i} cx={x} cy={ys[i]} r="3.5" fill="#2563EB" stroke="#FFFFFF" strokeWidth="1.5" />
      ))}
      {data.map((d, i) => (
        <text key={i} x={xs[i]} y={H - 2} textAnchor="middle" fontSize="9" fill="#94A3B8">
          {d.day}
        </text>
      ))}
    </svg>
  );
}

export const ReportScreen: React.FC<ReportScreenProps> = ({
  habits,
  tasks,
  mindset,
  activeDayIndex,
  weightLogs,
  onAddWeightLog,
  onToggleHabitCell,
  onAddHabit,
  onRemoveHabit,
  onToggleTask,
  onUpdateMindset,
}) => {
  const [subTab, setSubTab] = useState<"overview" | "habits">("overview");
  const activeSeries = weightLogs && weightLogs.length > 0 ? weightLogs : WEIGHT_DATA;
  const latestKg = activeSeries[activeSeries.length - 1].kg;
  const [weightLog, setWeightLog] = useState(latestKg);
  const [showLogInput, setShowLogInput] = useState(false);
  const [inputWeight, setInputWeight] = useState(String(latestKg));
  const [bmi, setBmi] = useState(22.8);
  const [heightCm, setHeightCm] = useState(180);
  const [editHeight, setEditHeight] = useState(false);
  const [inputHeight, setInputHeight] = useState("180");
  const [analysis, setAnalysis] = useState<BackendAnalysis | null>(null);

  useEffect(() => {
    setWeightLog(latestKg);
    setInputWeight(String(latestKg));
  }, [latestKg]);

  useEffect(() => {
    apiGetAnalysis()
      .then((data) => {
        setAnalysis(data);
        if (data.bmi) setBmi(data.bmi);
      })
      .catch(() => {
        // Fallback to local state when browsing without session cookie
      });
  }, []);

  const heaviest = Math.max(...activeSeries.map((d) => d.kg));
  const lightest = Math.min(...activeSeries.map((d) => d.kg));

  return (
    <div className="flex flex-col h-full overflow-y-auto no-scrollbar pb-8 bg-[#F5F7FA]">
      {/* Header */}
      <div className="px-4 pt-5 pb-2 flex items-center justify-between">
        <h1 className="text-xl font-extrabold tracking-tight text-slate-900">REPORT</h1>
        <div className="flex items-center gap-1 bg-slate-200/70 p-1 rounded-full">
          <button
            type="button"
            onClick={() => setSubTab("overview")}
            className={`px-3 py-1 rounded-full text-xs font-semibold transition-all ${
              subTab === "overview" ? "bg-white text-blue-600 shadow-sm" : "text-slate-600"
            }`}
          >
            Overview
          </button>
          <button
            type="button"
            onClick={() => setSubTab("habits")}
            className={`px-3 py-1 rounded-full text-xs font-semibold transition-all ${
              subTab === "habits" ? "bg-white text-blue-600 shadow-sm" : "text-slate-600"
            }`}
          >
            Habit Tracker
          </button>
        </div>
      </div>

      {subTab === "habits" ? (
        <TrackerScreen
          habits={habits}
          tasks={tasks}
          mindset={mindset}
          activeDayIndex={activeDayIndex}
          onToggleHabitCell={onToggleHabitCell}
          onAddHabit={onAddHabit}
          onRemoveHabit={onRemoveHabit}
          onToggleTask={onToggleTask}
          onUpdateMindset={onUpdateMindset}
        />
      ) : (
        <>
          {/* Top Stats matching Screenshot 3 */}
          <div className="px-4 mt-2">
            <GlassCard className="p-4">
              <div className="grid grid-cols-3 divide-x divide-slate-100">
                {[
                  { icon: <Trophy className="w-5 h-5 text-blue-600" />, value: "12", label: "Workout" },
                  { icon: <Zap className="w-5 h-5 text-orange-500" />, value: "3,840", label: "Kcal" },
                  { icon: <Clock className="w-5 h-5 text-sky-500" />, value: "360", label: "Minute" },
                ].map((s) => (
                  <div key={s.label} className="flex flex-col items-center gap-1 px-2">
                    {s.icon}
                    <span className="text-xl font-extrabold text-slate-900 mt-0.5">{s.value}</span>
                    <span className="text-xs text-slate-500">{s.label}</span>
                  </div>
                ))}
              </div>
            </GlassCard>
          </div>

          {/* History / Week Calendar */}
          <div className="px-4 mt-3.5">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-bold text-slate-900">History</h2>
              <button
                type="button"
                onClick={() => setSubTab("habits")}
                className="text-xs text-blue-600 font-semibold"
              >
                All records
              </button>
            </div>
            <GlassCard className="p-4">
              <div className="grid grid-cols-7 gap-1">
                {DAYS.map((d, i) => (
                  <div key={i} className="flex flex-col items-center gap-1.5">
                    <span className="text-[10px] text-slate-400 font-medium">{d}</span>
                    <div
                      className={`w-9 h-9 flex items-center justify-center rounded-full text-sm font-semibold transition-all ${
                        i === TODAY_IDX
                          ? "border-2 border-blue-600 text-blue-600 bg-blue-50"
                          : i < TODAY_IDX
                          ? "text-slate-900"
                          : "text-slate-400"
                      }`}
                    >
                      {WEEK_DATES[i]}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-2">
                <Flame className="w-4 h-4 text-red-500 fill-red-500" />
                <span className="text-xs text-slate-600 font-medium">Day Streak</span>
                <span className="text-sm font-bold text-slate-900 ml-1">12</span>
              </div>
            </GlassCard>
          </div>

          {/* Weight Section */}
          <div className="px-4 mt-4">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-bold text-slate-900">Weight</h2>
              <button
                type="button"
                onClick={() => setShowLogInput(!showLogInput)}
                className="px-4 py-1 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-full transition-all"
              >
                Log
              </button>
            </div>
            <GlassCard className="p-4">
              {showLogInput && (
                <div className="flex gap-2 mb-3">
                  <input
                    type="number"
                    value={inputWeight}
                    onChange={(e) => setInputWeight(e.target.value)}
                    className="flex-1 inset-field rounded-xl px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500"
                    placeholder="Enter weight (kg)"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const v = parseFloat(inputWeight);
                      if (!isNaN(v)) {
                        setWeightLog(v);
                        setBmi(parseFloat((v / ((heightCm / 100) ** 2)).toFixed(1)));
                        onAddWeightLog?.(v);
                      }
                      setShowLogInput(false);
                    }}
                    className="px-4 py-2 bg-blue-600 text-white text-xs font-bold rounded-xl"
                  >
                    Save
                  </button>
                </div>
              )}

              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs text-slate-500">Current</p>
                  <p className="text-2xl font-extrabold text-slate-900 mt-0.5">
                    {weightLog} <span className="text-sm font-medium text-slate-400">kg</span>
                  </p>
                </div>
                <div className="text-right text-xs text-slate-500 space-y-1">
                  <div>
                    Heaviest <span className="text-slate-900 font-semibold ml-1">{heaviest} kg</span>
                  </div>
                  <div>
                    Lightest <span className="text-slate-900 font-semibold ml-1">{lightest} kg</span>
                  </div>
                </div>
              </div>

              <WeightChart data={activeSeries} />
            </GlassCard>
          </div>

          {/* BMI Section */}
          <div className="px-4 mt-4">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-bold text-slate-900">BMI</h2>
              <button
                type="button"
                onClick={() => setEditHeight(!editHeight)}
                className="px-4 py-1 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-full transition-all"
              >
                Edit
              </button>
            </div>
            <GlassCard className="p-4">
              <p className="text-2xl font-extrabold text-slate-900">{bmi}</p>
              <p className="text-xs text-emerald-600 font-semibold mt-0.5">
                {analysis?.bmi_category || "Normal weight"}
                {analysis ? ` • Target: ${analysis.target_kcal} kcal/day` : ""}
              </p>
              <BMIGauge bmi={bmi} />

              <div className="flex items-center justify-between mt-4 pt-3 border-t border-slate-100">
                <div>
                  <span className="text-xs text-slate-500">Height</span>
                  {editHeight ? (
                    <div className="flex gap-2 mt-1.5">
                      <input
                        type="number"
                        value={inputHeight}
                        onChange={(e) => setInputHeight(e.target.value)}
                        className="w-24 inset-field rounded-xl px-3 py-1.5 text-sm text-slate-900 outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const h = parseInt(inputHeight) || heightCm;
                          setHeightCm(h);
                          setBmi(parseFloat((weightLog / ((h / 100) ** 2)).toFixed(1)));
                          setEditHeight(false);
                        }}
                        className="px-3 py-1.5 bg-blue-600 text-white text-xs font-bold rounded-xl"
                      >
                        Save
                      </button>
                    </div>
                  ) : (
                    <p className="text-base font-bold text-slate-900 mt-0.5">
                      {heightCm} <span className="text-xs font-medium text-slate-400">cm</span>
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setEditHeight(!editHeight)}
                  className="text-xs text-slate-500 flex items-center gap-1 hover:text-blue-600"
                >
                  <TrendingUp className="w-3.5 h-3.5" /> Edit
                </button>
              </div>
            </GlassCard>
          </div>
        </>
      )}
    </div>
  );
};
