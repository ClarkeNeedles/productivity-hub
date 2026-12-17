"use client";

import { useMemo } from "react";
import { useFinancialTrackerStore } from "@/providers/module-stores-provider";
import {
  getCurrentMonthRange,
  type DateRange,
} from "./financial-net-income-metric";

type CategoryBreakdownItem = {
  category: string;
  totalCents: number;
  percentage: number;
  color: string;
};

const SLICE_COLORS = [
  "#10b981", // emerald-500
  "#3b82f6", // blue-500
  "#f59e0b", // amber-500
  "#8b5cf6", // violet-500
  "#ec4899", // pink-500
  "#06b6d4", // cyan-500
  "#f97316", // orange-500
  "#64748b", // slate-500
];

function formatAmount(amountCents: number): string {
  return (Math.abs(amountCents) / 100).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

interface FinancialExpenseBreakdownMetricProps {
  dateRange?: DateRange;
}

export function FinancialExpenseBreakdownMetric({
  dateRange,
}: FinancialExpenseBreakdownMetricProps) {
  const entries = useFinancialTrackerStore((state) => state.entries);

  const activeRange = useMemo(
    () => dateRange ?? getCurrentMonthRange(),
    [dateRange]
  );

  const { totalExpenseCents, categories } = useMemo(() => {
    const { start, end } = activeRange;
    let total = 0;

    const categoryMap = new Map<string, { category: string; totalCents: number }>();

    if (start <= end) {
      for (const entry of entries) {
        if (entry.date < start || entry.date > end) continue;
        if (entry.type !== "expense") continue;

        total += entry.amountCents;

        const name = entry.category.trim() || "Uncategorized";
        const key = name.toLowerCase();
        const existing = categoryMap.get(key);

        if (existing) {
          existing.totalCents += entry.amountCents;
        } else {
          categoryMap.set(key, { category: name, totalCents: entry.amountCents });
        }
      }
    }

    const sortedCategories: CategoryBreakdownItem[] = Array.from(categoryMap.values())
      .filter((item) => item.totalCents > 0)
      .sort((a, b) => b.totalCents - a.totalCents)
      .map((item, idx) => ({
        ...item,
        percentage: total > 0 ? Math.round((item.totalCents / total) * 100) : 0,
        color: SLICE_COLORS[idx % SLICE_COLORS.length],
      }));

    return {
      totalExpenseCents: total,
      categories: sortedCategories,
    };
  }, [activeRange, entries]);

  const radius = 54;
  const strokeWidth = 18;
  const circumference = 2 * Math.PI * radius;
  let cumulativeFraction = 0;

  return (
    <div>
      <h3 className="mb-3 text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
        Expense Breakdown
      </h3>

      {categories.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
          No posted expenses in this period.
        </p>
      ) : (
        <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
          {/* SVG Donut Chart */}
          <div className="relative h-36 w-36 shrink-0">
            <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
              {categories.map((item) => {
                const fraction =
                  totalExpenseCents > 0 ? item.totalCents / totalExpenseCents : 0;
                const dashLength = fraction * circumference;
                const dashOffset = -cumulativeFraction * circumference;
                cumulativeFraction += fraction;

                return (
                  <circle
                    key={item.category}
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="transparent"
                    stroke={item.color}
                    strokeWidth={strokeWidth}
                    strokeDasharray={`${dashLength} ${circumference}`}
                    strokeDashoffset={dashOffset}
                  />
                );
              })}
            </svg>

            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-[10px] font-medium tracking-wider text-slate-400 uppercase dark:text-slate-500">
                Total
              </span>
              <span className="text-xs font-bold text-slate-900 tabular-nums dark:text-slate-100">
                ${formatAmount(totalExpenseCents)}
              </span>
            </div>
          </div>

          {/* Category Legend */}
          <ul className="w-full flex-1 space-y-2">
            {categories.map((item) => (
              <li
                key={item.category}
                className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 px-3 py-2 text-xs dark:border-slate-800/80"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                    {item.category}
                  </span>
                  <span className="shrink-0 text-slate-400 tabular-nums dark:text-slate-500">
                    {item.percentage}%
                  </span>
                </div>

                <span className="shrink-0 font-semibold text-slate-700 tabular-nums dark:text-slate-300">
                  ${formatAmount(item.totalCents)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
