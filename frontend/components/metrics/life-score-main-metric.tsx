"use client";

import { useMemo } from "react";
import { MODULE_LIST } from "@/configs/add-module-config";
import { USER_MODULE_IDS } from "@/configs/modules-config";
import { useLifeScoreStore } from "@/providers/module-stores-provider";
import { getDailyWeightedHistory, type LifeScoreModulesMap } from "@/stores/life-score-store";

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

export interface ModuleLifeScoreRow extends OverallLifeScoreSummary {
  moduleId: string;
  title: string;
}

type ScoreTotals = {
  sum: number;
  count: number;
};

function getLocalDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getWeekStart(dateKey: string): string {
  const date = new Date(`${dateKey}T00:00:00Z`);
  const daysSinceMonday = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - daysSinceMonday);
  return date.toISOString().slice(0, 10);
}

function addScore(totals: ScoreTotals, score: number) {
  totals.sum += score;
  totals.count += 1;
}

function addPeriodScore(periods: Map<string, ScoreTotals>, key: string, score: number) {
  const totals = periods.get(key) ?? { sum: 0, count: 0 };
  addScore(totals, score);
  periods.set(key, totals);
}

function getAverage(totals?: ScoreTotals): number | null {
  return totals?.count ? totals.sum / totals.count : null;
}

function summarizePeriods(
  periods: Map<string, ScoreTotals>,
  currentKey: string
): ScorePeriodMetrics {
  const history = { sum: 0, count: 0 };
  let best: number | null = null;

  for (const [key, totals] of periods) {
    if (key > currentKey) continue;

    const average = totals.sum / totals.count;
    addScore(history, average);
    best = best === null ? average : Math.max(best, average);
  }

  return {
    current: getAverage(periods.get(currentKey)),
    allTimeAverage: getAverage(history),
    allTimeBest: best,
  };
}

function summarizeHistory(entries: Iterable<readonly [string, number]>, today: string) {
  const weekStart = getWeekStart(today);
  const month = today.slice(0, 7);
  const weeks = new Map<string, ScoreTotals>();
  const months = new Map<string, ScoreTotals>();
  const days = { sum: 0, count: 0 };
  let todayScore: number | null = null;
  let bestDay: number | null = null;

  for (const [date, score] of entries) {
    if (date > today || !Number.isFinite(Date.parse(`${date}T00:00:00Z`))) continue;

    addScore(days, score);
    bestDay = bestDay === null ? score : Math.max(bestDay, score);
    if (date === today) todayScore = score;

    addPeriodScore(weeks, getWeekStart(date), score);
    addPeriodScore(months, date.slice(0, 7), score);
  }

  return {
    day: { current: todayScore, allTimeAverage: getAverage(days), allTimeBest: bestDay },
    week: summarizePeriods(weeks, weekStart),
    month: summarizePeriods(months, month),
  };
}

function getLifeScoreSummary(savedModules: LifeScoreModulesMap, today: string) {
  const overall = summarizeHistory(
    getDailyWeightedHistory(savedModules).map(({ date, score }) => [date, score] as const),
    today
  );
  const modules: ModuleLifeScoreRow[] = [];
  for (const moduleId of USER_MODULE_IDS) {
    const moduleData = savedModules[moduleId];
    if (!moduleData?.isActive || moduleData.weight <= 0) continue;

    modules.push({
      moduleId,
      title: MODULE_LIST[moduleId].title,
      ...summarizeHistory(Object.entries(moduleData.scores), today),
    });
  }

  return { overall, modules };
}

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

  const renderMarkerTick = (markerScore: number, colorClass: string, title: string) => {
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
          {averageMarker !== null &&
            renderMarkerTick(
              averageMarker,
              "stroke-slate-500 dark:stroke-slate-400",
              `Average: ${Math.round(averageMarker)}`
            )}

          {/* All-Time Best Marker */}
          {bestMarker !== null &&
            renderMarkerTick(
              bestMarker,
              "stroke-amber-500 dark:stroke-amber-400",
              `Best: ${Math.round(bestMarker)}`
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

      {/* Marker Readout */}
      {(averageMarker !== null || bestMarker !== null) && (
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

export function LifeScoreMainMetric() {
  const savedModules = useLifeScoreStore((state) => state.modules);
  const error = useLifeScoreStore((state) => state.error);
  const today = getLocalDateKey();
  const { overall, modules } = useMemo(
    () => getLifeScoreSummary(savedModules, today),
    [savedModules, today]
  );

  return (
    <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm sm:p-6 dark:border-slate-800/60 dark:bg-slate-900/40">
      {/* Header & Marker Legend */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold tracking-wider text-slate-900 uppercase dark:text-white">
            Life Score Overview
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            History matching the current contributing modules
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-0.5 rounded-full bg-slate-500 dark:bg-slate-400" />
            Avg
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-0.5 rounded-full bg-amber-500 dark:bg-amber-400" />
            Best
          </span>
        </div>
      </div>

      {error && (
        <p role="alert" className="mb-4 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}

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
                    <SemiCircleGauge
                      value={mod.day.current}
                      averageMarker={mod.day.allTimeAverage}
                      bestMarker={mod.day.allTimeBest}
                      size="sm"
                    />
                  </div>

                  <div className="flex flex-col items-center">
                    <span className="mb-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase sm:hidden dark:text-slate-500">
                      Week
                    </span>
                    <SemiCircleGauge
                      value={mod.week.current}
                      averageMarker={mod.week.allTimeAverage}
                      bestMarker={mod.week.allTimeBest}
                      size="sm"
                    />
                  </div>

                  <div className="flex flex-col items-center">
                    <span className="mb-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase sm:hidden dark:text-slate-500">
                      Month
                    </span>
                    <SemiCircleGauge
                      value={mod.month.current}
                      averageMarker={mod.month.allTimeAverage}
                      bestMarker={mod.month.allTimeBest}
                      size="sm"
                    />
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
