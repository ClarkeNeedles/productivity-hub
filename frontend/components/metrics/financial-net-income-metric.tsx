"use client";

import { useMemo } from "react";
import { useFinancialTrackerStore } from "@/providers/module-stores-provider";

export type DateRange = {
  start: string;
  end: string;
};

function formatDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getCurrentMonthRange(): DateRange {
  const today = new Date();
  return {
    start: formatDateKey(new Date(today.getFullYear(), today.getMonth(), 1)),
    end: formatDateKey(new Date(today.getFullYear(), today.getMonth() + 1, 0)),
  };
}

function formatAmount(amountCents: number): string {
  return (Math.abs(amountCents) / 100).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatSignedAmount(amountCents: number): string {
  const prefix = amountCents > 0 ? "+" : amountCents < 0 ? "-" : "";
  return `${prefix}$${formatAmount(amountCents)}`;
}

interface FinancialNetIncomeMetricProps {
  dateRange?: DateRange;
  compact?: boolean;
}

export function FinancialNetIncomeMetric({
  dateRange,
  compact = true,
}: FinancialNetIncomeMetricProps) {
  const entries = useFinancialTrackerStore((state) => state.entries);

  const activeRange = useMemo(
    () => dateRange ?? getCurrentMonthRange(),
    [dateRange]
  );

  const { totalRevenueCents, totalExpenseCents, netIncomeCents } = useMemo(() => {
    const { start, end } = activeRange;
    let revenue = 0;
    let expense = 0;

    if (start <= end) {
      for (const entry of entries) {
        if (entry.date < start || entry.date > end) continue;
        if (entry.type === "revenue") revenue += entry.amountCents;
        else if (entry.type === "expense") expense += entry.amountCents;
      }
    }

    return {
      totalRevenueCents: revenue,
      totalExpenseCents: expense,
      netIncomeCents: revenue - expense,
    };
  }, [activeRange, entries]);

  if (compact) {
    return (
      <div className="rounded-xl border border-slate-100 bg-white p-5 shadow-sm dark:border-slate-800/60 dark:bg-slate-900/40">
        <span className="text-[0.68rem] font-bold tracking-[0.15em] text-slate-400 uppercase dark:text-slate-500">
          This Month · Net Income
        </span>
        <p
          className={`mt-1 text-3xl font-black tabular-nums ${
            netIncomeCents > 0
              ? "text-emerald-600 dark:text-emerald-400"
              : netIncomeCents < 0
                ? "text-red-600 dark:text-red-400"
                : "text-slate-800 dark:text-white"
          }`}
        >
          {formatSignedAmount(netIncomeCents)}
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm tabular-nums">
          <span className="font-medium text-emerald-600 dark:text-emerald-400">
            +${formatAmount(totalRevenueCents)} in
          </span>
          <span className="text-slate-300 dark:text-slate-700">·</span>
          <span className="font-medium text-red-600 dark:text-red-400">
            -${formatAmount(totalExpenseCents)} out
          </span>
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <div className="rounded-xl border border-slate-100 p-3 dark:border-slate-800/80">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Net Income
        </p>
        <p
          className={`mt-1 text-lg font-bold tabular-nums ${
            netIncomeCents > 0
              ? "text-emerald-600 dark:text-emerald-400"
              : netIncomeCents < 0
                ? "text-red-600 dark:text-red-400"
                : "text-slate-900 dark:text-slate-100"
          }`}
        >
          {formatSignedAmount(netIncomeCents)}
        </p>
      </div>

      <div className="rounded-xl border border-slate-100 p-3 dark:border-slate-800/80">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Revenues
        </p>
        <p className="mt-1 text-lg font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
          +${formatAmount(totalRevenueCents)}
        </p>
      </div>

      <div className="rounded-xl border border-slate-100 p-3 dark:border-slate-800/80">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Expenses
        </p>
        <p className="mt-1 text-lg font-bold text-red-600 tabular-nums dark:text-red-400">
          -${formatAmount(totalExpenseCents)}
        </p>
      </div>
    </div>
  );
}
