import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  Ban,
  Camera,
  Check,
  ChevronRight,
  Database,
  Droplet,
  Globe,
  HeartHandshake,
  LogOut,
  MessageSquarePlus,
  Mic,
  Pencil,
  Send,
  Settings,
  Share2,
  Star,
  Volume2,
} from "lucide-react";
import { GlassCard } from "../components/GlassCard";
import { PersonProfile } from "../types";

interface SettingsScreenProps {
  profile: PersonProfile;
  onReplayAuth: () => void;
  onOpenProfileSetup?: () => void;
  onNotify: (msg: string) => void;
}

type SubScreen =
  | null
  | "workout"
  | "general"
  | "voice"
  | "suggest"
  | "language"
  | "feedback"
  | "opencv_test"
  | "db_layout";

interface SettingsPrefs {
  restSeconds: number;
  countdownSound: boolean;
  units: "metric" | "imperial";
  reminderEnabled: boolean;
  reminderTime: string;
  voiceEnabled: boolean;
  voiceRate: number;
  language: string;
  healthSync: boolean;
}

const DEFAULT_PREFS: SettingsPrefs = {
  restSeconds: 30,
  countdownSound: true,
  units: "metric",
  reminderEnabled: true,
  reminderTime: "07:00",
  voiceEnabled: true,
  voiceRate: 1,
  language: "Default (English)",
  healthSync: false,
};

const STORAGE_KEY = "fitwise_settings_v1";

function loadPrefs(): SettingsPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...DEFAULT_PREFS, ...JSON.parse(raw) } : DEFAULT_PREFS;
  } catch {
    return DEFAULT_PREFS;
  }
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  profile,
  onReplayAuth,
  onOpenProfileSetup,
  onNotify,
}) => {
  const [subScreen, setSubScreen] = useState<SubScreen>(null);
  const [prefs, setPrefs] = useState<SettingsPrefs>(loadPrefs);
  const [feedbackText, setFeedbackText] = useState("");
  const [cvStatus, setCvStatus] = useState<{
    cv2?: boolean;
    mediapipe?: boolean;
    ready?: boolean;
  } | null>(null);
  const [cameraCount, setCameraCount] = useState<number | null>(null);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  }, [prefs]);

  const runOpenCvDiagnostics = async () => {
    setCvStatus(null);
    setCameraCount(null);
    try {
      const res = await fetch("/api/posture/status");
      if (res.ok) setCvStatus(await res.json());
      else setCvStatus({ cv2: false, mediapipe: false, ready: false });
    } catch {
      setCvStatus({ cv2: false, mediapipe: false, ready: false });
    }

    if (navigator.mediaDevices?.enumerateDevices) {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        setCameraCount(devices.filter((d) => d.kind === "videoinput").length);
      } catch {
        setCameraCount(0);
      }
    } else {
      setCameraCount(0);
    }
  };

  const testVoice = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      onNotify("Text-to-Speech is not supported in this browser.");
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(
      `Hey ${profile.name}, keep your core tight and breathe steadily!`
    );
    utter.rate = prefs.voiceRate;
    window.speechSynthesis.speak(utter);
    onNotify("Playing voice coach sample…");
  };

  if (subScreen !== null) {
    const titles: Record<Exclude<SubScreen, null>, string> = {
      workout: "Workout Settings",
      general: "General Settings",
      voice: "Voice Options (TTS)",
      suggest: "Suggest Other Features",
      language: "Language Options",
      feedback: "Send Feedback",
      opencv_test: "OpenCV & Camera Test",
      db_layout: "Database Layout (Preview)",
    };

    return (
      <div className="flex flex-col h-full overflow-y-auto no-scrollbar pb-8 bg-[#F5F7FA] px-4 pt-5">
        <div className="flex items-center gap-3 mb-4">
          <button
            type="button"
            onClick={() => setSubScreen(null)}
            aria-label="Back to settings"
            className="w-9 h-9 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-700 hover:text-slate-900"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <h1 className="text-lg font-extrabold text-slate-900">{titles[subScreen]}</h1>
        </div>

        {subScreen === "workout" && (
          <GlassCard className="p-4 space-y-4">
            <div>
              <p className="text-xs font-semibold text-slate-600 mb-2">Rest Timer Between Sets</p>
              <div className="grid grid-cols-4 gap-2">
                {[15, 30, 45, 60].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setPrefs((p) => ({ ...p, restSeconds: sec }))}
                    className={`py-2 rounded-xl text-xs font-bold border ${
                      prefs.restSeconds === sec
                        ? "bg-blue-600 text-white border-blue-600"
                        : "bg-slate-50 text-slate-700 border-slate-200"
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <div>
                <p className="text-sm font-semibold text-slate-900">Countdown Sound</p>
                <p className="text-xs text-slate-500">Audio cue before next exercise</p>
              </div>
              <button
                type="button"
                onClick={() => setPrefs((p) => ({ ...p, countdownSound: !p.countdownSound }))}
                className={`w-11 h-6 rounded-full p-0.5 transition-colors ${
                  prefs.countdownSound ? "bg-blue-600" : "bg-slate-200"
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                    prefs.countdownSound ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          </GlassCard>
        )}

        {subScreen === "general" && (
          <GlassCard className="p-4 space-y-4">
            <div>
              <p className="text-xs font-semibold text-slate-600 mb-2">Measurement Units</p>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: "metric" as const, label: "Metric (kg / cm)" },
                  { id: "imperial" as const, label: "Imperial (lbs / ft)" },
                ].map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => setPrefs((p) => ({ ...p, units: u.id }))}
                    className={`py-2.5 rounded-xl text-xs font-semibold border ${
                      prefs.units === u.id
                        ? "bg-blue-600 text-white border-blue-600"
                        : "bg-slate-50 text-slate-700 border-slate-200"
                    }`}
                  >
                    {u.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <div>
                <p className="text-sm font-semibold text-slate-900">Daily Workout Reminder</p>
                <p className="text-xs text-slate-500">Scheduled at {prefs.reminderTime}</p>
              </div>
              <input
                type="time"
                value={prefs.reminderTime}
                onChange={(e) => setPrefs((p) => ({ ...p, reminderTime: e.target.value }))}
                className="inset-field rounded-xl px-2.5 py-1.5 text-xs text-slate-900"
              />
            </div>
          </GlassCard>
        )}

        {subScreen === "voice" && (
          <GlassCard className="p-4 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-slate-900">Enable Voice Coach (TTS)</p>
                <p className="text-xs text-slate-500">Reads form steps during workouts</p>
              </div>
              <button
                type="button"
                onClick={() => setPrefs((p) => ({ ...p, voiceEnabled: !p.voiceEnabled }))}
                className={`w-11 h-6 rounded-full p-0.5 transition-colors ${
                  prefs.voiceEnabled ? "bg-blue-600" : "bg-slate-200"
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                    prefs.voiceEnabled ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-600 mb-2">Speech Speed</p>
              <div className="grid grid-cols-3 gap-2">
                {[0.75, 1, 1.25].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setPrefs((p) => ({ ...p, voiceRate: r }))}
                    className={`py-2 rounded-xl text-xs font-bold border ${
                      prefs.voiceRate === r
                        ? "bg-blue-600 text-white border-blue-600"
                        : "bg-slate-50 text-slate-700 border-slate-200"
                    }`}
                  >
                    {r}x
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={testVoice}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-full bg-blue-600 text-white text-xs font-bold hover:bg-blue-700"
            >
              <Volume2 className="w-4 h-4" /> Test Voice Coach
            </button>
          </GlassCard>
        )}

        {subScreen === "language" && (
          <GlassCard className="divide-y divide-slate-100 overflow-hidden">
            {["Default (English)", "Hindi (हिन्दी)", "Hinglish", "Spanish"].map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => {
                  setPrefs((p) => ({ ...p, language: lang }));
                  onNotify(`Language set to ${lang}`);
                  setSubScreen(null);
                }}
                className="w-full flex items-center justify-between px-4 py-3.5 text-left hover:bg-slate-50"
              >
                <span className="text-sm font-medium text-slate-900">{lang}</span>
                {prefs.language === lang && <Check className="w-4 h-4 text-blue-600" />}
              </button>
            ))}
          </GlassCard>
        )}

        {subScreen === "db_layout" && (
          <div className="space-y-3">
            <GlassCard className="p-4">
              <p className="text-xs font-bold text-slate-900">
                Database Architecture Layout (No Live Data Required)
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                Clean structural preview showing how DOJO organizes its 27 relational tables across SQLite (local) and PostgreSQL 18 (production).
              </p>
            </GlassCard>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[
                {
                  title: "1. Auth & User Profiles",
                  tables: ["users", "sessions", "profiles", "audit_log", "otp_codes"],
                  fields: "id, name, email, phone, password_hash, height_cm, weight_kg, goal, activity",
                },
                {
                  title: "2. Unified 4-API Food DB",
                  tables: ["food_sources", "food_categories", "foods", "food_nutrients", "food_images", "food_ingredients", "food_servings"],
                  fields: "food_id, source_id, name, category, calories_100g, protein_100g, carbs_100g, fat_100g",
                },
                {
                  title: "3. AI Diet & Daily Logs",
                  tables: ["combined_foods", "daily_food_logs", "saved_meal_plans", "user_diet_preferences"],
                  fields: "user_id, meal_slot, quantity_g, calories, protein, allergies, cuisine",
                },
                {
                  title: "4. Supplements & Media",
                  tables: ["supplements", "image_mappings", "food_catalog_cache", "food_items"],
                  fields: "slug, name, category, ingredients, serving_size, safety_notes, image_url",
                },
                {
                  title: "5. OpenCV Workouts & Habits",
                  tables: ["cv_workout_sessions", "user_tracker_states", "exercise_records", "nutrition_records", "progress_records", "recommendations", "wellness_screenings"],
                  fields: "exercise, total_reps, duration_sec, avg_visibility, avg_fps, habits_json, weight_logs_json",
                },
              ].map((box) => (
                <GlassCard key={box.title} className="p-4 space-y-2.5 border-dashed border-2 border-slate-300">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
                      <Database className="w-4 h-4" />
                    </div>
                    <h3 className="text-xs font-extrabold text-slate-900">{box.title}</h3>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {box.tables.map((t) => (
                      <span
                        key={t}
                        className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 font-mono text-[10px] font-semibold text-slate-700"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                  <p className="text-[10px] text-slate-500 border-t border-slate-100 pt-2">
                    <span className="font-semibold text-slate-700">Columns:</span> {box.fields}
                  </p>
                </GlassCard>
              ))}
            </div>
          </div>
        )}

        {(subScreen === "suggest" || subScreen === "feedback") && (
          <GlassCard className="p-4 space-y-3">
            <p className="text-xs text-slate-600">
              {subScreen === "suggest"
                ? "Tell us what feature, exercise, or e-commerce product you want next."
                : "Share feedback or report an issue with DOJO."}
            </p>
            <textarea
              rows={4}
              value={feedbackText}
              onChange={(e) => setFeedbackText(e.target.value)}
              placeholder="Write your message here..."
              className="w-full inset-field rounded-xl p-3 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-500"
            />
            <button
              type="button"
              onClick={() => {
                if (!feedbackText.trim()) return;
                onNotify("Thanks! Your feedback was recorded.");
                setFeedbackText("");
                setSubScreen(null);
              }}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-full bg-blue-600 text-white text-xs font-bold hover:bg-blue-700"
            >
              <Send className="w-3.5 h-3.5" /> Submit
            </button>
          </GlassCard>
        )}

        {subScreen === "opencv_test" && (
          <GlassCard className="p-4 space-y-3">
            <p className="text-xs text-slate-600">
              Checks live backend OpenCV + MediaPipe readiness and browser camera hardware.
            </p>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-600">OpenCV (cv2)</span>
                <span className={`font-bold ${cvStatus?.cv2 ? "text-emerald-600" : "text-slate-500"}`}>
                  {cvStatus === null ? "Checking…" : cvStatus.cv2 ? "Ready" : "Unavailable"}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-600">MediaPipe PoseLandmarker</span>
                <span className={`font-bold ${cvStatus?.mediapipe ? "text-emerald-600" : "text-slate-500"}`}>
                  {cvStatus === null ? "Checking…" : cvStatus.mediapipe ? "Ready" : "Unavailable"}
                </span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-slate-600">Detected Cameras</span>
                <span className="font-bold text-slate-900">
                  {cameraCount === null ? "Checking…" : `${cameraCount} camera(s)`}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={runOpenCvDiagnostics}
              className="w-full py-2.5 rounded-full bg-blue-600 text-white text-xs font-bold hover:bg-blue-700"
            >
              Re-run Diagnostics
            </button>
          </GlassCard>
        )}
      </div>
    );
  }

  const primaryItems: Array<{
    key: Exclude<SubScreen, null>;
    label: string;
    sub?: string;
    icon: React.ReactNode;
    bg: string;
  }> = [
    {
      key: "workout",
      label: "Workout Settings",
      sub: `Rest ${prefs.restSeconds}s`,
      icon: <Droplet className="w-4 h-4 text-white" />,
      bg: "bg-emerald-500",
    },
    {
      key: "general",
      label: "General Settings",
      sub: prefs.units === "metric" ? "kg / cm" : "lbs / ft",
      icon: <Settings className="w-4 h-4 text-white" />,
      bg: "bg-blue-500",
    },
    {
      key: "voice",
      label: "Voice Options (TTS)",
      sub: prefs.voiceEnabled ? `${prefs.voiceRate}x` : "Off",
      icon: <Mic className="w-4 h-4 text-white" />,
      bg: "bg-amber-500",
    },
    {
      key: "db_layout",
      label: "Database Layout (Preview)",
      sub: "27 tables • Schema boxes",
      icon: <Database className="w-4 h-4 text-white" />,
      bg: "bg-emerald-600",
    },
    {
      key: "opencv_test",
      label: "OpenCV & Camera Test",
      sub: "Diagnostics",
      icon: <Camera className="w-4 h-4 text-white" />,
      bg: "bg-indigo-600",
    },
    {
      key: "suggest",
      label: "Suggest Other Features",
      icon: <MessageSquarePlus className="w-4 h-4 text-white" />,
      bg: "bg-cyan-500",
    },
    {
      key: "language",
      label: "Language Options",
      sub: prefs.language,
      icon: <Globe className="w-4 h-4 text-white" />,
      bg: "bg-purple-600",
    },
  ];

  const secondaryItems = [
    {
      label: "Share with friends",
      icon: <Share2 className="w-4 h-4 text-white" />,
      onClick: () => onNotify("Share link copied: http://127.0.0.1:5173/"),
    },
    {
      label: "Rate us",
      icon: <Star className="w-4 h-4 text-white" />,
      onClick: () => onNotify("Thanks for rating DOJO 5★!"),
    },
    {
      label: "Feedback",
      icon: <Pencil className="w-4 h-4 text-white" />,
      onClick: () => setSubScreen("feedback"),
    },
    {
      label: "Remove Ads",
      icon: <Ban className="w-4 h-4 text-white" />,
      onClick: () => onNotify("DOJO Pro+ is ad-free in this prototype!"),
    },
  ];

  return (
    <div className="flex flex-col h-full overflow-y-auto no-scrollbar pb-8 bg-[#F5F7FA]">
      {/* Header matching Screenshot 1 */}
      <div className="px-4 pt-5 pb-2 flex items-center justify-between">
        <h1 className="text-xl font-extrabold tracking-tight text-slate-900 uppercase">SETTINGS</h1>
        <span className="text-xs text-blue-600 font-semibold">{profile.name}</span>
      </div>

      {/* Primary Settings List */}
      <div className="px-4 mt-2">
        <GlassCard className="divide-y divide-slate-100 overflow-hidden">
          {primaryItems.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setSubScreen(item.key);
                if (item.key === "opencv_test") runOpenCvDiagnostics();
              }}
              className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-slate-50 transition-colors text-left"
            >
              <div className="flex items-center gap-3.5">
                <div className={`w-8 h-8 rounded-xl ${item.bg} flex items-center justify-center shrink-0`}>
                  {item.icon}
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-900">{item.label}</p>
                  {item.sub && <p className="text-[11px] text-slate-400">{item.sub}</p>}
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-300" />
            </button>
          ))}

          {/* Sync to Health Connect toggle */}
          <div className="w-full flex items-center justify-between px-4 py-3.5">
            <div className="flex items-center gap-3.5">
              <div className="w-8 h-8 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center shrink-0">
                <HeartHandshake className="w-4 h-4 text-sky-600" />
              </div>
              <p className="text-sm font-medium text-slate-900">Sync to Health Connect</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={prefs.healthSync}
              onClick={() => {
                const next = !prefs.healthSync;
                setPrefs((p) => ({ ...p, healthSync: next }));
                onNotify(next ? "Health Connect enabled" : "Health Connect disabled");
              }}
              className={`w-11 h-6 rounded-full p-0.5 transition-colors ${
                prefs.healthSync ? "bg-blue-600" : "bg-slate-200"
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  prefs.healthSync ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>
        </GlassCard>
      </div>

      {/* Secondary Settings List */}
      <div className="px-4 mt-4">
        <GlassCard className="divide-y divide-slate-100 overflow-hidden">
          {secondaryItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              className="w-full flex items-center gap-3.5 px-4 py-3.5 hover:bg-slate-50 transition-colors text-left"
            >
              <div className="w-8 h-8 rounded-xl bg-slate-500 flex items-center justify-center shrink-0">
                {item.icon}
              </div>
              <p className="text-sm font-medium text-slate-900">{item.label}</p>
            </button>
          ))}
        </GlassCard>
      </div>

      {/* Profile Setup & Auth Switcher */}
      <div className="px-4 mt-4 space-y-2">
        {onOpenProfileSetup && (
          <button
            type="button"
            onClick={onOpenProfileSetup}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 transition-all shadow-sm"
          >
            <Pencil className="w-4 h-4" />
            Edit Personal &amp; Body Registration Details
          </button>
        )}

        <button
          type="button"
          onClick={onReplayAuth}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:border-blue-300 transition-all shadow-sm"
        >
          <LogOut className="w-4 h-4 text-blue-600" />
          Back to Auth / Setup Flow
        </button>
      </div>

      <p className="text-center text-xs text-slate-400 mt-5 mb-2">Version 2.0.0</p>
      <p className="text-center text-[10px] text-slate-400 px-4 pb-2 leading-relaxed">
        <a
          href="https://github.com/laurentwu/open-exercises-dataset"
          target="_blank"
          rel="noreferrer"
          className="text-blue-600 hover:underline"
        >
          Open Exercises Dataset
        </a>{" "}
        by Laurent Wu, licensed under{" "}
        <a
          href="https://creativecommons.org/licenses/by/4.0/"
          target="_blank"
          rel="noreferrer"
          className="text-blue-600 hover:underline"
        >
          CC BY 4.0
        </a>
        . Modified: Hinglish instructions added.
      </p>
    </div>
  );
};
