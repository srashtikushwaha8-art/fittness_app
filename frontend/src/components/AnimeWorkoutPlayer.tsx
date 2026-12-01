import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Film,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from "lucide-react";
import { WorkoutProgram } from "../types";

interface AnimeWorkoutPlayerProps {
  program: WorkoutProgram;
  onBack: () => void;
  onOpenOpenCV: () => void;
}

type SpeedOption = 0.75 | 1 | 1.25;

function AnimePoseScene({
  type,
  isDown,
}: {
  type: WorkoutProgram["animationType"];
  isDown: boolean;
}) {
  // Floor / mat line common to ground exercises
  const mat = (
    <line x1="25" y1="158" x2="215" y2="158" stroke="#334155" strokeWidth="3" strokeLinecap="round" />
  );

  if (type === "pushup") {
    return (
      <svg viewBox="0 0 240 180" className="w-64 h-48">
        {mat}
        {/* Anime athlete in plank/pushup */}
        <g
          className="transition-all duration-700 ease-in-out"
          style={{ transform: isDown ? "translateY(16px)" : "translateY(0px)" }}
        >
          {/* Torso + Legs angled */}
          <line x1="65" y1="110" x2="152" y2="96" stroke="#1E293B" strokeWidth="14" strokeLinecap="round" />
          {/* Highlighted Chest/Triceps glow */}
          <ellipse cx="144" cy="103" rx="13" ry="7" fill="#3B82F6" fillOpacity={isDown ? 0.9 : 0.45} />
          {/* Shorts */}
          <line x1="88" y1="107" x2="115" y2="102" stroke="#2563EB" strokeWidth="15" strokeLinecap="round" />
          {/* Head + Anime Hair + Headband */}
          <circle cx="174" cy="88" r="13" fill="#FDE68A" />
          <path d="M162 84 Q174 70 187 82 L185 76 L176 72 L166 76 Z" fill="#0F172A" />
          <rect x="163" y="81" width="22" height="3.5" rx="1.5" fill="#EF4444" />
        </g>
        {/* Feet planted */}
        <circle cx="58" cy="152" r="5" fill="#60A5FA" />
        <line x1="65" y1={isDown ? 126 : 110} x2="58" y2="152" stroke="#38BDF8" strokeWidth="8" strokeLinecap="round" />
        {/* Supporting arms */}
        <line
          x1="152"
          y1={isDown ? 112 : 96}
          x2={isDown ? 164 : 155}
          y2="132"
          stroke="#93C5FD"
          strokeWidth="8"
          strokeLinecap="round"
        />
        <line
          x1={isDown ? 164 : 155}
          y1="132"
          x2="156"
          y2="154"
          stroke="#60A5FA"
          strokeWidth="8"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (type === "crunch") {
    return (
      <svg viewBox="0 0 240 180" className="w-64 h-48">
        {mat}
        {/* Bent knees planted */}
        <line x1="125" y1="146" x2="155" y2="112" stroke="#38BDF8" strokeWidth="10" strokeLinecap="round" />
        <line x1="155" y1="112" x2="180" y2="152" stroke="#60A5FA" strokeWidth="10" strokeLinecap="round" />
        {/* Pelvis / shorts */}
        <circle cx="122" cy="146" r="10" fill="#2563EB" />
        {/* Curling upper torso */}
        <g
          className="transition-all duration-700 ease-in-out"
          style={{
            transformOrigin: "122px 146px",
            transform: isDown ? "rotate(32deg)" : "rotate(0deg)",
          }}
        >
          <line x1="122" y1="146" x2="72" y2="132" stroke="#1E293B" strokeWidth="16" strokeLinecap="round" />
          {/* Highlighted Abs */}
          <rect x="86" y="131" width="24" height="10" rx="4" fill="#3B82F6" fillOpacity={isDown ? 0.95 : 0.45} />
          {/* Head + Hair + Headband */}
          <circle cx="56" cy="124" r="13" fill="#FDE68A" />
          <path d="M44 120 Q56 106 68 118 L63 110 L52 110 Z" fill="#0F172A" />
          <rect x="45" y="117" width="22" height="3.5" rx="1.5" fill="#EF4444" />
          {/* Arms tucked near temples */}
          <line x1="76" y1="128" x2="62" y2="116" stroke="#93C5FD" strokeWidth="6" strokeLinecap="round" />
        </g>
      </svg>
    );
  }

  if (type === "curl") {
    return (
      <svg viewBox="0 0 240 180" className="w-64 h-48">
        {mat}
        {/* Standing legs */}
        <line x1="110" y1="108" x2="104" y2="154" stroke="#38BDF8" strokeWidth="10" strokeLinecap="round" />
        <line x1="126" y1="108" x2="132" y2="154" stroke="#38BDF8" strokeWidth="10" strokeLinecap="round" />
        {/* Torso */}
        <rect x="103" y="60" width="30" height="50" rx="10" fill="#1E293B" />
        <rect x="103" y="96" width="30" height="16" rx="6" fill="#2563EB" />
        {/* Head + Anime hair + Headband */}
        <circle cx="118" cy="38" r="14" fill="#FDE68A" />
        <path d="M104 34 Q118 16 132 34 L126 22 L112 22 Z" fill="#0F172A" />
        <rect x="105" y="30" width="26" height="3.5" rx="1.5" fill="#EF4444" />
        {/* Highlighted Biceps */}
        <circle cx="140" cy="76" r="8" fill="#3B82F6" fillOpacity={isDown ? 0.95 : 0.45} />
        {/* Upper arm + curling forearm + dumbbell */}
        <line x1="133" y1="66" x2="142" y2="90" stroke="#93C5FD" strokeWidth="8" strokeLinecap="round" />
        <line
          x1="142"
          y1="90"
          x2={isDown ? 156 : 162}
          y2={isDown ? 64 : 114}
          stroke="#60A5FA"
          strokeWidth="8"
          strokeLinecap="round"
        />
        <rect
          x={isDown ? 148 : 154}
          y={isDown ? 57 : 110}
          width="16"
          height="7"
          rx="3"
          fill="#F59E0B"
        />
      </svg>
    );
  }

  if (type === "pullup") {
    return (
      <svg viewBox="0 0 240 180" className="w-64 h-48">
        {/* Pull-up bar */}
        <line x1="45" y1="22" x2="195" y2="22" stroke="#94A3B8" strokeWidth="5" strokeLinecap="round" />
        <g
          className="transition-all duration-700 ease-in-out"
          style={{ transform: isDown ? "translateY(-22px)" : "translateY(0px)" }}
        >
          {/* Torso + Back muscle highlight */}
          <rect x="104" y="68" width="32" height="46" rx="10" fill="#1E293B" />
          <ellipse cx="120" cy="84" rx="13" ry="12" fill="#3B82F6" fillOpacity={isDown ? 0.95 : 0.45} />
          <rect x="106" y="106" width="28" height="14" rx="5" fill="#2563EB" />
          {/* Legs */}
          <line x1="112" y1="120" x2="108" y2="160" stroke="#38BDF8" strokeWidth="9" strokeLinecap="round" />
          <line x1="128" y1="120" x2="132" y2="160" stroke="#38BDF8" strokeWidth="9" strokeLinecap="round" />
          {/* Head */}
          <circle cx="120" cy="48" r="13" fill="#FDE68A" />
          <path d="M107 44 Q120 28 133 44 Z" fill="#0F172A" />
          <rect x="108" y="40" width="24" height="3.5" rx="1.5" fill="#EF4444" />
        </g>
        {/* Arms reaching bar */}
        <line x1="104" y1={isDown ? 50 : 72} x2="88" y2="24" stroke="#93C5FD" strokeWidth="7" strokeLinecap="round" />
        <line x1="136" y1={isDown ? 50 : 72} x2="152" y2="24" stroke="#93C5FD" strokeWidth="7" strokeLinecap="round" />
      </svg>
    );
  }

  if (type === "stretch") {
    return (
      <svg viewBox="0 0 240 180" className="w-64 h-48">
        {mat}
        {/* Seated legs extended */}
        <line x1="92" y1="146" x2="175" y2="146" stroke="#38BDF8" strokeWidth="11" strokeLinecap="round" />
        <ellipse cx="135" cy="146" rx="22" ry="6" fill="#3B82F6" fillOpacity={isDown ? 0.95 : 0.4} />
        {/* Leaning torso forward */}
        <g
          className="transition-all duration-700 ease-in-out"
          style={{
            transformOrigin: "92px 146px",
            transform: isDown ? "rotate(34deg)" : "rotate(0deg)",
          }}
        >
          <line x1="92" y1="146" x2="96" y2="92" stroke="#1E293B" strokeWidth="16" strokeLinecap="round" />
          <circle cx="98" cy="74" r="13" fill="#FDE68A" />
          <path d="M86 70 Q98 56 110 70 Z" fill="#0F172A" />
          <rect x="87" y="66" width="22" height="3.5" rx="1.5" fill="#EF4444" />
          {/* Reaching arms */}
          <line x1="98" y1="98" x2="132" y2="108" stroke="#93C5FD" strokeWidth="7" strokeLinecap="round" />
        </g>
      </svg>
    );
  }

  // Default: squat
  return (
    <svg viewBox="0 0 240 180" className="w-64 h-48">
      {mat}
      <ellipse
        cx="120"
        cy="158"
        rx={isDown ? 52 : 38}
        ry="6"
        fill="#3B82F6"
        fillOpacity="0.2"
        className="transition-all duration-700"
      />
      <g
        className="transition-all duration-700 ease-in-out"
        style={{ transform: isDown ? "translateY(22px)" : "translateY(0px)" }}
      >
        <circle cx="120" cy="36" r="14" fill="#FDE68A" />
        <path d="M106 32 Q120 14 134 32 L127 20 L113 20 Z" fill="#0F172A" />
        <rect x="107" y="28" width="26" height="3.5" rx="1.5" fill="#EF4444" />
        <rect x="106" y="54" width="28" height="44" rx="10" fill="#1E293B" />
        <rect x="106" y="88" width="28" height="14" rx="5" fill="#2563EB" />
        {/* Arms extended forward for balance */}
        <line
          x1="130"
          y1="62"
          x2={isDown ? 168 : 148}
          y2={isDown ? 62 : 90}
          stroke="#93C5FD"
          strokeWidth="8"
          strokeLinecap="round"
        />
      </g>
      {/* Bending legs with Quad/Glute highlight */}
      <line
        x1="112"
        y1={isDown ? 118 : 98}
        x2={isDown ? 92 : 104}
        y2="132"
        stroke="#3B82F6"
        strokeWidth="11"
        strokeLinecap="round"
      />
      <line x1={isDown ? 92 : 104} y1="132" x2="104" y2="154" stroke="#60A5FA" strokeWidth="10" strokeLinecap="round" />
      <line
        x1="128"
        y1={isDown ? 118 : 98}
        x2={isDown ? 148 : 136}
        y2="132"
        stroke="#3B82F6"
        strokeWidth="11"
        strokeLinecap="round"
      />
      <line x1={isDown ? 148 : 136} y1="132" x2="136" y2="154" stroke="#60A5FA" strokeWidth="10" strokeLinecap="round" />
    </svg>
  );
}

export const AnimeWorkoutPlayer: React.FC<AnimeWorkoutPlayerProps> = ({
  program,
  onBack,
  onOpenOpenCV,
}) => {
  const [playing, setPlaying] = useState(true);
  const [phase, setPhase] = useState<0 | 1>(0);
  const [reps, setReps] = useState(0);
  const [speed, setSpeed] = useState<SpeedOption>(1);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [localVideoUrl, setLocalVideoUrl] = useState<string | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  const activeVideoUrl = localVideoUrl || program.videoUrl;
  const cycleMs = Math.round(1150 / speed);

  useEffect(() => {
    if (!playing || activeVideoUrl) return;
    const id = setInterval(() => {
      setPhase((prev) => {
        const next = prev === 0 ? 1 : 0;
        if (next === 0) setReps((r) => r + 1);
        return next;
      });
    }, cycleMs);
    return () => clearInterval(id);
  }, [playing, cycleMs, activeVideoUrl]);

  useEffect(() => {
    return () => {
      if (localVideoUrl) URL.revokeObjectURL(localVideoUrl);
    };
  }, [localVideoUrl]);

  const speakCue = (text: string) => {
    if (!voiceEnabled || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = speed;
    window.speechSynthesis.speak(utter);
  };

  useEffect(() => {
    if (playing && voiceEnabled && program.steps.length > 0) {
      const idx = reps % program.steps.length;
      if (phase === 0) speakCue(program.steps[idx]);
    }
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [phase, voiceEnabled]);

  const isDown = phase === 1;
  const activeStepIdx = program.steps.length > 0 ? reps % program.steps.length : 0;

  return (
    <div className="flex flex-col gap-4 px-4 pt-4 pb-8 bg-[#F5F7FA] min-h-full">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Journal
        </button>
        <span className="px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-[11px] font-semibold text-blue-700">
          Anime Video Guide
        </span>
      </div>

      {/* Video / Animated Exercise Stage */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{program.title}</h2>
            <p className="text-xs text-slate-500">
              Target: <span className="text-blue-600 font-semibold">{program.targetMuscle}</span>
            </p>
          </div>
          <div className="text-right">
            <p className="text-xl font-extrabold text-blue-600">{reps}</p>
            <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Reps</p>
          </div>
        </div>

        <div className="relative rounded-2xl bg-slate-900 border border-slate-800 h-56 flex items-center justify-center overflow-hidden">
          {activeVideoUrl ? (
            <video
              src={activeVideoUrl}
              controls
              autoPlay={playing}
              loop
              playsInline
              className="w-full h-full object-cover"
            />
          ) : (
            <>
              <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/60 text-[10px] font-semibold text-sky-300">
                {isDown ? "Phase 2: Engage & Squeeze" : "Phase 1: Controlled Setup"}
              </div>

              <div className="absolute top-3 right-3 flex items-center gap-1">
                {([0.75, 1, 1.25] as SpeedOption[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSpeed(s)}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition-colors ${
                      speed === s
                        ? "bg-blue-600 text-white"
                        : "bg-black/50 text-slate-300 hover:text-white"
                    }`}
                  >
                    {s}x
                  </button>
                ))}
              </div>

              <AnimePoseScene type={program.animationType} isDown={isDown} />

              {/* Bottom cue bar */}
              <div className="absolute bottom-2.5 left-3 right-3 px-3 py-1.5 rounded-xl bg-black/60 backdrop-blur-sm text-[11px] text-slate-200 truncate">
                Step {activeStepIdx + 1}: {program.steps[activeStepIdx]}
              </div>
            </>
          )}
        </div>

        {/* Player Controls */}
        <div className="flex items-center gap-2 mt-3">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-full bg-blue-600 text-white font-semibold text-xs hover:bg-blue-700"
          >
            {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {playing ? "Pause" : "Play"}
          </button>

          <button
            type="button"
            onClick={() => setVoiceEnabled((v) => !v)}
            aria-label={voiceEnabled ? "Mute voice coach" : "Enable voice coach"}
            className={`p-2.5 rounded-full border transition-colors ${
              voiceEnabled
                ? "bg-blue-50 text-blue-600 border-blue-200"
                : "bg-slate-100 text-slate-600 border-slate-200"
            }`}
          >
            {voiceEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => setReps(0)}
            aria-label="Reset reps"
            className="p-2.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 hover:text-slate-900"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => videoInputRef.current?.click()}
            aria-label="Load anime workout video"
            title="Load .mp4 anime video"
            className="p-2.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 hover:text-slate-900"
          >
            <Film className="w-4 h-4" />
          </button>

          <input
            ref={videoInputRef}
            type="file"
            accept="video/*"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              if (localVideoUrl) URL.revokeObjectURL(localVideoUrl);
              setLocalVideoUrl(URL.createObjectURL(file));
            }}
            className="hidden"
          />

          <button
            type="button"
            onClick={onOpenOpenCV}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-xs font-semibold hover:bg-blue-100"
          >
            <Camera className="w-3.5 h-3.5" />
            OpenCV
          </button>
        </div>
      </div>

      {/* Correct Form Steps */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1.5 mb-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          How to Do It Properly
        </h3>
        <ol className="space-y-2">
          {program.steps.map((step, i) => {
            const isCurrent = i === activeStepIdx && playing;
            return (
              <li
                key={i}
                className={`flex gap-2.5 text-xs leading-relaxed p-2 rounded-xl transition-colors ${
                  isCurrent ? "bg-blue-50 text-slate-900 font-medium" : "text-slate-700"
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full font-bold flex items-center justify-center shrink-0 text-[11px] ${
                    isCurrent ? "bg-blue-600 text-white" : "bg-blue-50 text-blue-700"
                  }`}
                >
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Common Mistakes */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-amber-700 flex items-center gap-1.5 mb-2">
          <AlertTriangle className="w-4 h-4 text-amber-600" />
          Common Mistakes to Avoid
        </h3>
        <ul className="space-y-1.5">
          {program.mistakes.map((m, i) => (
            <li key={i} className="text-xs text-slate-600 flex items-start gap-2">
              <span className="text-amber-500">•</span>
              <span>{m}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};
