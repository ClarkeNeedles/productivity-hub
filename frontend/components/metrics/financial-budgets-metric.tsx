"use client";

import { useMemo } from "react";
import { type BudgetPeriod } from "@/stores/financial-tracker-store";
import { useFinancialTrackerStore } from "@/providers/module-stores-provider";

type DateRange = {
  start: string;
  end: string;
};

function formatDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getBudgetRange(period: BudgetPeriod): DateRange {
  const today = new Date();

  if (period === "monthly") {
    return {
      start: formatDateKey(new Date(today.getFullYear(), today.getMonth(), 1)),
      end: formatDateKey(new Date(today.getFullYear(), today.getMonth() + 1, 0)),
    };
  }

  const monday = new Date(today);
  monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);

  return { start: formatDateKey(monday), end: formatDateKey(sunday) };
}

function formatAmount(amountCents: number): string {
  return (amountCents / 100).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function FinancialBudgetsMetric() {
  const entries = useFinancialTrackerStore((state) => state.entries);
  const budgets = useFinancialTrackerStore((state) => state.budgets);

  const budgetRows = useMemo(() => {
    const monthlyRange = getBudgetRange("monthly");
    const weeklyRange = getBudgetRange("weekly");
    const expenseEntries = entries.filter((entry) => entry.type === "expense");

    return budgets.map((budget) => {
      const range = budget.period === "monthly" ? monthlyRange : weeklyRange;

      const spentCents = expenseEntries
        .filter((entry) => {
          if (entry.date < range.start || entry.date > range.end) return false;
          if (entry.category.toLowerCase() !== budget.category.toLowerCase()) return false;

          if (budget.subcategory) {
            return entry.subcategory.toLowerCase() === budget.subcategory.toLowerCase();
          }

          return true;
        })
        .reduce((sum, entry) => sum + entry.amountCents, 0);

      const percentUsed =
        budget.limitCents > 0 ? Math.round((spentCents / budget.limitCents) * 100) : 0;

      return {
        ...budget,
        spentCents,
        progressWidth: Math.min(100, Math.max(0, percentUsed)),
        isOverBudget: percentUsed >= 100,
        isNearLimit: percentUsed >= 85 && percentUsed < 100,
      };
    });
  }, [entries, budgets]);

  return (
    <section className="rounded-2xl border border-slate-100 bg-white p-3 shadow-sm sm:p-5 dark:border-slate-800/60 dark:bg-slate-900/40">
      <h2 className="mb-4 text-sm font-bold tracking-wider text-slate-900 uppercase dark:text-white">
        Budgets
      </h2>

      {budgetRows.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
          No budgets yet. Add one in financial tracker settings.
        </p>
      ) : (
        <div className="space-y-4">
          {budgetRows.map((budget) => (
            <article
              key={budget.id}
              className="rounded-xl border border-slate-100 p-3 sm:p-4 dark:border-slate-800/80"
            >
              <div className="mb-2 flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                <div className="min-w-0 wrap-anywhere">
                  <h3 className="font-semibold text-slate-900 dark:text-slate-100">
                    {budget.category}
                    {budget.subcategory ? ` · ${budget.subcategory}` : ""}
                  </h3>
                  <p className="text-xs text-slate-500 capitalize dark:text-slate-400">
                    {budget.period} {budget.subcategory ? "subcategory" : "category"} budget
                  </p>
                </div>
                <p
                  className={`min-w-0 text-xs font-semibold wrap-anywhere tabular-nums ${
                    budget.isOverBudget
                      ? "text-red-600 dark:text-red-400"
                      : budget.isNearLimit
                        ? "text-amber-600 dark:text-amber-400"
                        : "text-slate-600 dark:text-slate-300"
                  }`}
                >
                  ${formatAmount(budget.spentCents)} / ${formatAmount(budget.limitCents)}
                </p>
              </div>

              <div
                role="progressbar"
                aria-label={`${budget.category}${
                  budget.subcategory ? ` ${budget.subcategory}` : ""
                } ${budget.period} budget used`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={budget.progressWidth}
                className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
              >
                <div
                  className={`h-full rounded-full transition-all ${
                    budget.isOverBudget
                      ? "bg-red-500 dark:bg-red-400"
                      : budget.isNearLimit
                        ? "bg-amber-500 dark:bg-amber-400"
                        : "bg-emerald-500 dark:bg-emerald-400"
                  }`}
                  style={{ width: `${budget.progressWidth}%` }}
                />
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
