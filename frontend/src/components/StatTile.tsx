import React from "react";

interface StatTileProps {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  unit?: string;
  accentColor?: string;
}

export const StatTile: React.FC<StatTileProps> = ({
  icon,
  label,
  value,
  unit,
  accentColor = "text-emerald-400 bg-emerald-500/15",
}) => {
  return (
    <div className="rounded-2xl glass-card p-3.5 flex flex-col gap-2.5 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${accentColor}`}>
          {icon}
        </span>
        <span className="text-[11px] font-medium text-slate-400 truncate">{label}</span>
      </div>
      <div className="flex items-baseline gap-1">
        <span className="text-2xl font-bold tracking-tight text-white tabular-nums">
          {value}
        </span>
        {unit && <span className="text-xs font-medium text-slate-400">{unit}</span>}
      </div>
    </div>
  );
};
