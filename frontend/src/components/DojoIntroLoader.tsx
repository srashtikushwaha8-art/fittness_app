import React, { useEffect, useState } from "react";

interface DojoIntroLoaderProps {
  onComplete: () => void;
}

export const DojoIntroLoader: React.FC<DojoIntroLoaderProps> = ({ onComplete }) => {
  const [phase, setPhase] = useState<"logo" | "emblem" | "loading" | "exit">("logo");

  useEffect(() => {
    const t1 = window.setTimeout(() => setPhase("emblem"), 1300);
    const t2 = window.setTimeout(() => setPhase("loading"), 2400);
    const t3 = window.setTimeout(() => setPhase("exit"), 3700);
    const t4 = window.setTimeout(() => onComplete(), 4150);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
  }, [onComplete]);

  return (
    <div
      className={`relative flex flex-col items-center justify-center min-h-[100dvh] sm:min-h-[740px] w-full bg-black text-white overflow-hidden select-none transition-opacity duration-500 ${
        phase === "exit" ? "opacity-0" : "opacity-100"
      }`}
    >
      {/* Soft radial backlit rim glow (Apple-style) */}
      <div
        className={`pointer-events-none absolute w-72 h-72 rounded-full blur-3xl transition-all duration-1000 ${
          phase === "logo"
            ? "bg-white/20 scale-100 opacity-90"
            : phase === "emblem"
            ? "bg-slate-200/20 scale-110 opacity-80"
            : "bg-white/10 scale-90 opacity-40"
        }`}
      />

      {/* Stage 1: DOJO Backlit Wordmark */}
      <div
        className={`absolute inset-0 flex flex-col items-center justify-center transition-all duration-700 ${
          phase === "logo" ? "opacity-100 scale-100" : "opacity-0 scale-95 pointer-events-none"
        }`}
      >
        <div className="relative flex flex-col items-center">
          <span
            className="text-5xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-b from-white via-slate-200 to-slate-500 drop-shadow-[0_0_28px_rgba(255,255,255,0.45)]"
            style={{ letterSpacing: "-0.04em" }}
          >
            dojo
          </span>
          <span className="mt-2 text-[10px] uppercase tracking-[0.4em] text-slate-400 font-semibold">
            AI Fitness Studio
          </span>
        </div>
      </div>

      {/* Stage 2: Minimalist Rim-Lit Emblem */}
      <div
        className={`absolute inset-0 flex items-center justify-center transition-all duration-700 ${
          phase === "emblem" ? "opacity-100 scale-100" : "opacity-0 scale-105 pointer-events-none"
        }`}
      >
        <div className="relative w-28 h-28 rounded-[32px] border border-white/25 bg-gradient-to-br from-white/15 via-white/5 to-transparent shadow-[0_0_50px_rgba(255,255,255,0.2)] flex items-center justify-center">
          <svg
            viewBox="0 0 64 64"
            className="w-14 h-14 text-white drop-shadow-[0_0_16px_rgba(255,255,255,0.6)]"
            fill="none"
            stroke="currentColor"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M18 32c0-7.7 6.3-14 14-14s14 6.3 14 14-6.3 14-14 14" />
            <circle cx="32" cy="32" r="5" fill="currentColor" stroke="none" />
            <path d="M10 24v16M54 24v16" />
          </svg>
        </div>
      </div>

      {/* Stage 3: Spaced "L O A D I N G" Typography */}
      <div
        className={`absolute inset-0 flex flex-col items-center justify-center gap-4 transition-all duration-700 ${
          phase === "loading" || phase === "exit"
            ? "opacity-100 translate-y-0"
            : "opacity-0 translate-y-2 pointer-events-none"
        }`}
      >
        <p className="text-xs sm:text-sm font-medium tracking-[0.6em] text-slate-200 pl-[0.6em] animate-pulse">
          LOADING
        </p>
        <div className="w-28 h-[2px] bg-white/15 rounded-full overflow-hidden">
          <div className="h-full bg-gradient-to-r from-transparent via-white to-transparent animate-[shimmer_1.1s_ease-in-out_infinite] w-full" />
        </div>
      </div>

      {/* Subtle Skip Button */}
      <button
        type="button"
        onClick={onComplete}
        className="absolute bottom-8 text-[11px] tracking-widest uppercase text-slate-500 hover:text-slate-300 transition-colors"
      >
        Skip
      </button>
    </div>
  );
};
