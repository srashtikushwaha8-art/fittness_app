import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Dumbbell,
  ExternalLink,
  Languages,
  Search,
  Sparkles,
} from "lucide-react";
import { GlassCard } from "../components/GlassCard";
import {
  apiGetExerciseFilters,
  apiGetExercises,
  DatasetExercise,
  ExerciseFiltersResponse,
} from "../services/api";

interface ExercisesScreenProps {
  onBack?: () => void;
}

export const ExercisesScreen: React.FC<ExercisesScreenProps> = ({ onBack }) => {
  const [exercises, setExercises] = useState<DatasetExercise[]>([]);
  const [filters, setFilters] = useState<ExerciseFiltersResponse>({
    muscles: [],
    equipment: [],
    levels: ["beginner", "advanced"],
  });
  const [muscle, setMuscle] = useState("");
  const [equipment, setEquipment] = useState("");
  const [level, setLevel] = useState("");
  const [query, setQuery] = useState("");
  const [lang, setLang] = useState<"en" | "hinglish">("en");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    apiGetExerciseFilters()
      .then(setFilters)
      .catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    const timer = setTimeout(() => {
      apiGetExercises({
        muscle: muscle || undefined,
        equipment: equipment || undefined,
        level: level || undefined,
        q: query.trim() || undefined,
        lang,
        limit: 50,
      })
        .then((res) => {
          if (!cancelled) setExercises(res.results);
        })
        .catch((err) => {
          if (!cancelled) {
            setError(err instanceof Error ? err.message : "Failed to load exercises");
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [muscle, equipment, level, query, lang]);

  return (
    <div className="flex flex-col h-full overflow-y-auto no-scrollbar pb-8 bg-[#F5F7FA]">
      {/* Header */}
      <div className="px-4 pt-5 pb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to Home"
              className="w-9 h-9 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-700 hover:text-slate-900"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div>
            <h1 className="text-lg font-extrabold text-slate-900">EXERCISE LIBRARY</h1>
            <p className="text-[11px] text-slate-500">
              {exercises.length} animated GIF exercises
            </p>
          </div>
        </div>

        {/* English / Hinglish Toggle */}
        <button
          type="button"
          onClick={() => setLang((prev) => (prev === "en" ? "hinglish" : "en"))}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
            lang === "hinglish"
              ? "bg-blue-600 text-white border-blue-600"
              : "bg-white text-slate-700 border-slate-200 hover:border-blue-300"
          }`}
        >
          <Languages className="w-3.5 h-3.5" />
          <span>{lang === "hinglish" ? "Hinglish" : "English"}</span>
        </button>
      </div>

      {/* Search & Filters */}
      <div className="px-4 space-y-2.5">
        <div className="flex items-center gap-2 rounded-full bg-white border border-slate-200 px-3.5 py-2.5 shadow-sm focus-within:border-blue-500">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search exercises (e.g. bench, squat, plank)..."
            className="w-full bg-transparent text-xs text-slate-900 placeholder-slate-400 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-3 gap-2">
          <select
            aria-label="Filter by muscle"
            value={muscle}
            onChange={(e) => setMuscle(e.target.value)}
            className="rounded-xl bg-white border border-slate-200 px-2.5 py-2 text-[11px] font-medium text-slate-700 focus:outline-none focus:border-blue-500"
          >
            <option value="">All Muscles</option>
            {filters.muscles.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by equipment"
            value={equipment}
            onChange={(e) => setEquipment(e.target.value)}
            className="rounded-xl bg-white border border-slate-200 px-2.5 py-2 text-[11px] font-medium text-slate-700 focus:outline-none focus:border-blue-500"
          >
            <option value="">All Equipment</option>
            <option value="none">Bodyweight (None)</option>
            {filters.equipment.map((eq) => (
              <option key={eq} value={eq}>
                {eq}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by level"
            value={level}
            onChange={(e) => setLevel(e.target.value)}
            className="rounded-xl bg-white border border-slate-200 px-2.5 py-2 text-[11px] font-medium text-slate-700 focus:outline-none focus:border-blue-500"
          >
            <option value="">All Levels</option>
            {filters.levels.map((lv) => (
              <option key={lv} value={lv}>
                {lv}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Results List */}
      <div className="px-4 mt-3 space-y-3">
        {loading && (
          <GlassCard className="p-6 text-center text-xs text-slate-500">
            Loading animated exercises…
          </GlassCard>
        )}

        {error && (
          <GlassCard className="p-4 text-xs text-red-600 bg-red-50 border-red-200">
            {error}
          </GlassCard>
        )}

        {!loading && !error && exercises.length === 0 && (
          <GlassCard className="p-6 text-center text-xs text-slate-500">
            No exercises match your current filters.
          </GlassCard>
        )}

        {!loading &&
          exercises.map((ex) => {
            const isOpen = expandedId === ex.id;
            const primaryMuscles = ex.muscles?.primary?.join(", ") || "full body";
            const eqLabel =
              ex.equipment && ex.equipment.length > 0
                ? ex.equipment.join(", ")
                : "Bodyweight";

            return (
              <GlassCard key={ex.id} className="overflow-hidden">
                <div className="p-3 flex gap-3 items-start">
                  <div className="w-24 h-24 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0 flex items-center justify-center">
                    <img
                      src={ex.gif_url}
                      alt={ex.name}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-sm font-bold text-slate-900 leading-snug">
                        {ex.name}
                      </h2>
                      {ex.level && (
                        <span className="shrink-0 px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-[10px] font-bold uppercase text-blue-700">
                          {ex.level}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-semibold text-slate-700 capitalize">
                        <Sparkles className="w-2.5 h-2.5 text-blue-600" />
                        {primaryMuscles}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-semibold text-slate-600 capitalize">
                        <Dumbbell className="w-2.5 h-2.5 text-slate-500" />
                        {eqLabel}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setExpandedId(isOpen ? null : ex.id)}
                      className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
                    >
                      <span>{isOpen ? "Hide steps & tips" : `View ${ex.steps.length} steps`}</span>
                      {isOpen ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="px-3.5 pb-3.5 pt-2.5 border-t border-slate-100 space-y-2.5 bg-slate-50/70">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                        Steps
                      </p>
                      <ol className="space-y-1.5 list-decimal list-inside text-xs text-slate-700 leading-relaxed">
                        {ex.steps.map((step, idx) => (
                          <li key={idx}>{step}</li>
                        ))}
                      </ol>
                    </div>

                    {ex.tips && ex.tips.length > 0 && (
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 mb-1">
                          Tips
                        </p>
                        <ul className="space-y-1 text-xs text-slate-600">
                          {ex.tips.map((tip, idx) => (
                            <li key={idx}>• {tip}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </GlassCard>
            );
          })}
      </div>

      {/* Required CC BY 4.0 Attribution Footer */}
      <footer className="mx-4 mt-5 p-3.5 rounded-2xl bg-white border border-slate-200 text-[11px] text-slate-600 leading-relaxed">
        <p className="font-semibold text-slate-800 mb-1">Dataset Attribution (CC BY 4.0)</p>
        <p>
          <a
            href="https://github.com/laurentwu/open-exercises-dataset"
            target="_blank"
            rel="noreferrer"
            className="text-blue-600 font-semibold hover:underline inline-flex items-center gap-0.5"
          >
            Open Exercises Dataset <ExternalLink className="w-2.5 h-2.5" />
          </a>{" "}
          by Laurent Wu, licensed under{" "}
          <a
            href="https://creativecommons.org/licenses/by/4.0/"
            target="_blank"
            rel="noreferrer"
            className="text-blue-600 font-semibold hover:underline inline-flex items-center gap-0.5"
          >
            CC BY 4.0 <ExternalLink className="w-2.5 h-2.5" />
          </a>
          . Modified: Hinglish instructions added.
        </p>
      </footer>
    </div>
  );
};
