import React, { useEffect, useMemo, useState } from "react";
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
  Flame,
  TrendingDown,
  TrendingUp,
  Trophy,
  Zap,
} from "lucide-react";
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

const CAL_HEADERS = ["M", "T", "W", "T", "F", "S", "S"];

const DEFAULT_WEIGHT_DATA = [
  { day: "23", kg: 74.5 },
  { day: "24", kg: 74.2 },
  { day: "25", kg: 73.8 },
  { day: "26", kg: 73.6 },
  { day: "27", kg: 73.4 },
  { day: "28", kg: 73.1 },
  { day: "29", kg: 72.9 },
];

function getBmiCategoryMeta(bmi: number) {
  if (bmi < 18.5) return { label: "Under Weight", color: "text-sky-600", bg: "bg-sky-50 border-sky-200" };
  if (bmi < 25) return { label: "Normal Weight", color: "text-emerald-600", bg: "bg-emerald-50 border-emerald-200" };
  if (bmi < 30) return { label: "Over weight", color: "text-amber-600", bg: "bg-amber-50 border-amber-200" };
  if (bmi < 35) return { label: "Obese", color: "text-orange-600", bg: "bg-orange-50 border-orange-200" };
  return { label: "Extremely Obese", color: "text-red-600", bg: "bg-red-50 border-red-200" };
}

/**
 * Semi-circular 5-zone BMI Meter with rotating black needle (matching Reference 2)
 */
function SemiCircularBMIGauge({ bmi }: { bmi: number }) {
  const cx = 160;
  const cy = 152;
  const outerR = 114;
  const innerR = 78;

  const segments = [
    { label: "Under", sub: "Weight", range: "<18.5", color: "#0EA5E9", startDeg: 180, endDeg: 146 },
    { label: "Normal", sub: "Weight", range: "18.5-24.9", color: "#22C55E", startDeg: 143, endDeg: 109 },
    { label: "Over", sub: "weight", range: "25-29.9", color: "#EAB308", startDeg: 106, endDeg: 74 },
    { label: "Obese", sub: "", range: "30-34.9", color: "#F97316", startDeg: 71, endDeg: 37 },
    { label: "Extremely", sub: "Obese", range: ">35.0", color: "#EF4444", startDeg: 34, endDeg: 0 },
  ];

  const polar = (r: number, deg: number) => {
    const rad = (deg * Math.PI) / 180;
    return { x: cx + r * Math.cos(rad), y: cy - r * Math.sin(rad) };
  };

  const arcSector = (rOut: number, rIn: number, startDeg: number, endDeg: number) => {
    const p1 = polar(rOut, startDeg);
    const p2 = polar(rOut, endDeg);
    const p3 = polar(rIn, endDeg);
    const p4 = polar(rIn, startDeg);
    return `M ${p1.x} ${p1.y} A ${rOut} ${rOut} 0 0 1 ${p2.x} ${p2.y} L ${p3.x} ${p3.y} A ${rIn} ${rIn} 0 0 0 ${p4.x} ${p4.y} Z`;
  };

  // Map BMI (14 .. 40) to angle (180° .. 0°)
  const clampedBmi = Math.min(40, Math.max(14, bmi));
  let needleDeg = 126;
  if (clampedBmi < 18.5) {
    needleDeg = 180 - ((clampedBmi - 14) / 4.5) * 34;
  } else if (clampedBmi < 25) {
    needleDeg = 143 - ((clampedBmi - 18.5) / 6.5) * 34;
  } else if (clampedBmi < 30) {
    needleDeg = 106 - ((clampedBmi - 25) / 5) * 32;
  } else if (clampedBmi < 35) {
    needleDeg = 71 - ((clampedBmi - 30) / 5) * 34;
  } else {
    needleDeg = 34 - ((clampedBmi - 35) / 5) * 34;
  }

  // Needle SVG points right (0°) by default, rotate by -needleDeg around (cx, cy)
  const tip = polar(90, needleDeg);
  const baseL = polar(7, needleDeg + 90);
  const baseR = polar(7, needleDeg - 90);

  return (
    <div className="flex flex-col items-center">
      <p className="text-xs font-extrabold tracking-[0.14em] text-sky-600 uppercase mb-1">
        BODY MASS INDEX
      </p>
      <svg viewBox="0 0 320 175" className="w-full max-w-[320px]">
        {segments.map((seg) => {
          const midDeg = (seg.startDeg + seg.endDeg) / 2;
          const labelPos = polar(98, midDeg);
          const rangePos = polar(64, midDeg);
          return (
            <g key={seg.range}>
              <path
                d={arcSector(outerR, innerR, seg.startDeg, seg.endDeg)}
                fill={seg.color}
                stroke="#FFFFFF"
                strokeWidth="2"
              />
              {/* Inner range pill */}
              <path
                d={arcSector(73, 55, seg.startDeg - 1, seg.endDeg + 1)}
                fill={seg.color}
                opacity="0.92"
              />
              <text
                x={labelPos.x}
                y={seg.sub ? labelPos.y - 3 : labelPos.y + 3}
                textAnchor="middle"
                fontSize="8.5"
                fontWeight="700"
                fill="#0F172A"
              >
                {seg.label}
                {seg.sub && (
                  <tspan x={labelPos.x} dy="9.5">
                    {seg.sub}
                  </tspan>
                )}
              </text>
              <text
                x={rangePos.x}
                y={rangePos.y + 3}
                textAnchor="middle"
                fontSize="7.5"
                fontWeight="700"
                fill="#0F172A"
              >
                {seg.range}
              </text>
            </g>
          );
        })}

        {/* Black Dial Needle */}
        <polygon
          points={`${baseL.x},${baseL.y} ${tip.x},${tip.y} ${baseR.x},${baseR.y}`}
          fill="#0F172A"
          className="transition-all duration-500 ease-out"
        />
        <circle cx={cx} cy={cy} r="13" fill="#0F172A" />
        <circle cx={cx} cy={cy} r="4.5" fill="#FFFFFF" opacity="0.25" />
      </svg>
    </div>
  );
}

/**
 * Dark Emerald Weight Trend Graph Card (matching Reference 1)
 */
function DarkWeightTrendGraph({ data }: { data: { day: string; kg: number }[] }) {
  const max = Math.max(...data.map((d) => d.kg));
  const min = Math.min(...data.map((d) => d.kg));
  const range = max - min || 1;
  const W = 300;
  const H = 120;
  const padX = 18;
  const padY = 16;

  const xs = data.map((_, i) =>
    data.length === 1 ? W / 2 : padX + (i / (data.length - 1)) * (W - padX * 2)
  );
  const ys = data.map((d) => padY + ((max - d.kg) / range) * (H - padY * 2 - 14));

  // Smooth curve path
  const linePath = xs.reduce((acc, x, i) => {
    if (i === 0) return `M ${x} ${ys[i]}`;
    const prevX = xs[i - 1];
    const prevY = ys[i - 1];
    const cx = (prevX + x) / 2;
    return `${acc} C ${cx} ${prevY}, ${cx} ${ys[i]}, ${x} ${ys[i]}`;
  }, "");

  const areaPath = `${linePath} L ${xs[xs.length - 1]} ${H - 16} L ${xs[0]} ${H - 16} Z`;
  const lastX = xs[xs.length - 1];
  const lastY = ys[ys.length - 1];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-32 mt-2">
      <defs>
        <linearGradient id="emeraldAreaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#34D399" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#34D399" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Subtle dotted vertical grid lines */}
      {xs.map((x, i) => (
        <line
          key={i}
          x1={x}
          x2={x}
          y1={padY}
          y2={H - 18}
          stroke="rgba(255,255,255,0.08)"
          strokeDasharray="2 3"
          strokeWidth="1"
        />
      ))}

      <line x1={padX} x2={W - padX} y1={H - 18} y2={H - 18} stroke="rgba(255,255,255,0.12)" strokeWidth="1" />

      <path d={areaPath} fill="url(#emeraldAreaGrad)" />
      <path d={linePath} fill="none" stroke="#34D399" strokeWidth="2.5" strokeLinecap="round" />

      {/* Active glowing endpoint */}
      <circle cx={lastX} cy={lastY} r="7" fill="rgba(52, 211, 153, 0.25)" />
      <circle cx={lastX} cy={lastY} r="4" fill="#06120D" stroke="#34D399" strokeWidth="2.2" />

      {data.map((d, i) => (
        <text
          key={i}
          x={xs[i]}
          y={H - 4}
          textAnchor="middle"
          fontSize="9"
          fill={i === data.length - 1 ? "#34D399" : "#94A3B8"}
          fontWeight={i === data.length - 1 ? "700" : "500"}
        >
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
  const [trendRange, setTrendRange] = useState<"week" | "month" | "all">("all");
  const baseSeries = weightLogs && weightLogs.length > 0 ? weightLogs : DEFAULT_WEIGHT_DATA;

  const displayedSeries = useMemo(() => {
    if (trendRange === "week") return baseSeries.slice(-5);
    if (trendRange === "month") return baseSeries.slice(-7);
    return baseSeries;
  }, [baseSeries, trendRange]);

  const latestKg = baseSeries[baseSeries.length - 1].kg;
  const firstKg = displayedSeries[0].kg;
  const deltaKg = Number((latestKg - firstKg).toFixed(1));

  const [weightLog, setWeightLog] = useState(latestKg);
  const [showLogInput, setShowLogInput] = useState(false);
  const [inputWeight, setInputWeight] = useState(String(latestKg));
  const [bmi, setBmi] = useState(23.8);
  const [heightCm, setHeightCm] = useState(176);
  const [editHeight, setEditHeight] = useState(false);
  const [inputHeight, setInputHeight] = useState("176");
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
      .catch(() => {});
  }, []);

  const heaviest = Math.max(...baseSeries.map((d) => d.kg));
  const lightest = Math.min(...baseSeries.map((d) => d.kg));
  const bmiMeta = getBmiCategoryMeta(bmi);

  // Derive active workout days from the Workout habit row
  const workoutHabit = habits.find((h) => h.id === "workout") || habits[0];
  const completedWorkoutDays = useMemo(() => {
    if (!workoutHabit) return 12;
    return workoutHabit.days.filter(Boolean).length;
  }, [workoutHabit]);

  const totalKcalBurned = completedWorkoutDays * 320;
  const totalMinutes = completedWorkoutDays * 30;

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
              subTab === "overview" ? "bg-white text-emerald-700 shadow-sm" : "text-slate-600"
            }`}
          >
            Overview
          </button>
          <button
            type="button"
            onClick={() => setSubTab("habits")}
            className={`px-3 py-1 rounded-full text-xs font-semibold transition-all ${
              subTab === "habits" ? "bg-white text-emerald-700 shadow-sm" : "text-slate-600"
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
        <div className="px-4 space-y-3.5 mt-1">
          {/* 1. WORKOUT SUMMARY GREEN HERO CARD (from Reference 3) */}
          <div className="rounded-3xl bg-gradient-to-br from-emerald-600 via-emerald-500 to-green-600 text-white p-4 shadow-md space-y-3">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-widest text-emerald-100 font-bold">
                  Total Experience
                </p>
                <h2 className="text-lg font-extrabold leading-tight">Workout Summary</h2>
                <p className="text-[11px] text-emerald-50/90 mt-0.5">
                  View your workouts, calories burned, and progress in one simple overview.
                </p>
              </div>
              <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center shrink-0">
                <Trophy className="w-5 h-5 text-white" />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-2xl bg-white/15 backdrop-blur-sm px-2.5 py-2 text-center">
                <div className="flex items-center justify-center gap-1 text-emerald-100 text-[10px] font-semibold">
                  <Trophy className="w-3 h-3" /> Workouts
                </div>
                <p className="text-base font-extrabold mt-0.5">{completedWorkoutDays}</p>
              </div>
              <div className="rounded-2xl bg-white/15 backdrop-blur-sm px-2.5 py-2 text-center">
                <div className="flex items-center justify-center gap-1 text-emerald-100 text-[10px] font-semibold">
                  <Zap className="w-3 h-3" /> Kcal
                </div>
                <p className="text-base font-extrabold mt-0.5">{totalKcalBurned.toLocaleString()}</p>
              </div>
              <div className="rounded-2xl bg-white/15 backdrop-blur-sm px-2.5 py-2 text-center">
                <div className="flex items-center justify-center gap-1 text-emerald-100 text-[10px] font-semibold">
                  <Clock className="w-3 h-3" /> Minutes
                </div>
                <p className="text-base font-extrabold mt-0.5">{totalMinutes}</p>
              </div>
            </div>
          </div>

          {/* 2. CALENDAR CARD (from Reference 3) */}
          <GlassCard className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarIcon className="w-4 h-4 text-emerald-600" />
                <h2 className="text-sm font-extrabold text-slate-900">Calendar</h2>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-700">
                  28-Day Cycle
                </span>
                <button
                  type="button"
                  onClick={() => setSubTab("habits")}
                  className="text-xs text-emerald-600 font-bold hover:underline"
                >
                  All records
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1.5 text-center">
              {CAL_HEADERS.map((h, i) => (
                <span key={i} className="text-[10px] font-bold text-slate-400 pb-1">
                  {h}
                </span>
              ))}
              {Array.from({ length: 28 }, (_, idx) => {
                const done = workoutHabit?.days[idx] ?? false;
                const isToday = idx === activeDayIndex;
                return (
                  <div key={idx} className="flex items-center justify-center">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                        done
                          ? "bg-gradient-to-br from-emerald-400 to-green-600 text-white shadow-sm"
                          : isToday
                          ? "border-2 border-emerald-500 text-emerald-700 bg-emerald-50"
                          : "text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      {idx + 1}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
              <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200/80 px-3 py-2 flex items-center justify-between">
                <div>
                  <p className="text-[10px] text-slate-500 font-semibold">Days Complete</p>
                  <p className="text-sm font-extrabold text-slate-900">{completedWorkoutDays}</p>
                </div>
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              </div>
              <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200/80 px-3 py-2 flex items-center justify-between">
                <div>
                  <p className="text-[10px] text-slate-500 font-semibold">Day Streak</p>
                  <p className="text-sm font-extrabold text-slate-900">12 days</p>
                </div>
                <Flame className="w-5 h-5 text-orange-500 fill-orange-500" />
              </div>
            </div>
          </GlassCard>

          {/* 3. DARK EMERALD WEIGHT TREND GRAPH CARD (from Reference 1) */}
          <div className="rounded-3xl bg-gradient-to-b from-[#071510] via-[#091E16] to-[#040D0A] text-white p-4 border border-emerald-950 shadow-lg space-y-2.5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-extrabold text-white">Weight Trend</h2>
                <p className="text-[10px] text-slate-400">
                  Heaviest {heaviest} kg • Lightest {lightest} kg
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowLogInput(!showLogInput)}
                className="px-3.5 py-1 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold transition-all"
              >
                {showLogInput ? "Close" : "+ Log"}
              </button>
            </div>

            {/* Week / Month / All Segmented Toggle */}
            <div className="grid grid-cols-3 gap-1 bg-white/5 border border-white/10 p-1 rounded-xl text-[11px] font-semibold">
              {(["week", "month", "all"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setTrendRange(r)}
                  className={`py-1.5 rounded-lg capitalize transition-all ${
                    trendRange === r ? "bg-white/15 text-white shadow-sm" : "text-slate-400 hover:text-white"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>

            {showLogInput && (
              <div className="flex gap-2 pt-1">
                <input
                  type="number"
                  value={inputWeight}
                  onChange={(e) => setInputWeight(e.target.value)}
                  className="flex-1 rounded-xl bg-white/10 border border-white/20 px-3 py-2 text-xs text-white placeholder:text-slate-400 outline-none focus:border-emerald-400"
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
                  className="px-4 py-2 bg-emerald-500 text-slate-950 text-xs font-extrabold rounded-xl"
                >
                  Save
                </button>
              </div>
            )}

            <DarkWeightTrendGraph data={displayedSeries} />

            <div className="flex items-end justify-between pt-1 border-t border-white/10">
              <div>
                <p className="text-[10px] text-slate-400">Current Weight</p>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-2xl font-extrabold text-white">{weightLog}</span>
                  <span className="text-xs text-slate-400">kg</span>
                  <span className="text-xs font-bold text-emerald-400">
                    {deltaKg > 0 ? `+${deltaKg}` : deltaKg} kg
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1 text-xs font-bold text-emerald-400">
                {deltaKg <= 0 ? <TrendingDown className="w-4 h-4" /> : <TrendingUp className="w-4 h-4" />}
                <span>{deltaKg <= 0 ? "On track" : "Gaining"}</span>
              </div>
            </div>
          </div>

          {/* 4. SEMI-CIRCULAR BMI GAUGE METER (from Reference 2) */}
          <GlassCard className="p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">BMI Meter</span>
              <button
                type="button"
                onClick={() => setEditHeight(!editHeight)}
                className="px-3.5 py-1 bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold rounded-full transition-all"
              >
                Edit Height
              </button>
            </div>

            <SemiCircularBMIGauge bmi={bmi} />

            <div className="text-center space-y-1 -mt-2">
              <p className="text-3xl font-extrabold text-slate-900">{bmi}</p>
              <span
                className={`inline-block px-3 py-0.5 rounded-full border text-xs font-bold ${bmiMeta.bg} ${bmiMeta.color}`}
              >
                {bmiMeta.label}
              </span>
              {analysis && (
                <p className="text-[11px] text-slate-500 pt-0.5">
                  Daily Target: <strong className="text-slate-800">{analysis.target_kcal} kcal/day</strong>
                </p>
              )}
            </div>

            <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-100">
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
                        const h = parseInt(inputHeight, 10) || heightCm;
                        setHeightCm(h);
                        setBmi(parseFloat((weightLog / ((h / 100) ** 2)).toFixed(1)));
                        setEditHeight(false);
                      }}
                      className="px-3 py-1.5 bg-sky-600 text-white text-xs font-bold rounded-xl"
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
              <span className="text-[11px] text-slate-400">BMI = weight / height²</span>
            </div>
          </GlassCard>
        </div>
      )}
    </div>
  );
};
