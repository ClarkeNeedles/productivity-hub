"use client";

import { useId, useMemo, useState } from "react";
import { useLifeScoreStore } from "@/providers/module-stores-provider";
import { getDailyWeightedHistory } from "@/stores/life-score-store";

const AXIS_SCORES = [0, 25, 50, 75, 100];
const MONTH_LABELS = [
  { month: "01", label: "Jan" },
  { month: "04", label: "Apr" },
  { month: "07", label: "Jul" },
  { month: "10", label: "Oct" },
];
const PLOT = { left: 42, top: 12, width: 698, height: 190 };
const DAY_MS = 86_400_000;
type GraphType = "Weekly" | "Monthly";
const PERIOD_DATE = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

function getPeriodAverages(history: ReturnType<typeof getDailyWeightedHistory>, type: GraphType) {
  const periods = new Map<number, { sum: number; count: number }>();
  for (const { date, score } of history) {
    const day = new Date(`${date}T00:00:00Z`);
    if (!Number.isFinite(day.getTime())) continue;

    const daysSinceMonday = (day.getUTCDay() + 6) % 7;
    const start =
      type === "Weekly"
        ? day.getTime() - daysSinceMonday * DAY_MS
        : Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), 1);
    const totals = periods.get(start) ?? { sum: 0, count: 0 };
    periods.set(start, { sum: totals.sum + score, count: totals.count + 1 });
  }

  return Array.from(periods, ([start, { sum, count }]) => ({
    start,
    end:
      type === "Weekly"
        ? start + 6 * DAY_MS
        : Date.UTC(new Date(start).getUTCFullYear(), new Date(start).getUTCMonth() + 1, 0),
    average: sum / count,
    count,
  }));
}

export function LifeScoreGraphMetric() {
  const modules = useLifeScoreStore((state) => state.modules);
  const [selectedYear, setSelectedYear] = useState<string>();
  const [type, setType] = useState<GraphType>("Weekly");
  const typeInputId = useId();
  const yearInputId = useId();
  const history = useMemo(() => getDailyWeightedHistory(modules), [modules]);
  const periods = useMemo(() => getPeriodAverages(history, type), [history, type]);
  const years = useMemo(
    () => [...new Set(history.map(({ date }) => date.slice(0, 4)))].sort().reverse(),
    [history]
  );
  const year = selectedYear && years.includes(selectedYear) ? selectedYear : years[0];
  const yearStart = Date.UTC(Number(year), 0, 1);
  const yearEnd = Date.UTC(Number(year), 11, 31);
  const x = (time: number) => PLOT.left + ((time - yearStart) / (yearEnd - yearStart)) * PLOT.width;
  const y = (score: number) => PLOT.top + (1 - score / 100) * PLOT.height;

  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const points = periods
    .filter(({ start, end }) => start <= yearEnd && end >= yearStart)
    .map((period) => ({
      ...period,
      time: (Math.max(period.start, yearStart) + Math.min(period.end, yearEnd)) / 2,
    }));
  const line = points
    .map(({ start, time, average }, index) => {
      const previous = points[index - 1];
      const command = previous && start === previous.end + DAY_MS ? "L" : "M";
      return `${command}${x(time)},${y(average)}`;
    })
    .join(" ");

  return (
    <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm sm:p-6 dark:border-slate-800/60 dark:bg-slate-900/40">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-bold tracking-wider text-slate-900 uppercase dark:text-white">
          {type} Life Score Averages
        </h2>
        {year && (
          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
            <label htmlFor={typeInputId}>Type</label>
            <select
              id={typeInputId}
              value={type}
              onChange={(event) => setType(event.target.value === "Monthly" ? "Monthly" : "Weekly")}
              className="me-2 rounded-lg border border-slate-200 bg-white px-2 py-1 dark:border-slate-700 dark:bg-slate-900"
            >
              <option>Weekly</option>
              <option>Monthly</option>
            </select>
            <label htmlFor={yearInputId}>Year</label>
            <select
              id={yearInputId}
              value={year}
              onChange={(event) => setSelectedYear(event.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1 dark:border-slate-700 dark:bg-slate-900"
            >
              {years.map((availableYear) => (
                <option key={availableYear}>{availableYear}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {points.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
          No scored {type === "Weekly" ? "weeks" : "months"} match the current contributing modules.
        </p>
      ) : (
        <svg
          role="img"
          aria-label={`${type} Life Score averages in ${year}, on a scale from 0 to 100`}
          viewBox="0 0 752 228"
          className="block h-auto w-full"
        >
          {AXIS_SCORES.map((score) => (
            <g key={score}>
              <line
                x1={PLOT.left}
                x2={PLOT.left + PLOT.width}
                y1={y(score)}
                y2={y(score)}
                className="stroke-slate-200 dark:stroke-slate-700"
              />
              <text
                x={PLOT.left - 8}
                y={y(score) + 4}
                textAnchor="end"
                className="fill-slate-600 text-sm dark:fill-slate-400"
              >
                {score}
              </text>
            </g>
          ))}
          {MONTH_LABELS.map(({ month, label }) => (
            <text
              key={month}
              x={x(Date.parse(`${year}-${month}-01T00:00:00Z`))}
              y={PLOT.top + PLOT.height + 20}
              textAnchor="middle"
              className="fill-slate-600 text-sm dark:fill-slate-400"
            >
              {label}
            </text>
          ))}
          <path
            d={line}
            fill="none"
            strokeWidth={2}
            strokeLinejoin="round"
            className="stroke-blue-600 dark:stroke-blue-400"
          />
          {points.map(({ start, end, average, count, time }) => (
            <circle
              key={start}
              cx={x(time)}
              cy={y(average)}
              r={4}
              className="fill-blue-600 dark:fill-blue-400"
            >
              <title>
                {`${PERIOD_DATE.format(start)}–${PERIOD_DATE.format(end)} · ${Math.round(average)} average · ${count} of ${(end - start) / DAY_MS + 1} days scored${start <= today && today <= end ? " · In progress" : ""}`}
              </title>
            </circle>
          ))}
        </svg>
      )}
    </section>
  );
}
