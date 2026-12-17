"use client";

import { useMemo, useState } from "react";
import { useFinancialTrackerStore } from "@/providers/module-stores-provider";

const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

type MonthlyNetItem = {
  monthIndex: number;
  label: string;
  revenueCents: number;
  expenseCents: number;
  netCents: number;
};

function formatCompactAmount(amountCents: number): string {
  const absDollars = Math.abs(amountCents) / 100;
  if (absDollars >= 1000) {
    return `${(absDollars / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  }
  return absDollars.toFixed(0);
}

function formatFullSignedAmount(amountCents: number): string {
  const prefix = amountCents > 0 ? "+" : amountCents < 0 ? "-" : "";
  const formatted = (Math.abs(amountCents) / 100).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${prefix}$${formatted}`;
}

export function FinancialAnnualNetIncomeMetric() {
  const entries = useFinancialTrackerStore((state) => state.entries);

  const currentYear = useMemo(() => new Date().getFullYear(), []);

  const availableYears = useMemo(() => {
    const years = new Set<number>([currentYear]);
    for (const entry of entries) {
      const year = Number(entry.date.slice(0, 4));
      if (!Number.isNaN(year) && year > 1900) {
        years.add(year);
      }
    }
    return Array.from(years).sort((a, b) => b - a);
  }, [entries, currentYear]);

  const [selectedYear, setSelectedYear] = useState<number>(currentYear);

  const { months, maxAbsCents, yearTotalNetCents } = useMemo(() => {
    const monthlyData: MonthlyNetItem[] = MONTH_LABELS.map((label, idx) => ({
      monthIndex: idx,
      label,
      revenueCents: 0,
      expenseCents: 0,
      netCents: 0,
    }));

    const yearPrefix = `${selectedYear}-`;

    for (const entry of entries) {
      if (!entry.date.startsWith(yearPrefix)) continue;

      const monthIdx = Number(entry.date.slice(5, 7)) - 1;
      if (monthIdx < 0 || monthIdx > 11) continue;

      if (entry.type === "revenue") {
        monthlyData[monthIdx].revenueCents += entry.amountCents;
      } else if (entry.type === "expense") {
        monthlyData[monthIdx].expenseCents += entry.amountCents;
      }
    }

    let maxAbs = 0;
    let totalNet = 0;

    for (const item of monthlyData) {
      item.netCents = item.revenueCents - item.expenseCents;
      totalNet += item.netCents;
      const absVal = Math.abs(item.netCents);
      if (absVal > maxAbs) maxAbs = absVal;
    }

    return {
      months: monthlyData,
      maxAbsCents: maxAbs,
      yearTotalNetCents: totalNet,
    };
  }, [entries, selectedYear]);

  return (
    <section className="rounded-2xl border border-slate-100 bg-white p-3 shadow-sm sm:p-5 dark:border-slate-800/60 dark:bg-slate-900/40">
      {/* Header & Year Selector */}
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold tracking-wider text-slate-900 uppercase dark:text-white">
            Monthly Net Income
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {selectedYear} total:{" "}
            <span
              className={`font-semibold ${
                yearTotalNetCents > 0
                  ? "text-emerald-600 dark:text-emerald-400"
                  : yearTotalNetCents < 0
                    ? "text-red-600 dark:text-red-400"
                    : "text-slate-700 dark:text-slate-300"
              }`}
            >
              {formatFullSignedAmount(yearTotalNetCents)}
            </span>
          </p>
        </div>

        <label className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
          <span>Year</span>
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 tabular-nums focus:border-slate-400 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-500"
          >
            {availableYears.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Diverging Bar Chart */}
      <div className="overflow-x-auto pb-1">
        <div className="min-w-[460px]">
          <div className="grid grid-cols-12 gap-1.5 sm:gap-2">
            {months.map((item) => {
              const isPositive = item.netCents > 0;
              const isNegative = item.netCents < 0;
              const heightPercent =
                maxAbsCents > 0
                  ? Math.max(4, Math.round((Math.abs(item.netCents) / maxAbsCents) * 100))
                  : 0;

              return (
                <div
                  key={item.label}
                  className="flex flex-col items-center"
                  title={`${item.label} ${selectedYear}: ${formatFullSignedAmount(
                    item.netCents
                  )}`}
                >
                  {/* Positive Half (Above $0 Axis) */}
                  <div className="flex h-28 w-full flex-col items-center justify-end pb-1">
                    {isPositive && (
                      <>
                        <span className="mb-1 text-[10px] font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                          +${formatCompactAmount(item.netCents)}
                        </span>
                        <div
                          className="w-full max-w-[26px] rounded-t-md bg-emerald-500 transition-all duration-300 dark:bg-emerald-400"
                          style={{ height: `${heightPercent}%` }}
                        />
                      </>
                    )}
                  </div>

                  {/* Center $0 Baseline */}
                  <div className="h-px w-full bg-slate-200 dark:bg-slate-700/80" />

                  {/* Negative Half (Below $0 Axis) */}
                  <div className="flex h-28 w-full flex-col items-center justify-start pt-1">
                    {isNegative && (
                      <>
                        <div
                          className="w-full max-w-[26px] rounded-b-md bg-red-500 transition-all duration-300 dark:bg-red-400"
                          style={{ height: `${heightPercent}%` }}
                        />
                        <span className="mt-1 text-[10px] font-semibold text-red-600 tabular-nums dark:text-red-400">
                          -${formatCompactAmount(item.netCents)}
                        </span>
                      </>
                    )}
                  </div>

                  {/* Month Label */}
                  <span className="mt-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {item.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
