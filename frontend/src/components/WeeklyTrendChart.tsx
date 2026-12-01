import React from "react";

interface WeeklyTrendChartProps {
  habitRates: number[]; // 4 percentages (W1..W4)
  energyScore: number;  // 1..5
  motivationScore: number; // 1..5
}

function buildPolylinePoints(values: number[], width: number, height: number, padX = 16, padY = 12): string {
  const usableW = width - padX * 2;
  const usableH = height - padY * 2;
  return values
    .map((val, idx) => {
      const x = padX + (idx / Math.max(1, values.length - 1)) * usableW;
      const clamped = Math.max(0, Math.min(100, val));
      const y = padY + (1 - clamped / 100) * usableH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

export const WeeklyTrendChart: React.FC<WeeklyTrendChartProps> = ({
  habitRates,
  energyScore,
  motivationScore,
}) => {
  const width = 300;
  const height = 100;

  // Derive smooth 4-week mood & motivation curves anchored to current check-in
  const moodSeries = [
    Math.max(30, energyScore * 20 - 15),
    Math.max(35, energyScore * 20 - 8),
    Math.max(40, energyScore * 20 - 4),
    energyScore * 20,
  ];
  const motivationSeries = [
    Math.max(35, motivationScore * 20 - 10),
    Math.max(40, motivationScore * 20 - 5),
    Math.min(100, motivationScore * 20 + 2),
    motivationScore * 20,
  ];

  const habitPts = buildPolylinePoints(habitRates, width, height);
  const moodPts = buildPolylinePoints(moodSeries, width, height);
  const motPts = buildPolylinePoints(motivationSeries, width, height);

  return (
    <div className="flex flex-col gap-3">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-28 overflow-visible">
        {/* Horizontal guide lines */}
        {[25, 50, 75].map((pct) => {
          const y = 12 + (1 - pct / 100) * (height - 24);
          return (
            <line
              key={pct}
              x1={12}
              y1={y}
              x2={width - 12}
              y2={y}
              stroke="rgba(255,255,255,0.06)"
              strokeDasharray="3 3"
            />
          );
        })}

        {/* Mood / Energy Line */}
        <polyline
          fill="none"
          stroke="#6366F1"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={moodPts}
        />

        {/* Motivation Line */}
        <polyline
          fill="none"
          stroke="#EC4899"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={motPts}
        />

        {/* Habit Completion Line */}
        <polyline
          fill="none"
          stroke="#10B981"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={habitPts}
        />

        {/* X-axis Labels */}
        {["W1", "W2", "W3", "W4"].map((label, idx) => {
          const x = 16 + (idx / 3) * (width - 32);
          return (
            <text
              key={label}
              x={x}
              y={height + 4}
              textAnchor="middle"
              fill="#94A3B8"
              fontSize="10"
              fontWeight="600"
            >
              {label}
            </text>
          );
        })}
      </svg>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-center gap-4 text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
          Habits ({habitRates[3]}% W4)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" />
          Energy ({energyScore}/5)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-pink-500" />
          Motivation ({motivationScore}/5)
        </span>
      </div>
    </div>
  );
};
