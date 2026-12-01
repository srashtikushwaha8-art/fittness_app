import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronsUp } from "lucide-react";

interface SplashScreenProps {
  onNext: () => void;
  onLogin: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onNext, onLogin }) => {
  const [revealed, setRevealed] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const touchStartY = useRef<number | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);

    // Smoothly transition upward after ~1.8s
    const timer = window.setTimeout(() => {
      setRevealed(true);
    }, mq.matches ? 400 : 1800);

    return () => {
      mq.removeEventListener("change", onChange);
      window.clearTimeout(timer);
    };
  }, []);

  const triggerReveal = () => {
    if (!revealed) setRevealed(true);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartY.current === null) return;
    const deltaY = touchStartY.current - e.touches[0].clientY;
    if (deltaY > 28) {
      triggerReveal();
      touchStartY.current = null;
    }
  };

  const handleTouchEnd = () => {
    touchStartY.current = null;
  };

  const transitionClass = reducedMotion
    ? "transition-opacity duration-200"
    : "transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]";

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className="relative w-full h-full min-h-[700px] bg-[#0B1215] text-white overflow-hidden flex flex-col justify-end select-none"
    >
      {/* Full-Screen Original Fitness Portrait Layer (slides upward on reveal) */}
      <div
        className={`absolute inset-x-0 top-0 z-10 overflow-hidden ${transitionClass} ${
          revealed ? "h-[58%]" : "h-full"
        }`}
      >
        <img
          src="/dojo-hero.jpg"
          alt="DOJO athlete portrait"
          className={`w-full h-full object-cover ${
            revealed ? "object-[center_12%]" : "object-[center_20%]"
          } ${transitionClass}`}
        />

        {/* Subtle edge-only scrims so typography stays crisp without obscuring the model */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/60 via-black/20 to-transparent" />
        <div
          className={`pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0B1215] via-[#0B1215]/55 to-transparent ${transitionClass} ${
            revealed ? "h-28" : "h-44"
          }`}
        />

        {/* Editorial Top Wordmark Only */}
        <div className="absolute inset-x-0 top-0 px-6 pt-5">
          <h1
            className={`font-black lowercase tracking-[-0.055em] text-white leading-[0.84] ${transitionClass} ${
              revealed ? "text-[44px]" : "text-[70px]"
            }`}
          >
            dojo
          </h1>
        </div>

        {/* Tagline in Bottom-Left Corner (never overlaps face) */}
        <div
          className={`absolute left-6 right-6 ${transitionClass} ${
            revealed ? "bottom-3.5" : "bottom-20"
          }`}
        >
          <p
            className={`max-w-[260px] font-medium text-slate-100 leading-snug drop-shadow-sm ${transitionClass} ${
              revealed ? "text-xs" : "text-sm"
            }`}
          >
            Say hello to your personal{" "}
            <span className="text-[#3B82F6] font-semibold">Fitness &amp; Wellness</span>{" "}
            Coach.
          </p>
        </div>

        {/* Upward Swipe Indicator (visible before reveal) */}
        {!revealed && (
          <button
            type="button"
            onClick={triggerReveal}
            aria-label="Swipe up to continue"
            className="absolute bottom-6 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 text-white/85 hover:text-white focus:outline-none"
          >
            <ChevronsUp className={`w-5 h-5 text-[#3B82F6] ${reducedMotion ? "" : "animate-bounce"}`} />
            <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/80">
              Swipe up
            </span>
          </button>
        )}
      </div>

      {/* Revealed Authentication Sheet Underneath */}
      <div
        aria-hidden={!revealed}
        className={`relative z-20 w-full bg-[#0E181C] border-t border-white/10 px-6 pt-6 pb-8 ${transitionClass} ${
          revealed
            ? "translate-y-0 opacity-100"
            : "translate-y-full opacity-0 pointer-events-none"
        }`}
      >
        <div className="mb-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#3B82F6]">
            Begin your training
          </p>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-white">
            Welcome to DOJO
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Access your workouts, nutrition targets, and posture coach.
          </p>
        </div>

        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={onLogin}
            className="w-full h-12 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold uppercase tracking-[0.14em] flex items-center justify-center gap-2 transition-colors active:scale-[0.99]"
          >
            <span>LOGIN</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onNext}
            className="w-full h-12 rounded-lg border border-white/25 bg-white/[0.04] hover:bg-white/[0.09] text-white text-xs font-bold uppercase tracking-[0.14em] flex items-center justify-center gap-2 transition-colors active:scale-[0.99]"
          >
            <span>SIGN UP FOR FREE</span>
          </button>
        </div>
      </div>
    </div>
  );
};
