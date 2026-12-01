import React, { useState } from "react";
import {
  ArrowRight,
  ChevronRight,
  Crown,
  Flame,
  Pencil,
  Zap,
} from "lucide-react";
import { AnimeWorkoutPlayer } from "../components/AnimeWorkoutPlayer";
import { WORKOUT_PROGRAMS } from "../data/appData";
import { DomainCategory, PersonProfile, WorkoutProgram } from "../types";

interface HomeJournalScreenProps {
  profile: PersonProfile;
  onOpenSettings: () => void;
  onOpenOpenCV: () => void;
  onOpenExercises?: () => void;
}

const DOMAINS: DomainCategory[] = [
  "Abs",
  "Arm",
  "Forearm",
  "Chest",
  "Leg",
  "Calisthenics",
  "Stretch",
];

const POPULAR_GOALS = ["Build Muscle", "Burn Fat", "Keep Fit"] as const;

const DOMAIN_THUMBNAILS: Record<string, string> = {
  Abs: "https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?auto=format&fit=crop&w=300&q=80",
  Arm: "https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?auto=format&fit=crop&w=300&q=80",
  Forearm: "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=300&q=80",
  Chest: "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?auto=format&fit=crop&w=300&q=80",
  Leg: "https://images.unsplash.com/photo-1434608519344-49d77a699e1d?auto=format&fit=crop&w=300&q=80",
  Calisthenics: "https://images.unsplash.com/photo-1599058917212-d750089bc07e?auto=format&fit=crop&w=300&q=80",
  Stretch: "https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&w=300&q=80",
};

export const HomeJournalScreen: React.FC<HomeJournalScreenProps> = ({
  profile,
  onOpenSettings,
  onOpenOpenCV,
  onOpenExercises,
}) => {
  const [activeDomain, setActiveDomain] = useState<DomainCategory>("Abs");
  const [popularGoal, setPopularGoal] = useState<(typeof POPULAR_GOALS)[number]>("Build Muscle");
  const [selectedProgram, setSelectedProgram] = useState<WorkoutProgram | null>(null);

  if (selectedProgram) {
    return (
      <AnimeWorkoutPlayer
        program={selectedProgram}
        onBack={() => setSelectedProgram(null)}
        onOpenOpenCV={onOpenOpenCV}
      />
    );
  }

  const domainPrograms = WORKOUT_PROGRAMS.filter((p) => p.domain === activeDomain);

  return (
    <div className="flex flex-col gap-5 px-4 pt-4 pb-6 bg-[#F5F7FA]">
      {/* Top Bar matching Screenshot 4 ("HOME WORKOUT") */}
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-extrabold tracking-tight text-slate-900 uppercase">
            HOME WORKOUT
          </h1>
          <p className="text-[11px] text-slate-500">
            Hi {profile.name} • {profile.workoutsPerMonth} workouts/mo • {profile.workoutDurationMin} min
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-red-50 border border-red-100 flex items-center justify-center">
            <Flame className="w-4 h-4 text-red-500 fill-red-500" />
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 border border-amber-300 text-[10px] font-bold text-amber-800"
          >
            <Crown className="w-3 h-3 text-amber-600" />
            PRO+
          </button>
        </div>
      </header>

      {/* Animated GIF Exercise Library Banner */}
      {onOpenExercises && (
        <button
          type="button"
          onClick={onOpenExercises}
          className="w-full flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-900 text-white shadow-sm hover:bg-slate-800 transition-colors text-left"
        >
          <div>
            <span className="inline-block px-2 py-0.5 rounded-full bg-blue-600 text-[10px] font-bold uppercase tracking-wider mb-1">
              50 Animated GIFs
            </span>
            <p className="text-sm font-bold">Open Exercise Library</p>
            <p className="text-[11px] text-slate-300">
              Filter by muscle, equipment &amp; Hinglish guide
            </p>
          </div>
          <ArrowRight className="w-5 h-5 text-blue-400 shrink-0" />
        </button>
      )}

      {/* Body Focus Section */}
      <section>
        <h2 className="text-sm font-bold text-slate-900 mb-2.5">Body Focus</h2>
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2">
          {DOMAINS.map((domain) => {
            const active = domain === activeDomain;
            return (
              <button
                key={domain}
                type="button"
                onClick={() => setActiveDomain(domain)}
                className={`shrink-0 px-4 py-1.5 rounded-full text-xs font-semibold transition-all border ${
                  active
                    ? "bg-white text-blue-600 border-blue-600 shadow-sm"
                    : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
                }`}
              >
                {domain}
              </button>
            );
          })}
        </div>

        {/* Domain Programs List */}
        <div className="flex flex-col gap-2.5 mt-2">
          {domainPrograms.map((prog) => {
            const bolts = prog.level === "Beginner" ? 1 : prog.level === "Intermediate" ? 2 : 3;
            return (
              <button
                key={prog.id}
                type="button"
                onClick={() => setSelectedProgram(prog)}
                className="w-full flex items-center gap-3.5 p-2.5 rounded-2xl bg-white border border-slate-200/80 shadow-sm hover:border-blue-300 transition-all text-left group"
              >
                <div className="w-16 h-16 rounded-xl overflow-hidden bg-slate-100 shrink-0">
                  <img
                    src={DOMAIN_THUMBNAILS[prog.domain] || DOMAIN_THUMBNAILS.Abs}
                    alt={prog.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate">{prog.title}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {prog.durationMin} mins • {prog.exerciseCount} Exercises
                  </p>
                  <div className="flex items-center gap-1 mt-1.5">
                    {[1, 2, 3].map((idx) => (
                      <Zap
                        key={idx}
                        className={`w-3 h-3 ${
                          idx <= bolts ? "text-blue-600 fill-blue-600" : "text-slate-300"
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 shrink-0" />
              </button>
            );
          })}
        </div>
      </section>

      {/* Custom Workout Banner matching Screenshot 4 ("CREATE YOUR OWN") */}
      <section>
        <h2 className="text-sm font-bold text-slate-900 mb-2">Custom Workout</h2>
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-blue-600 to-blue-500 p-5 text-white shadow-md">
          <div className="relative z-10 flex items-center justify-between">
            <div>
              <p className="text-lg font-extrabold leading-tight tracking-tight uppercase">
                CREATE
                <br />
                YOUR OWN
              </p>
              <button
                type="button"
                onClick={() => setSelectedProgram(WORKOUT_PROGRAMS[0])}
                className="mt-3 px-6 py-1.5 rounded-full bg-white text-blue-600 text-xs font-extrabold tracking-wide shadow-sm hover:bg-blue-50 active:scale-95 transition-transform"
              >
                GO
              </button>
            </div>
            <div className="w-16 h-16 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center rotate-6">
              <Pencil className="w-7 h-7 text-white" />
            </div>
          </div>
        </div>
      </section>

      {/* Recommended Banner */}
      <section>
        <h2 className="text-sm font-bold text-slate-900 mb-2">Recommended</h2>
        <button
          type="button"
          onClick={() => {
            const stretchProg = WORKOUT_PROGRAMS.find((p) => p.domain === "Stretch") || WORKOUT_PROGRAMS[0];
            setSelectedProgram(stretchProg);
          }}
          className="w-full relative overflow-hidden rounded-2xl bg-gradient-to-r from-sky-400 to-blue-500 p-4 text-left text-white shadow-sm"
        >
          <p className="text-base font-extrabold uppercase leading-tight">
            POSTURE &amp;
            <br />
            MOBILITY BOOST
          </p>
          <p className="text-xs text-white/90 mt-1 max-w-[200px]">
            Unlock your full range of motion with guided anime form demos.
          </p>
          <span className="inline-block mt-2.5 px-3 py-1 rounded-full bg-white/20 text-[11px] font-semibold">
            7 Workouts
          </span>
        </button>
      </section>

      {/* Just For You */}
      <section>
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-sm font-bold text-slate-900">Just For You</h2>
          <span className="text-xs font-semibold text-slate-400">More &gt;</span>
        </div>
        <div className="grid grid-cols-1 gap-2.5">
          {WORKOUT_PROGRAMS.slice(0, 2).map((prog) => (
            <button
              key={prog.id}
              type="button"
              onClick={() => setSelectedProgram(prog)}
              className="flex items-center gap-3 p-2.5 rounded-2xl bg-white border border-slate-200/80 shadow-sm text-left hover:border-blue-300"
            >
              <img
                src={DOMAIN_THUMBNAILS[prog.domain] || DOMAIN_THUMBNAILS.Abs}
                alt={prog.title}
                className="w-14 h-14 rounded-xl object-cover shrink-0"
              />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-slate-900 truncate">{prog.title}</p>
                <p className="text-xs text-slate-500">
                  {prog.durationMin} min • {prog.level}
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400" />
            </button>
          ))}
        </div>
      </section>

      {/* Popular Goals */}
      <section>
        <h2 className="text-sm font-bold text-slate-900 mb-2">Popular Goals</h2>
        <div className="flex gap-2 mb-3">
          {POPULAR_GOALS.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setPopularGoal(g)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                popularGoal === g
                  ? "bg-white text-blue-600 border-blue-600 shadow-sm"
                  : "bg-white text-slate-600 border-slate-200"
              }`}
            >
              {g}
            </button>
          ))}
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm divide-y divide-slate-100">
          {WORKOUT_PROGRAMS.slice(3, 6).map((prog) => (
            <button
              key={prog.id}
              type="button"
              onClick={() => setSelectedProgram(prog)}
              className="w-full flex items-center gap-3 p-3 text-left hover:bg-slate-50 transition-colors"
            >
              <img
                src={DOMAIN_THUMBNAILS[prog.domain] || DOMAIN_THUMBNAILS.Chest}
                alt={prog.title}
                className="w-12 h-12 rounded-xl object-cover shrink-0"
              />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-slate-900 truncate">{prog.title}</p>
                <p className="text-xs text-slate-500">
                  {prog.durationMin} min • {prog.level}
                </p>
              </div>
              <div className="w-7 h-7 rounded-full bg-slate-900 text-white flex items-center justify-center shrink-0">
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
