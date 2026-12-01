import React, { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Clock,
  Dumbbell,
  Flame,
  HeartPulse,
  Plus,
  Ruler,
  Scale,
  Settings,
  ShieldCheck,
  Sparkles,
  Target,
  User,
} from "lucide-react";
import { apiUpsertProfile } from "../services/api";
import { FitnessGoal, GenderType, PersonProfile } from "../types";

interface PersonRegistrationScreenProps {
  initialProfile: PersonProfile;
  onBack?: () => void;
  onComplete: (profile: PersonProfile) => void;
}

const GOALS: Array<{
  id: FitnessGoal;
  label: string;
  subtitle: string;
  icon: React.ReactNode;
}> = [
  {
    id: "weight_loss",
    label: "Weight Loss",
    subtitle: "Burn fat & get healthy",
    icon: <Flame className="w-5 h-5 text-blue-600" />,
  },
  {
    id: "muscle_building",
    label: "Muscle Building",
    subtitle: "Build strength & muscle",
    icon: <Dumbbell className="w-5 h-5 text-blue-600" />,
  },
  {
    id: "stay_fit",
    label: "Stay Fit",
    subtitle: "Improve overall fitness",
    icon: <HeartPulse className="w-5 h-5 text-blue-600" />,
  },
  {
    id: "calisthenics",
    label: "Calisthenics",
    subtitle: "Train with bodyweight",
    icon: <Sparkles className="w-5 h-5 text-blue-600" />,
  },
];

export const PersonRegistrationScreen: React.FC<PersonRegistrationScreenProps> = ({
  initialProfile,
  onBack,
  onComplete,
}) => {
  const [form, setForm] = useState<PersonProfile>(initialProfile);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setError("Please enter your full name.");
      return;
    }
    if (!form.dateOfBirth) {
      setError("Please select your date of birth.");
      return;
    }
    if (form.heightCm < 100 || form.heightCm > 250) {
      setError("Height must be between 100 cm and 250 cm.");
      return;
    }
    if (form.weightKg < 25 || form.weightKg > 250) {
      setError("Weight must be between 25 kg and 250 kg.");
      return;
    }
    setError("");
    const cleaned = { ...form, name: form.name.trim() };
    setSaving(true);
    try {
      await apiUpsertProfile(cleaned);
    } catch {
      // Allow offline/preview continuation if user bypassed login
    } finally {
      setSaving(false);
    }
    onComplete(cleaned);
  };

  return (
    <div className="relative flex flex-col min-h-[680px] py-4 px-4 bg-[#FAFBFD] overflow-hidden">
      {/* Subtle Runner Watermark */}
      <svg
        aria-hidden="true"
        viewBox="0 0 120 120"
        className="pointer-events-none absolute top-14 right-2 w-28 h-28 text-blue-500/10"
        fill="currentColor"
      >
        <circle cx="72" cy="22" r="10" />
        <path d="M58 38 L78 44 L86 64 L76 68 L69 52 L54 68 L68 84 L58 108 L49 104 L57 86 L41 72 L47 50 L32 58 L28 48 Z" />
      </svg>

      {/* Top Header */}
      <div className="relative z-10 flex items-center justify-between mb-4">
        <button
          type="button"
          onClick={onBack}
          aria-label="Go back"
          className="w-9 h-9 rounded-full bg-white border border-slate-200 shadow-sm flex items-center justify-center text-slate-700 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        <span className="text-xs font-extrabold uppercase tracking-wider text-blue-600">
          PERSON REGISTRATION
        </span>

        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700">
          <ShieldCheck className="w-4 h-4 text-emerald-600 fill-emerald-100" />
          100% Secure
        </span>
      </div>

      {/* Title */}
      <div className="relative z-10 mb-4">
        <h1 className="text-[22px] font-extrabold tracking-tight text-slate-900 leading-tight">
          Tell us about yourself
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          We personalize your workouts, calorie targets &amp; weekly plan.
        </p>
      </div>

      <form
        id="person-reg-form"
        onSubmit={handleSubmit}
        className="relative z-10 flex flex-col gap-3.5 pb-3"
        noValidate
      >
        {/* 1. Your Name */}
        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold text-slate-800 mb-1.5">
            <User className="w-3.5 h-3.5 text-blue-600" />
            <span>Your Name</span>
            <span className="text-red-500">*</span>
          </label>
          <div className="flex items-center gap-2.5 rounded-full bg-white border border-slate-200 px-3.5 py-2.5 shadow-sm focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/15">
            <User className="w-4 h-4 text-blue-600 shrink-0" />
            <input
              type="text"
              placeholder="Enter your full name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full bg-transparent text-xs text-slate-900 placeholder-slate-400 focus:outline-none"
            />
          </div>
        </div>

        {/* 2. Gender */}
        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold text-slate-800 mb-1.5">
            <span className="text-blue-600 font-bold text-sm leading-none">♂</span>
            <span>Gender</span>
            <span className="text-red-500">*</span>
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: "male" as GenderType, label: "Male", symbol: "♂" },
                { id: "female" as GenderType, label: "Female", symbol: "♀" },
                { id: "other" as GenderType, label: "Other", symbol: "+" },
              ]
            ).map((g) => {
              const active = form.gender === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setForm({ ...form, gender: g.id })}
                  className={`flex items-center justify-center gap-1.5 py-2.5 rounded-full text-xs font-semibold border transition-all ${
                    active
                      ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                      : "bg-white text-slate-700 border-slate-200 hover:border-blue-300"
                  }`}
                >
                  <span className={active ? "text-white" : "text-blue-600"}>
                    {g.id === "other" ? <Plus className="w-3.5 h-3.5" /> : g.symbol}
                  </span>
                  <span>{g.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Date of Birth */}
        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold text-slate-800 mb-1.5">
            <Calendar className="w-3.5 h-3.5 text-blue-600" />
            <span>Date of Birth</span>
            <span className="text-red-500">*</span>
          </label>
          <div className="flex items-center gap-2.5 rounded-full bg-white border border-slate-200 px-3.5 py-2.5 shadow-sm focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/15">
            <Calendar className="w-4 h-4 text-blue-600 shrink-0" />
            <input
              type="date"
              value={form.dateOfBirth}
              onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
              className="w-full bg-transparent text-xs text-slate-900 focus:outline-none"
            />
          </div>
        </div>

        {/* 4. Height, Current Weight, Target Weight */}
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="flex items-center gap-1 text-[10px] font-bold text-slate-800 mb-1.5 truncate">
              <Ruler className="w-3 h-3 text-blue-600 shrink-0" />
              <span>Height (cm)</span>
              <span className="text-red-500">*</span>
            </label>
            <div className="flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-2.5 py-2 shadow-sm">
              <Ruler className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <input
                type="number"
                placeholder="e.g. 174"
                value={form.heightCm || ""}
                onChange={(e) => setForm({ ...form, heightCm: Number(e.target.value) })}
                className="w-full bg-transparent text-xs text-slate-900 placeholder-slate-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="flex items-center gap-1 text-[10px] font-bold text-slate-800 mb-1.5 truncate">
              <Scale className="w-3 h-3 text-blue-600 shrink-0" />
              <span>Current (kg)</span>
              <span className="text-red-500">*</span>
            </label>
            <div className="flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-2.5 py-2 shadow-sm">
              <Scale className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <input
                type="number"
                placeholder="e.g. 70"
                value={form.weightKg || ""}
                onChange={(e) => setForm({ ...form, weightKg: Number(e.target.value) })}
                className="w-full bg-transparent text-xs text-slate-900 placeholder-slate-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="flex items-center gap-1 text-[10px] font-bold text-slate-800 mb-1.5 truncate">
              <Target className="w-3 h-3 text-blue-600 shrink-0" />
              <span>Target (kg)</span>
              <span className="text-red-500">*</span>
            </label>
            <div className="flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-2.5 py-2 shadow-sm">
              <Target className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <input
                type="number"
                placeholder="e.g. 65"
                value={form.targetWeightKg || ""}
                onChange={(e) => setForm({ ...form, targetWeightKg: Number(e.target.value) })}
                className="w-full bg-transparent text-xs text-slate-900 placeholder-slate-400 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* 5. What's your goal? (2x2 Radio Cards) */}
        <div>
          <label className="flex items-center gap-1 text-xs font-bold text-slate-800 mb-2">
            <span>What&apos;s your goal?</span>
            <span className="text-red-500">*</span>
          </label>
          <div className="grid grid-cols-2 gap-2">
            {GOALS.map((g) => {
              const selected = form.goal === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setForm({ ...form, goal: g.id })}
                  className={`flex items-center justify-between gap-2 p-2.5 rounded-2xl border text-left transition-all ${
                    selected
                      ? "bg-blue-50/70 border-blue-600 shadow-sm"
                      : "bg-white border-slate-200 hover:border-blue-300"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="shrink-0">{g.icon}</div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-slate-900 truncate">{g.label}</p>
                      <p className="text-[9px] text-slate-500 truncate">{g.subtitle}</p>
                    </div>
                  </div>
                  <span
                    className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                      selected ? "border-blue-600" : "border-slate-300"
                    }`}
                  >
                    {selected && <span className="w-2 h-2 rounded-full bg-blue-600" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 6. Workouts per Month & Time per Workout */}
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="flex items-center gap-1 text-[11px] font-bold text-slate-800 mb-1.5">
              <Settings className="w-3.5 h-3.5 text-blue-600" />
              <span>Workouts per Month</span>
              <span className="text-red-500">*</span>
            </label>
            <div className="flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-3 py-2 shadow-sm">
              <Calendar className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <select
                value={form.workoutsPerMonth}
                onChange={(e) => setForm({ ...form, workoutsPerMonth: Number(e.target.value) })}
                className="w-full bg-transparent text-xs text-slate-800 focus:outline-none"
              >
                {[8, 12, 16, 20, 24, 28].map((n) => (
                  <option key={n} value={n}>
                    {n} workouts/mo
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="flex items-center gap-1 text-[11px] font-bold text-slate-800 mb-1.5">
              <span>Time per Workout</span>
              <span className="text-red-500">*</span>
            </label>
            <div className="flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-3 py-2 shadow-sm">
              <Clock className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <select
                value={form.workoutDurationMin}
                onChange={(e) => setForm({ ...form, workoutDurationMin: Number(e.target.value) })}
                className="w-full bg-transparent text-xs text-slate-800 focus:outline-none"
              >
                {[15, 20, 30, 45, 60].map((m) => (
                  <option key={m} value={m}>
                    {m} mins
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {error && (
          <p role="alert" className="text-xs text-red-600 font-medium text-center">
            {error}
          </p>
        )}

        {/* Bottom Dual Pill Buttons */}
        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center justify-center gap-1.5 py-3 rounded-full bg-white border border-blue-600 text-blue-600 text-xs font-bold hover:bg-blue-50 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Previous</span>
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex items-center justify-center gap-1.5 py-3 rounded-full bg-blue-600 text-white text-xs font-bold shadow-sm hover:bg-blue-700 transition-colors disabled:opacity-50"
          >
            <span>{saving ? "Saving..." : "Next"}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </form>
    </div>
  );
};
