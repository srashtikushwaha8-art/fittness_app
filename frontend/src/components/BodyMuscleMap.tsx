import React from "react";
import { Box } from "lucide-react";
import { MuscleZone } from "../types";

interface BodyMuscleMapProps {
  zone: MuscleZone;
  targetLabel: string;
}

export const BodyMuscleMap: React.FC<BodyMuscleMapProps> = ({ zone, targetLabel }) => {
  const isGlutes = zone === "glutes";
  const isQuads = zone === "quads";
  const isChest = zone === "chest";
  const isBack = zone === "back";
  const isCore = zone === "core";
  const isShoulders = zone === "shoulders";

  return (
    <div className="relative flex flex-col items-center justify-center rounded-2xl inset-field border border-white/[0.06] p-3">
      {/* Stylized Human Figure Illustration (No real photo) */}
      <svg
        viewBox="0 0 140 240"
        className="w-28 h-48"
        role="img"
        aria-label={`Body diagram highlighting ${targetLabel}`}
      >
        {/* Head */}
        <circle cx="70" cy="24" r="14" fill="#1E293B" stroke="#334155" strokeWidth="1.5" />

        {/* Neck */}
        <rect x="64" y="37" width="12" height="10" rx="4" fill="#1E293B" />

        {/* Shoulders */}
        <path
          d="M36 52 C45 45, 95 45, 104 52 L108 68 L95 70 L92 58 L48 58 L45 70 L32 68 Z"
          fill={isShoulders ? "#10B981" : "#1E293B"}
          stroke={isShoulders ? "#34D399" : "#334155"}
          strokeWidth="1.5"
        />

        {/* Torso / Chest / Back */}
        <path
          d="M46 56 L94 56 L88 94 L52 94 Z"
          fill={isChest || isBack ? "#10B981" : "#1E293B"}
          stroke={isChest || isBack ? "#34D399" : "#334155"}
          strokeWidth="1.5"
        />

        {/* Core / Abs */}
        <path
          d="M52 95 L88 95 L84 128 L56 128 Z"
          fill={isCore ? "#10B981" : "#1E293B"}
          stroke={isCore ? "#34D399" : "#334155"}
          strokeWidth="1.5"
        />

        {/* Left & Right Arms */}
        <rect x="28" y="68" width="13" height="54" rx="6" fill="#1E293B" stroke="#334155" strokeWidth="1.5" />
        <rect x="99" y="68" width="13" height="54" rx="6" fill="#1E293B" stroke="#334155" strokeWidth="1.5" />

        {/* Glutes / Hips */}
        <path
          d="M53 129 L87 129 L91 150 L49 150 Z"
          fill={isGlutes ? "#10B981" : "#1E293B"}
          stroke={isGlutes ? "#34D399" : "#334155"}
          strokeWidth="1.5"
        />

        {/* Quads / Upper Legs */}
        <rect
          x="48"
          y="151"
          width="19"
          height="42"
          rx="8"
          fill={isQuads ? "#10B981" : "#1E293B"}
          stroke={isQuads ? "#34D399" : "#334155"}
          strokeWidth="1.5"
        />
        <rect
          x="73"
          y="151"
          width="19"
          height="42"
          rx="8"
          fill={isQuads ? "#10B981" : "#1E293B"}
          stroke={isQuads ? "#34D399" : "#334155"}
          strokeWidth="1.5"
        />

        {/* Calves */}
        <rect x="50" y="195" width="15" height="36" rx="7" fill="#1E293B" stroke="#334155" strokeWidth="1.5" />
        <rect x="75" y="195" width="15" height="36" rx="7" fill="#1E293B" stroke="#334155" strokeWidth="1.5" />
      </svg>

      {/* Clear placeholder slot for future 3D or Video integration */}
      <span className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/[0.04] border border-white/10 text-[9px] font-medium text-slate-400">
        <Box className="w-2.5 h-2.5 text-emerald-400" />
        3D / Video Plug-in Slot
      </span>
    </div>
  );
};
