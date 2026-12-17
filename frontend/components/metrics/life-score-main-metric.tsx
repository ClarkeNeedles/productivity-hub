"use client";

export interface ScorePeriodMetrics {
  current: number | null; // 0 - 100
  allTimeAverage: number | null;
  allTimeBest: number | null;
}

export interface OverallLifeScoreSummary {
  day: ScorePeriodMetrics;
  week: ScorePeriodMetrics;
  month: ScorePeriodMetrics;
}

export interface ModuleLifeScoreRow {
  moduleId: string;
  title: string;
  day: number | null;
  week: number | null;
  month: number | null;
}

// Temporary mock data until wired to useLifeScoreStore
const MOCK_OVERALL_SCORE: OverallLifeScoreSummary = {
  day: { current: 95, allTimeAverage: 74, allTimeBest: 96 },
  week: { current: 78, allTimeAverage: 71, allTimeBest: 91 },
  month: { current: 75, allTimeAverage: 69, allTimeBest: 88 },
};

const MOCK_MODULE_SCORES: ModuleLifeScoreRow[] = [
  {
    moduleId: "habit-tracker",
    title: "Habit Tracker",
    day: 85,
    week: 80,
    month: 76,
  },
  {
    moduleId: "streak-counter",
    title: "Streak Counter",
    day: 90,
    week: 86,
    month: 82,
  },
  {
    moduleId: "financial-tracker",
    title: "Financial Tracker",
    day: 71,
    week: 68,
    month: 67,
  },
];

function getScoreStrokeColor(score: number | null): string {
  if (score === null) return "stroke-slate-300 dark:stroke-slate-700";
  if (Math.round(score) >= 100) {
    return "stroke-blue-500 drop-shadow-[0_1px_3px_rgba(59,130,246,0.35)]";
  }
  if (score >= 80) return "stroke-emerald-500 dark:stroke-emerald-400";
  if (score >= 50) return "stroke-amber-500 dark:stroke-amber-400";
  return "stroke-rose-500 dark:stroke-rose-400";
}


function clampScore(value: number): number {
  return Math.min(100, Math.max(0, value));
}

function roundCoord(value: number): number {
  return Math.round(value * 100) / 100;
}

function getArcPoint(cx: number, cy: number, radius: number, score: number) {
  const angleRad = Math.PI * (1 - clampScore(score) / 100);
  return {
    x: roundCoord(cx + radius * Math.cos(angleRad)),
    y: roundCoord(cy - radius * Math.sin(angleRad)),
  };
}


interface SemiCircleGaugeProps {
  value: number | null;
  label?: string;
  sublabel?: string;
  averageMarker?: number | null;
  bestMarker?: number | null;
  size?: "lg" | "sm";
}

export function SemiCircleGauge({
  value,
  label,
  sublabel,
  averageMarker = null,
  bestMarker = null,
  size = "lg",
}: SemiCircleGaugeProps) {
  const isLarge = size === "lg";
  const width = isLarge ? 168 : 88;
  const height = isLarge ? 96 : 52;
  const cx = width / 2;
  const cy = isLarge ? 84 : 45;
  const radius = isLarge ? 66 : 34;
  const strokeWidth = isLarge ? 12 : 7;

  const arcLength = Math.PI * radius;
  const normalizedValue = value !== null ? clampScore(value) : 0;
  const progressLength = (normalizedValue / 100) * arcLength;

  const trackPath = `M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`;

  const renderMarkerTick = (
    markerScore: number,
    colorClass: string,
    title: string
  ) => {
    const inner = getArcPoint(cx, cy, radius - strokeWidth * 0.72, markerScore);
    const outer = getArcPoint(cx, cy, radius + strokeWidth * 0.72, markerScore);

    return (
      <line
        x1={inner.x}
        y1={inner.y}
        x2={outer.x}
        y2={outer.y}
        strokeWidth={2.5}
        strokeLinecap="round"
        className={colorClass}
      >
        <title>{title}</title>
      </line>
    );
  };

  return (
    <div className="flex flex-col items-center">
      {label && (
        <span
          className={`font-bold tracking-wider uppercase ${
            isLarge
              ? "mb-1 text-xs text-slate-700 dark:text-slate-200"
              : "mb-0.5 text-[10px] text-slate-400 dark:text-slate-500"
          }`}
        >
          {label}
        </span>
      )}

      <div className="relative flex items-end justify-center">
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          className="overflow-visible"
          role="img"
          aria-label={`${label ?? "Life score"}: ${value ?? "No data"}`}
        >
          {/* Background Track */}
          <path
            d={trackPath}
            fill="none"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            className="stroke-slate-100 dark:stroke-slate-800"
          />

          {/* Active Score Arc */}
          {value !== null && value > 0 && (
            <path
              d={trackPath}
              fill="none"
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={`${progressLength} ${arcLength}`}
              className={`transition-all duration-500 ${getScoreStrokeColor(value)}`}
            />
          )}

          {/* All-Time Average Marker */}
          {isLarge &&
            averageMarker !== null &&
            renderMarkerTick(
              averageMarker,
              "stroke-slate-500 dark:stroke-slate-400",
              `All-time average: ${Math.round(averageMarker)}`
            )}

          {/* All-Time Best Marker */}
          {isLarge &&
            bestMarker !== null &&
            renderMarkerTick(
              bestMarker,
              "stroke-amber-500 dark:stroke-amber-400",
              `All-time best: ${Math.round(bestMarker)}`
            )}
        </svg>

        {/* Center Score Readout */}
        <div
          className={`pointer-events-none absolute flex flex-col items-center ${
            isLarge ? "bottom-1" : "bottom-0"
          }`}
        >
          <span
            className={`font-black tracking-tight text-slate-900 tabular-nums dark:text-white ${
              isLarge ? "text-3xl" : "text-sm"
            }`}
          >
            {value !== null ? Math.round(value) : "—"}
          </span>
        </div>
      </div>

      {sublabel && (
        <span className="mt-1 text-[11px] font-medium text-slate-400 dark:text-slate-500">
          {sublabel}
        </span>
      )}

      {/* Marker Readout Footer for Large Gauges */}
      {isLarge && (averageMarker !== null || bestMarker !== null) && (
        <div className="mt-2 flex items-center gap-3 text-[11px] font-medium tabular-nums">
          {averageMarker !== null && (
            <span className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
              Avg {Math.round(averageMarker)}
            </span>
          )}
          {bestMarker !== null && (
            <span className="flex items-center gap-1 text-amber-600 dark:text-amber-400">
              Best {Math.round(bestMarker)}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

interface LifeScoreMainMetricProps {
  overall?: OverallLifeScoreSummary;
  modules?: ModuleLifeScoreRow[];
}

export function LifeScoreMainMetric({
  overall = MOCK_OVERALL_SCORE,
  modules = MOCK_MODULE_SCORES,
}: LifeScoreMainMetricProps) {
  return (
    <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm sm:p-6 dark:border-slate-800/60 dark:bg-slate-900/40">
      {/* Header & Marker Legend */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold tracking-wider text-slate-900 uppercase dark:text-white">
            Life Score Overview
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Combined performance across active modules
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-0.5 rounded-full bg-slate-500 dark:bg-slate-400" />
            All-time avg
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-0.5 rounded-full bg-amber-500 dark:bg-amber-400" />
            All-time best
          </span>
        </div>
      </div>

      {/* Primary Overall Gauges (Today, This Week, This Month) */}
      <div className="grid grid-cols-1 gap-6 pb-6 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-100 p-4 dark:border-slate-800/80">
          <SemiCircleGauge
            label="Today"
            sublabel="Current day"
            value={overall.day.current}
            averageMarker={overall.day.allTimeAverage}
            bestMarker={overall.day.allTimeBest}
            size="lg"
          />
        </div>

        <div className="rounded-xl border border-slate-100 p-4 dark:border-slate-800/80">
          <SemiCircleGauge
            label="This Week"
            sublabel="Daily average"
            value={overall.week.current}
            averageMarker={overall.week.allTimeAverage}
            bestMarker={overall.week.allTimeBest}
            size="lg"
          />
        </div>

        <div className="rounded-xl border border-slate-100 p-4 dark:border-slate-800/80">
          <SemiCircleGauge
            label="This Month"
            sublabel="Daily average"
            value={overall.month.current}
            averageMarker={overall.month.allTimeAverage}
            bestMarker={overall.month.allTimeBest}
            size="lg"
          />
        </div>
      </div>

      {/* Per-Module Breakdown Rows (Day, Week, Month horizontally per row) */}
      <div className="border-t border-slate-100 pt-5 dark:border-slate-800/80">
        <div className="mb-3 hidden grid-cols-4 items-center px-3 text-[11px] font-bold tracking-wider text-slate-400 uppercase sm:grid dark:text-slate-500">
          <span>Module</span>
          <span className="text-center">Today</span>
          <span className="text-center">This Week</span>
          <span className="text-center">This Month</span>
        </div>

        {modules.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
            No active modules contributing to Life Score yet.
          </p>
        ) : (
          <div className="space-y-3">
            {modules.map((mod) => (
              <div
                key={mod.moduleId}
                className="grid grid-cols-1 items-center gap-4 rounded-xl border border-slate-100 p-3 sm:grid-cols-4 sm:gap-2 sm:px-3 sm:py-2.5 dark:border-slate-800/80"
              >
                <div className="text-center sm:text-left">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {mod.title}
                  </h3>
                </div>

                <div className="grid grid-cols-3 gap-2 sm:col-span-3">
                  <div className="flex flex-col items-center">
                    <span className="mb-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase sm:hidden dark:text-slate-500">
                      Today
                    </span>
                    <SemiCircleGauge value={mod.day} size="sm" />
                  </div>

                  <div className="flex flex-col items-center">
                    <span className="mb-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase sm:hidden dark:text-slate-500">
                      Week
                    </span>
                    <SemiCircleGauge value={mod.week} size="sm" />
                  </div>

                  <div className="flex flex-col items-center">
                    <span className="mb-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase sm:hidden dark:text-slate-500">
                      Month
                    </span>
                    <SemiCircleGauge value={mod.month} size="sm" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

