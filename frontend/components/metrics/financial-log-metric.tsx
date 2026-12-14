"use client";

import { useState, type SubmitEvent } from "react";
import Link from "next/link";
import {
  ArrowDownRight,
  ArrowUpRight,
  Pencil,
  Plus,
  Repeat,
  Save,
  Settings2,
  Trash2,
  X,
} from "lucide-react";
import { useFinancialTrackerStore } from "@/providers/module-stores-provider";
import {
  getLocalDateKey,
  type RecurringFinancialEntry,
  type RecurrenceUnit,
  type TransactionType,
} from "@/stores/financial-tracker-store";

function formatAmount(amountCents: number): string {
  return (amountCents / 100).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatRecurrence(entry: RecurringFinancialEntry): string {
  const unit = entry.repeatUnit === "days" ? "day" : "month";
  return `Every ${entry.repeatInterval} ${unit}${entry.repeatInterval === 1 ? "" : "s"}`;
}

export function FinancialLogMetric() {
  const entries = useFinancialTrackerStore((state) => state.entries);
  const recurringEntries = useFinancialTrackerStore((state) => state.recurringEntries);
  const categories = useFinancialTrackerStore((state) => state.categories);
  const error = useFinancialTrackerStore((state) => state.error);
  const createEntry = useFinancialTrackerStore((state) => state.createEntry);
  const createRecurringEntry = useFinancialTrackerStore((state) => state.createRecurringEntry);
  const updateEntry = useFinancialTrackerStore((state) => state.updateEntry);
  const deleteEntry = useFinancialTrackerStore((state) => state.deleteEntry);

  const [entryType, setEntryType] = useState<TransactionType>("expense");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("");
  const [subcategory, setSubcategory] = useState("Other");
  const [description, setDescription] = useState("");
  const [isRecurring, setIsRecurring] = useState(false);
  const [date, setDate] = useState(getLocalDateKey);
  const [repeatInterval, setRepeatInterval] = useState("14");
  const [repeatUnit, setRepeatUnit] = useState<RecurrenceUnit>("days");
  const [endDate, setEndDate] = useState("");
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editingRowKey, setEditingRowKey] = useState<string | null>(null);
  const [editingAmount, setEditingAmount] = useState("");
  const [editingCategory, setEditingCategory] = useState("");
  const [editingSubcategory, setEditingSubcategory] = useState("Other");
  const [editingDate, setEditingDate] = useState("");
  const [editingDescription, setEditingDescription] = useState("");
  const [visibleEntryCount, setVisibleEntryCount] = useState(50);

  const isExpense = entryType === "expense";
  const selectedCategoryObject =
    categories[entryType].find((item) => item.name === category) ?? categories[entryType][0];
  const selectedCategory = selectedCategoryObject?.name ?? "";
  const selectedSubcategory = selectedCategoryObject?.subcategories.includes(subcategory)
    ? subcategory
    : (selectedCategoryObject?.subcategories[0] ?? "");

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
    ? "bg-red-600 text-white hover:bg-red-700 dark:bg-red-600 dark:hover:bg-red-500"
    : "bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-500";

  const handleTypeSwitch = (newType: TransactionType) => {
    setEntryType(newType);
    setCategory(categories[newType][0]?.name ?? "");
    setSubcategory("Other");
  };

  const handleEntrySubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const amountCents = Math.round(Number(amount) * 100);

    const entry = {
      type: entryType,
      amountCents,
      category: selectedCategory,
      subcategory: selectedSubcategory,
      description,
    };

    if (isRecurring) {
      await createRecurringEntry({
        ...entry,
        startDate: date,
        repeatInterval: Number(repeatInterval),
        repeatUnit,
        endDate: endDate || null,
      });
    } else {
      await createEntry({ ...entry, date });
    }

    setAmount("");
    setDescription("");
  };

  const startEditingEntry = (entryId: string, rowKey: string) => {
    const entry = entries.find((item) => item.id === entryId);
    if (!entry) return;

    const category = categories[entry.type].find(
      (item) => item.name.toLowerCase() === entry.category.toLowerCase()
    );
    setEditingEntryId(entry.id);
    setEditingRowKey(rowKey);
    setEditingAmount((entry.amountCents / 100).toFixed(2));
    setEditingCategory(category?.name ?? entry.category);
    setEditingSubcategory(
      category?.subcategories.find(
        (item) => item.toLowerCase() === entry.subcategory.toLowerCase()
      ) ?? "Other"
    );
    setEditingDate(entry.date);
    setEditingDescription(entry.description ?? "");
  };

  const handleUpdateEntry = async (event: SubmitEvent<HTMLFormElement>, entryId: string) => {
    event.preventDefault();
    await updateEntry(entryId, {
      amountCents: Math.round(Number(editingAmount) * 100),
      category: editingCategory,
      subcategory: editingSubcategory,
      date: editingDate,
      description: editingDescription,
    });
    setEditingEntryId(null);
    setEditingRowKey(null);
  };

  const logEntries = entries.map((entry) => ({
    entry,
    occurrenceDate: entry.date,
  }));
  const sortedEntries = logEntries.sort(
    (a, b) =>
      b.occurrenceDate.localeCompare(a.occurrenceDate) ||
      b.entry.createdAt.localeCompare(a.entry.createdAt)
  );
  const recentEntries = sortedEntries.slice(0, visibleEntryCount);
  const recurringEntriesById = new Map(recurringEntries.map((entry) => [entry.id, entry]));

  return (
    <section className="@container rounded-2xl border border-slate-100 bg-white p-3 shadow-sm sm:p-6 dark:border-slate-800/60 dark:bg-slate-900/40">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Financial Log</h2>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/modules/financial-tracker/settings"
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:text-white"
          >
            <Settings2 size={16} aria-hidden="true" />
            Manage
          </Link>
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300"
        >
          {error}
        </p>
      )}

      <div className="space-y-5">
        <form
          onSubmit={handleEntrySubmit}
          className={`rounded-xl border-2 p-3 transition-colors duration-200 @sm:p-4 ${pipingBorderClass} ${pipingBgTintClass}`}
        >
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="grid w-full grid-cols-2 rounded-lg bg-slate-200/70 p-1 @sm:max-w-[240px] dark:bg-slate-800">
              <button
                type="button"
                onClick={() => handleTypeSwitch("expense")}
                className={`flex min-h-11 items-center justify-center gap-1.5 rounded-md px-1 text-xs font-bold transition-all ${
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
                className={`flex min-h-11 items-center justify-center gap-1.5 rounded-md px-1 text-xs font-bold transition-all ${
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
              className={`hidden text-[11px] font-semibold tracking-wider uppercase @sm:inline ${
                isExpense
                  ? "text-red-600 dark:text-red-400"
                  : "text-emerald-600 dark:text-emerald-400"
              }`}
            >
              {isExpense ? "Outgoing Entry" : "Incoming Entry"}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 @lg:grid-cols-2 @min-[44rem]:grid-cols-4">
            <div>
              <label
                htmlFor="financial-entry-amount"
                className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                Amount ($)
              </label>
              <input
                id="financial-entry-amount"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                required
                placeholder="0.00"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                className={`min-h-11 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-base text-slate-900 focus:outline-none @lg:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 ${focusRingClass}`}
              />
            </div>

            <div>
              <label
                htmlFor="financial-entry-category"
                className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                Category
              </label>
              <select
                id="financial-entry-category"
                required
                value={selectedCategory}
                onChange={(event) => {
                  setCategory(event.target.value);
                  setSubcategory("Other");
                }}
                className={`min-h-11 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-base text-slate-900 focus:outline-none @lg:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 ${focusRingClass}`}
              >
                {categories[entryType].length === 0 && (
                  <option value="">Add a category first</option>
                )}
                {categories[entryType].map((item) => (
                  <option key={item.name} value={item.name}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="financial-entry-subcategory"
                className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                Subcategory
              </label>
              <select
                id="financial-entry-subcategory"
                required
                value={selectedSubcategory}
                onChange={(event) => {
                  setSubcategory(event.target.value);
                }}
                disabled={!selectedCategoryObject}
                className={`min-h-11 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-base text-slate-900 focus:outline-none disabled:opacity-50 @lg:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 ${focusRingClass}`}
              >
                {selectedCategoryObject?.subcategories.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="financial-entry-date"
                className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                Date
              </label>
              <input
                id="financial-entry-date"
                type="date"
                required
                value={date}
                onChange={(event) => setDate(event.target.value)}
                className={`min-h-11 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-base text-slate-900 focus:outline-none @lg:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 ${focusRingClass}`}
              />
            </div>
          </div>

          <div className="mt-3">
            <label
              htmlFor="financial-entry-description"
              className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Description (optional)
            </label>
            <input
              id="financial-entry-description"
              type="text"
              placeholder="Add more detail"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className={`min-h-11 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-base text-slate-900 focus:outline-none @lg:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 ${focusRingClass}`}
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/70 pt-3 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={isRecurring}
                  onChange={(event) => setIsRecurring(event.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-0 dark:border-slate-600 dark:bg-slate-800"
                />
                <Repeat size={14} className="text-slate-400" aria-hidden="true" />
                Recurring entry
              </label>

              {isRecurring && (
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                  <span>Every</span>
                  <input
                    type="number"
                    min="1"
                    required
                    value={repeatInterval}
                    onChange={(event) => setRepeatInterval(event.target.value)}
                    aria-label="Recurrence interval"
                    className={`min-h-11 w-20 rounded-md border border-slate-200 bg-white px-2 py-1 text-center text-base text-slate-900 focus:outline-none @lg:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 ${focusRingClass}`}
                  />
                  <select
                    value={repeatUnit}
                    onChange={(event) => setRepeatUnit(event.target.value as RecurrenceUnit)}
                    aria-label="Recurrence unit"
                    className="min-h-11 max-w-full min-w-0 rounded-md border border-slate-200 bg-white px-2 py-1 text-base @lg:text-sm dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="days">days</option>
                    <option value="months">months</option>
                  </select>
                  <label className="flex min-w-0 flex-wrap items-center gap-1">
                    Ends
                    <input
                      type="date"
                      value={endDate}
                      onChange={(event) => setEndDate(event.target.value)}
                      aria-label="Recurrence end date (optional)"
                      className="min-h-11 max-w-full min-w-0 rounded-md border border-slate-200 bg-white px-2 py-1 text-base @lg:text-sm dark:border-slate-700 dark:bg-slate-900"
                    />
                  </label>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={!selectedCategory}
              className={`inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-sm font-bold shadow-xs transition-colors disabled:cursor-not-allowed disabled:opacity-50 @lg:w-auto ${submitButtonClass}`}
            >
              <Plus size={15} aria-hidden="true" />
              Add {isExpense ? "Expense" : "Revenue"}
            </button>
          </div>
        </form>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-xs font-bold tracking-wider text-slate-400 uppercase dark:text-slate-500">
              Entries
            </h3>
            {logEntries.length > 50 && (
              <span className="text-xs text-slate-400 dark:text-slate-500">
                Showing {recentEntries.length} of {logEntries.length}
              </span>
            )}
          </div>
          {logEntries.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
              No entries yet. Add an expense or revenue above.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-100 @xl:max-h-96 @xl:overflow-y-auto @xl:overscroll-contain dark:divide-slate-800/80 dark:border-slate-800/80">
              {recentEntries.map((row) => {
                const { entry } = row;
                const entryIsExpense = entry.type === "expense";
                const rowKey = entry.id;
                const recurringEntry = entry.recurringEntryId
                  ? recurringEntriesById.get(entry.recurringEntryId)
                  : undefined;

                return (
                  <div
                    key={rowKey}
                    className="flex min-w-0 flex-col gap-2 p-2.5 text-sm transition-colors hover:bg-slate-50/70 @xl:flex-row @xl:items-center @xl:justify-between @xl:gap-3 @xl:p-3.5 dark:hover:bg-slate-800/30"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-2 @xl:items-center @xl:gap-3">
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
                      {editingEntryId === entry.id && editingRowKey === rowKey ? (
                        <form
                          onSubmit={(event) => handleUpdateEntry(event, entry.id)}
                          className="grid min-w-0 flex-1 grid-cols-1 gap-2 @2xl:grid-cols-2"
                        >
                          {entry.recurringEntryId && (
                            <p className="text-xs text-slate-500 @2xl:col-span-2 dark:text-slate-400">
                              Changes apply to this occurrence only. Future occurrences use the
                              recurring schedule.
                            </p>
                          )}
                          <label className="sr-only" htmlFor={`entry-amount-${rowKey}`}>
                            Amount
                          </label>
                          <input
                            id={`entry-amount-${rowKey}`}
                            type="number"
                            inputMode="decimal"
                            min="0.01"
                            step="0.01"
                            required
                            value={editingAmount}
                            onChange={(event) => setEditingAmount(event.target.value)}
                            className="min-h-11 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-base text-slate-900 focus:outline-none @lg:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                          />
                          <label className="sr-only" htmlFor={`entry-category-${entry.id}`}>
                            Category
                          </label>
                          <select
                            id={`entry-category-${entry.id}`}
                            value={editingCategory}
                            onChange={(event) => {
                              setEditingCategory(event.target.value);
                              setEditingSubcategory("Other");
                            }}
                            className="min-h-11 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-base text-slate-900 focus:outline-none @lg:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                          >
                            {categories[entry.type].map((item) => (
                              <option
                                key={item.name}
                                value={item.name}
                                className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
                              >
                                {item.name}
                              </option>
                            ))}
                          </select>
                          <label className="sr-only" htmlFor={`entry-subcategory-${entry.id}`}>
                            Subcategory
                          </label>
                          <select
                            id={`entry-subcategory-${entry.id}`}
                            value={editingSubcategory}
                            onChange={(event) => setEditingSubcategory(event.target.value)}
                            className="min-h-11 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-base text-slate-900 focus:outline-none @lg:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                          >
                            {(
                              categories[entry.type].find((item) => item.name === editingCategory)
                                ?.subcategories ?? ["Other"]
                            ).map((item) => (
                              <option
                                key={item}
                                value={item}
                                className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
                              >
                                {item}
                              </option>
                            ))}
                          </select>
                          <label className="sr-only" htmlFor={`entry-date-${entry.id}`}>
                            Date
                          </label>
                          <input
                            id={`entry-date-${entry.id}`}
                            type="date"
                            required
                            value={editingDate}
                            onChange={(event) => setEditingDate(event.target.value)}
                            className="min-h-11 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-base text-slate-900 focus:outline-none @lg:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                          />
                          <div className="space-y-1 @2xl:col-span-2">
                            <label
                              htmlFor={`entry-description-${entry.id}`}
                              className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                            >
                              Description (optional)
                            </label>
                            <input
                              id={`entry-description-${entry.id}`}
                              value={editingDescription}
                              onChange={(event) => setEditingDescription(event.target.value)}
                              placeholder="Add more detail"
                              className="min-h-11 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-base text-slate-900 focus:outline-none @lg:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                            />
                          </div>
                          <div className="flex items-center justify-end gap-1 @2xl:col-span-2">
                            <button
                              type="submit"
                              aria-label={`Save ${entry.category} entry`}
                              className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-500/10"
                            >
                              <Save size={15} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingEntryId(null);
                                setEditingRowKey(null);
                              }}
                              aria-label={`Cancel editing ${entry.category} entry`}
                              className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <X size={15} aria-hidden="true" />
                            </button>
                          </div>
                        </form>
                      ) : (
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold wrap-anywhere text-slate-900 dark:text-slate-100">
                              {entry.category} · {entry.subcategory || "Other"}
                            </span>
                            {entry.recurringEntryId && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                <Repeat size={10} aria-hidden="true" />
                                {recurringEntry ? formatRecurrence(recurringEntry) : "Recurring"}
                              </span>
                            )}
                          </div>
                          <p className="text-xs wrap-anywhere text-slate-500 @xl:truncate dark:text-slate-400">
                            {entry.description ? `${entry.description} · ` : ""}
                            {row.occurrenceDate}
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1 @xl:shrink-0">
                      <span
                        className={`me-auto min-w-0 font-semibold wrap-anywhere tabular-nums @xl:me-1 ${
                          entryIsExpense
                            ? "text-red-600 dark:text-red-400"
                            : "text-emerald-600 dark:text-emerald-400"
                        }`}
                      >
                        {entryIsExpense ? "-" : "+"}${formatAmount(entry.amountCents)}
                      </span>
                      <button
                        type="button"
                        onClick={() => startEditingEntry(entry.id, rowKey)}
                        aria-label={`Edit ${entry.category} entry`}
                        className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                      >
                        <Pencil size={15} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteEntry(entry.id)}
                        aria-label={`Delete ${entry.category} entry`}
                        className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {(recentEntries.length < logEntries.length || visibleEntryCount > 50) && (
            <div className="flex flex-wrap items-center gap-2">
              {recentEntries.length < logEntries.length && (
                <button
                  type="button"
                  onClick={() =>
                    setVisibleEntryCount((count) => Math.min(count + 50, logEntries.length))
                  }
                  className="min-h-11 flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Show 50 older entries
                </button>
              )}
              {visibleEntryCount > 50 && (
                <button
                  type="button"
                  onClick={() => setVisibleEntryCount((count) => Math.max(50, count - 50))}
                  className="min-h-11 shrink-0 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Show less
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export default FinancialLogMetric;
