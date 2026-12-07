"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarClock,
  Plus,
  Repeat,
  Settings2,
} from "lucide-react";

type TransactionType = "expense" | "revenue";

interface MockEntry {
  id: string;
  type: TransactionType;
  amount: number;
  category: string;
  description?: string;
  isRecurring: boolean;
  date: string;
  repeatEveryDays?: number;
}

interface MockBudget {
  category: string;
  spent: number;
  limit: number;
  period: "Weekly" | "Monthly";
}

const CATEGORIES = {
  expense: ["Groceries", "Dining Out", "Utilities", "Entertainment", "Transportation", "Rent"],
  revenue: ["Paycheque", "Freelance", "Dividends", "Refund", "Other"],
};

const INITIAL_ENTRIES: MockEntry[] = [
  {
    id: "1",
    type: "revenue",
    amount: 2150.0,
    category: "Paycheque",
    description: "Bi-weekly salary deposit",
    isRecurring: true,
    date: "2026-12-04",
    repeatEveryDays: 14,
  },
  {
    id: "2",
    type: "expense",
    amount: 142.5,
    category: "Groceries",
    description: "Weekly produce & pantry",
    isRecurring: false,
    date: "2026-12-06",
  },
  {
    id: "3",
    type: "expense",
    amount: 65.0,
    category: "Utilities",
    description: "Internet bill",
    isRecurring: true,
    date: "2026-12-01",
    repeatEveryDays: 30,
  },
];

const MOCK_BUDGETS: MockBudget[] = [
  { category: "Groceries", spent: 142.5, limit: 200, period: "Weekly" },
  { category: "Dining Out", spent: 95.0, limit: 100, period: "Weekly" },
  { category: "Utilities", spent: 210.0, limit: 350, period: "Monthly" },
];

export function FinancialTrackerMetric() {
  const [activeTab, setActiveTab] = useState<"entries" | "budgets">("entries");
  const [entryType, setEntryType] = useState<TransactionType>("expense");
  const [periodView, setPeriodView] = useState<"2-weeks" | "monthly">("2-weeks");

  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState(CATEGORIES.expense[0]);
  const [description, setDescription] = useState("");
  const [isRecurring, setIsRecurring] = useState(false);
  const [date, setDate] = useState("2026-12-07");
  const [repeatEveryDays, setRepeatEveryDays] = useState("14");

  const [entries, setEntries] = useState<MockEntry[]>(INITIAL_ENTRIES);

  const isExpense = entryType === "expense";

  const pipingBorderClass = isExpense
    ? "border-red-300 dark:border-red-500/40"
    : "border-emerald-300 dark:border-emerald-500/40";

  const pipingBgTintClass = isExpense
    ? "bg-red-50/30 dark:bg-red-950/10"
    : "bg-emerald-50/30 dark:bg-emerald-950/10";

  const focusRingClass = isExpense
    ? "focus:border-red-500 dark:focus:border-red-400"
    : "focus:border-emerald-500 dark:focus:border-emerald-400";

  const submitButtonClass = isExpense
    ? "bg-red-600 hover:bg-red-700 text-white dark:bg-red-600 dark:hover:bg-red-500"
    : "bg-emerald-600 hover:bg-emerald-700 text-white dark:bg-emerald-600 dark:hover:bg-emerald-500";

  const handleTypeSwitch = (newType: TransactionType) => {
    setEntryType(newType);
    setCategory(CATEGORIES[newType][0]);
  };

  const handleMockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = parseFloat(amount);
    if (isNaN(numericAmount) || numericAmount <= 0) return;

    const newEntry: MockEntry = {
      id: Date.now().toString(),
      type: entryType,
      amount: numericAmount,
      category,
      description: description.trim() || undefined,
      isRecurring,
      date,
      repeatEveryDays: isRecurring ? parseInt(repeatEveryDays, 10) || 14 : undefined,
    };

    setEntries([newEntry, ...entries]);
    setAmount("");
    setDescription("");
  };

  const projectedRevenues = entries
    .filter((item) => item.type === "revenue")
    .reduce((sum, item) => sum + item.amount, 0);

  const projectedExpenses = entries
    .filter((item) => item.type === "expense")
    .reduce((sum, item) => sum + item.amount, 0);

  const netProjected = projectedRevenues - projectedExpenses;

  return (
    <section className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm dark:border-slate-800/60 dark:bg-slate-900/40">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-[0.16em] text-slate-400 uppercase dark:text-slate-500">
            {periodView === "2-weeks" ? "2-Week Projected Net" : "Monthly Projected Net"}
          </p>
          <div className="mt-1 flex items-baseline gap-2.5">
            <h2
              className={`text-xl font-semibold ${
                netProjected >= 0
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-red-600 dark:text-red-400"
              }`}
            >
              {netProjected >= 0 ? "+" : "-"}${Math.abs(netProjected).toFixed(2)}
            </h2>
            <span className="text-xs font-medium text-slate-400 dark:text-slate-500">
              (${projectedRevenues.toFixed(0)} in / ${projectedExpenses.toFixed(0)} out)
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select projection period"
            value={periodView}
            onChange={(e) => setPeriodView(e.target.value as "2-weeks" | "monthly")}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:border-slate-300 focus:border-slate-400 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="2-weeks">2-Week Period</option>
            <option value="monthly">This Month</option>
          </select>

          <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800/80">
            <button
              type="button"
              onClick={() => setActiveTab("entries")}
              className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === "entries"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white"
                  : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              Log
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("budgets")}
              className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === "budgets"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white"
                  : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              Budgets
            </button>
          </div>

          <Link
            href="/modules/financial-tracker/settings"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:text-white"
          >
            <Settings2 size={16} aria-hidden="true" />
            Manage
          </Link>
        </div>
      </div>

      {activeTab === "entries" ? (
        <div className="space-y-5">
          <form
            onSubmit={handleMockSubmit}
            className={`rounded-xl border-2 p-4 transition-colors duration-200 ${pipingBorderClass} ${pipingBgTintClass}`}
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className="relative grid w-full max-w-[240px] grid-cols-2 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => handleTypeSwitch("expense")}
                  className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-bold transition-all ${
                    isExpense
                      ? "bg-white text-red-600 shadow-xs dark:bg-slate-700 dark:text-red-400"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                  }`}
                >
                  <ArrowDownRight size={14} aria-hidden="true" />
                  Expense
                </button>
                <button
                  type="button"
                  onClick={() => handleTypeSwitch("revenue")}
                  className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-bold transition-all ${
                    !isExpense
                      ? "bg-white text-emerald-600 shadow-xs dark:bg-slate-700 dark:text-emerald-400"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                  }`}
                >
                  <ArrowUpRight size={14} aria-hidden="true" />
                  Revenue
                </button>
              </div>

              <span
                className={`hidden text-[11px] font-semibold tracking-wider uppercase sm:inline ${
                  isExpense
                    ? "text-red-600 dark:text-red-400"
                    : "text-emerald-600 dark:text-emerald-400"
                }`}
              >
                {isExpense ? "Outgoing Entry" : "Incoming Entry"}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Amount ($)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className={`w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 ${focusRingClass}`}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className={`w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 ${focusRingClass}`}
                >
                  {CATEGORIES[entryType].map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Date
                </label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className={`w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 ${focusRingClass}`}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Description
                </label>
                <input
                  type="text"
                  placeholder="Optional note"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className={`w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 ${focusRingClass}`}
                />
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/70 pt-3 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={isRecurring}
                    onChange={(e) => setIsRecurring(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-0 dark:border-slate-600 dark:bg-slate-800"
                  />
                  <Repeat size={14} className="text-slate-400" aria-hidden="true" />
                  Recurring entry
                </label>

                {isRecurring && (
                  <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                    <span>Every</span>
                    <input
                      type="number"
                      min="1"
                      max="365"
                      value={repeatEveryDays}
                      onChange={(e) => setRepeatEveryDays(e.target.value)}
                      className={`w-16 rounded-md border border-slate-200 bg-white px-2 py-1 text-center text-xs text-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 ${focusRingClass}`}
                    />
                    <span>days</span>
                  </div>
                )}
              </div>

              <button
                type="submit"
                className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold shadow-xs transition-colors ${submitButtonClass}`}
              >
                <Plus size={15} aria-hidden="true" />
                Add {isExpense ? "Expense" : "Revenue"}
              </button>
            </div>
          </form>

          <div className="space-y-2">
            <h3 className="text-xs font-bold tracking-wider text-slate-400 uppercase dark:text-slate-500">
              Recent Activity
            </h3>
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-100 dark:divide-slate-800/80 dark:border-slate-800/80">
              {entries.map((entry) => {
                const entryIsExpense = entry.type === "expense";
                return (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-3 p-3.5 text-sm transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                          entryIsExpense
                            ? "bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-400"
                            : "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400"
                        }`}
                      >
                        {entryIsExpense ? (
                          <ArrowDownRight size={18} aria-hidden="true" />
                        ) : (
                          <ArrowUpRight size={18} aria-hidden="true" />
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {entry.category}
                          </span>
                          {entry.isRecurring && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                              <CalendarClock size={10} aria-hidden="true" />
                              Every {entry.repeatEveryDays}d
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {entry.description ? `${entry.description} · ` : ""}
                          {entry.date}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`font-semibold tabular-nums ${
                        entryIsExpense
                          ? "text-red-600 dark:text-red-400"
                          : "text-emerald-600 dark:text-emerald-400"
                      }`}
                    >
                      {entryIsExpense ? "-" : "+"}${entry.amount.toFixed(2)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {MOCK_BUDGETS.map((budget) => {
            const percentage = Math.min(100, Math.round((budget.spent / budget.limit) * 100));
            const isNearLimit = percentage >= 85;
            return (
              <div
                key={budget.category}
                className="rounded-xl border border-slate-100 p-4 dark:border-slate-800/80"
              >
                <div className="mb-2 flex items-center justify-between text-sm">
                  <div>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {budget.category}
                    </span>
                    <span className="ml-2 rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                      {budget.period}
                    </span>
                  </div>
                  <span className="text-xs font-semibold text-slate-600 tabular-nums dark:text-slate-300">
                    ${budget.spent.toFixed(2)} / ${budget.limit.toFixed(2)}
                  </span>
                </div>

                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all ${
                      isNearLimit
                        ? "bg-amber-500 dark:bg-amber-400"
                        : "bg-emerald-500 dark:bg-emerald-400"
                    }`}
                    style={{ width: `${percentage}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default FinancialTrackerMetric;
