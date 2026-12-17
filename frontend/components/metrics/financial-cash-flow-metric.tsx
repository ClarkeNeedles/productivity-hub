"use client";

import { useMemo, useState } from "react";
import {
  FinancialNetIncomeMetric,
  getCurrentMonthRange,
  type DateRange,
} from "./financial-net-income-metric";
import { FinancialExpenseBreakdownMetric } from "./financial-expense-breakdown-metric";

function parseDateKey(dateKey: string): Date {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function diffDaysInclusive(startKey: string, endKey: string): number {
  if (endKey < startKey) return 0;
  const start = parseDateKey(startKey);
  const end = parseDateKey(endKey);
  const msPerDay = 1000 * 60 * 60 * 24;
  return Math.round((end.getTime() - start.getTime()) / msPerDay) + 1;
}

export function FinancialCashFlowMetric() {
  const [dateRange, setDateRange] = useState<DateRange>(() =>
    getCurrentMonthRange()
  );

  const totalDays = useMemo(
    () => diffDaysInclusive(dateRange.start, dateRange.end),
    [dateRange]
  );

  const handleDateChange = (field: "start" | "end", value: string) => {
    if (!value) return;
    setDateRange((prev) => {
      const next = { ...prev, [field]: value };
      if (next.end < next.start) {
        return { start: value, end: value };
      }
      return next;
    });
  };

  return (
    <section className="rounded-2xl border border-slate-100 bg-white p-3 shadow-sm sm:p-5 dark:border-slate-800/60 dark:bg-slate-900/40">
      {/* Header & Shared Date Range Selector */}
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold tracking-wider text-slate-900 uppercase dark:text-white">
            Cash Flow & Expenses
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {totalDays} {totalDays === 1 ? "day" : "days"} · posted entries
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span>From</span>
            <input
              type="date"
              value={dateRange.start}
              onChange={(e) => handleDateChange("start", e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 tabular-nums focus:border-slate-400 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-500"
            />
          </label>

          <label className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span>To</span>
            <input
              type="date"
              value={dateRange.end}
              onChange={(e) => handleDateChange("end", e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 tabular-nums focus:border-slate-400 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-500"
            />
          </label>
        </div>
      </div>

      {/* Combined Metrics Driven by the Same Date Range */}
      <div className="space-y-5">
        <FinancialNetIncomeMetric dateRange={dateRange} compact={false}/>
        <FinancialExpenseBreakdownMetric dateRange={dateRange} />
      </div>
    </section>
  );
}
