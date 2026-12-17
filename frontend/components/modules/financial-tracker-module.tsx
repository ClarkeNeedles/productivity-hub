"use client";

import { useState, type SubmitEvent } from "react";
import { Pencil, Plus, Save, Trash2, X } from "lucide-react";
import type { ModuleDefinition } from "@/types/module-definition";
import { FINANCIAL_TRACKER_MODULE_ID } from "@/configs/modules-config";
import { FinancialBudgetsMetric } from "@/components/metrics/financial-budgets-metric";
import { FinancialLogMetric } from "@/components/metrics/financial-log-metric";
import { FinancialCashFlowMetric } from "@/components/metrics/financial-cash-flow-metric";
import { FinancialAnnualNetIncomeMetric } from "@/components/metrics/financial-annual-net-income-metric";
import { useFinancialTrackerStore } from "@/providers/module-stores-provider";
import {
  type BudgetPeriod,
  type FinancialBudget,
  type RecurrenceUnit,
  type RecurringFinancialEntry,
  type TransactionType,
} from "@/stores/financial-tracker-store";

type BudgetTarget = Pick<FinancialBudget, "category" | "subcategory">;

function formatRecurringInterval(entry: RecurringFinancialEntry): string {
  const unit = entry.repeatUnit === "days" ? "day" : "month";
  return `Every ${entry.repeatInterval} ${unit}${entry.repeatInterval === 1 ? "" : "s"}`;
}

function FinancialTrackerPage() {
  return (
    <div className="@container space-y-6 p-1">
      <div>
        <h2 className="text-xl text-slate-500 dark:text-slate-400">
          Get a better idea of where your money goes.
        </h2>
      </div>

      <div className="grid grid-cols-1 gap-4 @min-[56rem]:grid-cols-3 @min-[56rem]:items-start @min-[56rem]:gap-6">
        <div className="contents @min-[56rem]:block @min-[56rem]:min-w-0 @min-[56rem]:col-span-2 @min-[56rem]:space-y-6">
          <div className="order-1 min-w-0">
            <FinancialLogMetric />
          </div>
          <div className="order-3 min-w-0">
            <FinancialCashFlowMetric />
          </div>
          <div className="order-4 min-w-0">
            <FinancialAnnualNetIncomeMetric />
          </div>
        </div>

        <aside className="order-2 min-w-0 @min-[56rem]:col-start-3">
          <FinancialBudgetsMetric />
        </aside>
      </div>
    </div>
  );
}

export function FinancialTrackerSettingsPage() {
  const categories = useFinancialTrackerStore((state) => state.categories);
  const entries = useFinancialTrackerStore((state) => state.entries);
  const recurringEntries = useFinancialTrackerStore((state) => state.recurringEntries);
  const budgets = useFinancialTrackerStore((state) => state.budgets);
  const error = useFinancialTrackerStore((state) => state.error);
  const addCategory = useFinancialTrackerStore((state) => state.addCategory);
  const removeCategory = useFinancialTrackerStore((state) => state.removeCategory);
  const addSubcategory = useFinancialTrackerStore((state) => state.addSubcategory);
  const removeSubcategory = useFinancialTrackerStore((state) => state.removeSubcategory);
  const updateRecurringEntry = useFinancialTrackerStore((state) => state.updateRecurringEntry);
  const deleteRecurringEntry = useFinancialTrackerStore((state) => state.deleteRecurringEntry);
  const upsertBudget = useFinancialTrackerStore((state) => state.upsertBudget);
  const deleteBudget = useFinancialTrackerStore((state) => state.deleteBudget);

  const [type, setType] = useState<TransactionType>("expense");
  const [newCategory, setNewCategory] = useState("");
  const [newSubcategories, setNewSubcategories] = useState<Record<string, string>>({});
  const [budgetTarget, setBudgetTarget] = useState<BudgetTarget>({
    category: "",
    subcategory: null,
  });
  const [budgetLimit, setBudgetLimit] = useState("");
  const [budgetPeriod, setBudgetPeriod] = useState<BudgetPeriod>("weekly");
  const [editingBudgetId, setEditingBudgetId] = useState<string | null>(null);
  const [budgetFormError, setBudgetFormError] = useState<string | null>(null);
  const [recurringType, setRecurringType] = useState<TransactionType>("expense");
  const [recurringAmount, setRecurringAmount] = useState("");
  const [recurringCategoryName, setRecurringCategoryName] = useState("");
  const [recurringSubcategory, setRecurringSubcategory] = useState("Other");
  const [recurringDescription, setRecurringDescription] = useState("");
  const [recurringStartDate, setRecurringStartDate] = useState("");
  const [recurringInterval, setRecurringInterval] = useState("1");
  const [recurringUnit, setRecurringUnit] = useState<RecurrenceUnit>("days");
  const [recurringEndDate, setRecurringEndDate] = useState("");
  const [recurringIsActive, setRecurringIsActive] = useState(true);
  const [editingRecurringId, setEditingRecurringId] = useState<string | null>(null);
  const recurringCategory =
    categories[recurringType].find((item) => item.name === recurringCategoryName) ??
    categories[recurringType][0];
  const selectedRecurringCategory = recurringCategory?.name ?? "";
  const selectedRecurringSubcategory = recurringCategory?.subcategories.includes(
    recurringSubcategory
  )
    ? recurringSubcategory
    : (recurringCategory?.subcategories[0] ?? "");
  const visibleRecurringEntries = recurringEntries.filter((entry) => !entry.isDeleted);
  const budgetTargets: BudgetTarget[] = categories.expense.flatMap((category) => [
    { category: category.name, subcategory: null },
    ...category.subcategories
      .filter((subcategory) => subcategory.toLowerCase() !== "other")
      .map((subcategory) => ({ category: category.name, subcategory })),
  ]);
  const selectedBudgetTarget =
    budgetTargets.find(
      (target) =>
        target.category === budgetTarget.category && target.subcategory === budgetTarget.subcategory
    ) ??
    budgetTargets[0] ??
    null;

  const handleAddCategory = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = newCategory.trim();
    if (!name) return;

    await addCategory(type, name);
    setNewCategory("");
  };

  const handleAddSubcategory = async (
    event: SubmitEvent<HTMLFormElement>,
    categoryName: string
  ) => {
    event.preventDefault();
    const name = newSubcategories[categoryName]?.trim();
    if (!name) return;

    await addSubcategory(type, categoryName, name);
    setNewSubcategories((current) => ({ ...current, [categoryName]: "" }));
  };

  const resetBudgetForm = () => {
    setEditingBudgetId(null);
    setBudgetTarget({ category: "", subcategory: null });
    setBudgetLimit("");
    setBudgetPeriod("weekly");
    setBudgetFormError(null);
  };

  const handleBudgetSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedBudgetTarget) return;

    const conflictingBudget = budgets.some(
      (budget) =>
        budget.id !== editingBudgetId &&
        budget.category.toLowerCase() === selectedBudgetTarget.category.toLowerCase() &&
        (budget.subcategory?.toLowerCase() ?? null) ===
          (selectedBudgetTarget.subcategory?.toLowerCase() ?? null) &&
        budget.period === budgetPeriod
    );
    if (conflictingBudget) {
      setBudgetFormError("A budget already exists for this category, subcategory, and period.");
      return;
    }

    await upsertBudget({
      ...(editingBudgetId ? { id: editingBudgetId } : {}),
      category: selectedBudgetTarget.category,
      subcategory: selectedBudgetTarget.subcategory,
      limitCents: Math.round(Number(budgetLimit) * 100),
      period: budgetPeriod,
    });
    resetBudgetForm();
  };

  const startEditingBudget = (budget: FinancialBudget) => {
    setEditingBudgetId(budget.id);
    setBudgetTarget({
      category: budget.category,
      subcategory: budget.subcategory ?? null,
    });
    setBudgetLimit((budget.limitCents / 100).toFixed(2));
    setBudgetPeriod(budget.period);
    setBudgetFormError(null);
  };

  const startEditingRecurringEntry = (entry: RecurringFinancialEntry) => {
    setEditingRecurringId(entry.id);
    setRecurringType(entry.type);
    setRecurringAmount((entry.amountCents / 100).toFixed(2));
    setRecurringCategoryName(entry.category);
    setRecurringSubcategory(entry.subcategory);
    setRecurringDescription(entry.description ?? "");
    setRecurringStartDate(entry.startDate);
    setRecurringInterval(String(entry.repeatInterval));
    setRecurringUnit(entry.repeatUnit);
    setRecurringEndDate(entry.endDate ?? "");
    setRecurringIsActive(entry.isActive);
  };

  const handleRecurringSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingRecurringId || !selectedRecurringCategory || !selectedRecurringSubcategory) return;

    await updateRecurringEntry(editingRecurringId, {
      type: recurringType,
      amountCents: Math.round(Number(recurringAmount) * 100),
      category: selectedRecurringCategory,
      subcategory: selectedRecurringSubcategory,
      description: recurringDescription,
      startDate: recurringStartDate,
      repeatInterval: Number(recurringInterval),
      repeatUnit: recurringUnit,
      endDate: recurringEndDate || null,
      isActive: recurringIsActive,
    });
    setEditingRecurringId(null);
  };

  const handleDeleteRecurringEntry = async (entry: RecurringFinancialEntry) => {
    if (
      !window.confirm(
        `Delete the recurring schedule for ${entry.category}? Existing entries will be kept and no future occurrences will be created.`
      )
    ) {
      return;
    }

    await deleteRecurringEntry(entry.id);
    if (editingRecurringId === entry.id) setEditingRecurringId(null);
  };

  const isCategoryInUse = (categoryName: string) =>
    entries.some(
      (entry) => entry.type === type && entry.category.toLowerCase() === categoryName.toLowerCase()
    ) ||
    (type === "expense" &&
      budgets.some((budget) => budget.category.toLowerCase() === categoryName.toLowerCase()));

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <section className="space-y-5">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Categories and subcategories
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Manage the categories used by financial entries. Every category includes an Other
            subcategory for entries that do not fit elsewhere.
          </p>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300"
          >
            {error}
          </p>
        )}

        <div className="flex w-fit rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800/80">
          {(["expense", "revenue"] as const).map((categoryType) => (
            <button
              key={categoryType}
              type="button"
              aria-pressed={type === categoryType}
              onClick={() => setType(categoryType)}
              className={`rounded-md px-3 py-2 text-sm font-semibold capitalize transition-colors ${
                type === categoryType
                  ? categoryType === "expense"
                    ? "bg-white text-red-600 shadow-xs dark:bg-slate-700 dark:text-red-400"
                    : "bg-white text-emerald-600 shadow-xs dark:bg-slate-700 dark:text-emerald-400"
                  : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              {categoryType}
            </button>
          ))}
        </div>

        <form
          onSubmit={handleAddCategory}
          className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm dark:border-slate-800/60 dark:bg-slate-900/40"
        >
          <div className="flex-1">
            <label
              htmlFor="financial-settings-new-category"
              className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              New {type} category
            </label>
            <input
              id="financial-settings-new-category"
              required
              value={newCategory}
              onChange={(event) => setNewCategory(event.target.value)}
              placeholder="Category name"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950/40 dark:text-white"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700 dark:bg-slate-200 dark:text-slate-900 dark:hover:bg-white"
          >
            <Plus size={16} aria-hidden="true" />
            Add category
          </button>
        </form>

        {categories[type].length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
            No {type} categories yet.
          </p>
        ) : (
          <div className="space-y-4">
            {categories[type].map((category) => {
              const categoryInUse = isCategoryInUse(category.name);

              return (
                <section
                  key={category.name}
                  className="space-y-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm dark:border-slate-800/60 dark:bg-slate-900/40"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-semibold text-slate-900 dark:text-white">
                      {category.name}
                    </h2>
                    <button
                      type="button"
                      disabled={categoryInUse}
                      title={
                        categoryInUse
                          ? "Reassign or remove entries and budgets before removing this category."
                          : "Remove category"
                      }
                      onClick={() => removeCategory(type, category.name)}
                      className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40 dark:text-red-400 dark:hover:bg-red-500/10"
                    >
                      <Trash2 size={15} aria-hidden="true" />
                      Remove category
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {category.subcategories.map((subcategory) => {
                      const isDefault = subcategory.toLowerCase() === "other";
                      const isSubcategoryInUse =
                        entries.some(
                          (entry) =>
                            entry.type === type &&
                            entry.category.toLowerCase() === category.name.toLowerCase() &&
                            entry.subcategory.toLowerCase() === subcategory.toLowerCase()
                        ) ||
                        (type === "expense" &&
                          budgets.some(
                            (budget) =>
                              budget.category.toLowerCase() === category.name.toLowerCase() &&
                              budget.subcategory?.toLowerCase() === subcategory.toLowerCase()
                          ));

                      return (
                        <span
                          key={subcategory}
                          className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1.5 text-sm text-slate-700 dark:border-slate-700 dark:text-slate-200"
                        >
                          {subcategory}
                          {isDefault ? (
                            <span className="text-xs text-slate-400">(default)</span>
                          ) : (
                            <button
                              type="button"
                              disabled={isSubcategoryInUse}
                              title={
                                isSubcategoryInUse
                                  ? "Reassign or remove entries and budgets before removing this subcategory."
                                  : "Remove subcategory"
                              }
                              onClick={() => removeSubcategory(type, category.name, subcategory)}
                              aria-label={`Remove ${subcategory} subcategory from ${category.name}`}
                              className="rounded-full p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                            >
                              <Trash2 size={12} aria-hidden="true" />
                            </button>
                          )}
                        </span>
                      );
                    })}
                  </div>

                  <form
                    onSubmit={(event) => handleAddSubcategory(event, category.name)}
                    className="flex flex-wrap items-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800"
                  >
                    <div className="flex-1">
                      <label
                        htmlFor={`financial-subcategory-${type}-${category.name}`}
                        className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
                      >
                        Add a subcategory
                      </label>
                      <input
                        id={`financial-subcategory-${type}-${category.name}`}
                        required
                        value={newSubcategories[category.name] ?? ""}
                        onChange={(event) =>
                          setNewSubcategories((current) => ({
                            ...current,
                            [category.name]: event.target.value,
                          }))
                        }
                        placeholder={`New ${category.name} subcategory`}
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950/40 dark:text-white"
                      />
                    </div>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-700 dark:bg-slate-200 dark:text-slate-900 dark:hover:bg-white"
                    >
                      <Plus size={15} aria-hidden="true" />
                      Add subcategory
                    </button>
                  </form>
                </section>
              );
            })}
          </div>
        )}
      </section>

      <section className="space-y-5 border-t border-slate-200 pt-6 dark:border-slate-800">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Recurring entries
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Changes to a recurring schedule apply to future occurrences. Entries already in the
            financial log remain unchanged and can be edited individually there. Deleting a schedule
            stops future occurrences but retains its details for historical entries.
          </p>
        </div>

        {editingRecurringId && (
          <form
            onSubmit={handleRecurringSubmit}
            className="space-y-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm dark:border-slate-800/60 dark:bg-slate-900/40"
          >
            <h3 className="font-semibold text-slate-900 dark:text-white">
              Edit future occurrences
            </h3>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label
                  htmlFor="recurring-settings-type"
                  className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  Type
                </label>
                <select
                  id="recurring-settings-type"
                  value={recurringType}
                  onChange={(event) => {
                    const nextType = event.target.value as TransactionType;
                    setRecurringType(nextType);
                    setRecurringCategoryName(categories[nextType][0]?.name ?? "");
                    setRecurringSubcategory("Other");
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="expense">Expense</option>
                  <option value="revenue">Revenue</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="recurring-settings-amount"
                  className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  Amount ($)
                </label>
                <input
                  id="recurring-settings-amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={recurringAmount}
                  onChange={(event) => setRecurringAmount(event.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label
                  htmlFor="recurring-settings-category"
                  className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  Category
                </label>
                <select
                  id="recurring-settings-category"
                  required
                  value={selectedRecurringCategory}
                  onChange={(event) => {
                    setRecurringCategoryName(event.target.value);
                    setRecurringSubcategory("Other");
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  {categories[recurringType].map((item) => (
                    <option key={item.name} value={item.name}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="recurring-settings-subcategory"
                  className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  Subcategory
                </label>
                <select
                  id="recurring-settings-subcategory"
                  required
                  value={selectedRecurringSubcategory}
                  onChange={(event) => setRecurringSubcategory(event.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  {(recurringCategory?.subcategories ?? ["Other"]).map((subcategory) => (
                    <option key={subcategory} value={subcategory}>
                      {subcategory}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="recurring-settings-start-date"
                  className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  Start date
                </label>
                <input
                  id="recurring-settings-start-date"
                  type="date"
                  required
                  value={recurringStartDate}
                  onChange={(event) => setRecurringStartDate(event.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label
                  htmlFor="recurring-settings-interval"
                  className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  Repeat every
                </label>
                <input
                  id="recurring-settings-interval"
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={recurringInterval}
                  onChange={(event) => setRecurringInterval(event.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label
                  htmlFor="recurring-settings-unit"
                  className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  Interval unit
                </label>
                <select
                  id="recurring-settings-unit"
                  value={recurringUnit}
                  onChange={(event) => setRecurringUnit(event.target.value as RecurrenceUnit)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="days">Days</option>
                  <option value="months">Months</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="recurring-settings-end-date"
                  className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  End date (optional)
                </label>
                <input
                  id="recurring-settings-end-date"
                  type="date"
                  value={recurringEndDate}
                  onChange={(event) => setRecurringEndDate(event.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="flex items-center pt-5">
                <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={recurringIsActive}
                    onChange={(event) => setRecurringIsActive(event.target.checked)}
                    className="accent-blue-600"
                  />
                  Schedule active
                </label>
              </div>
              <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-4">
                <label htmlFor="recurring-settings-description" className="sr-only">
                  Description (optional)
                </label>
                <input
                  id="recurring-settings-description"
                  value={recurringDescription}
                  onChange={(event) => setRecurringDescription(event.target.value)}
                  placeholder="Description (optional)"
                  className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700 dark:bg-slate-200 dark:text-slate-900 dark:hover:bg-white"
                >
                  <Save size={15} aria-hidden="true" />
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setEditingRecurringId(null)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <X size={15} aria-hidden="true" />
                  Cancel
                </button>
              </div>
            </div>
          </form>
        )}

        {visibleRecurringEntries.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
            No recurring entries yet. Create one from the Financial Log.
          </p>
        ) : (
          <div className="space-y-3">
            {visibleRecurringEntries.map((entry) => (
              <div
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-white p-4 dark:border-slate-800/60 dark:bg-slate-900/40"
              >
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {entry.category} · {entry.subcategory} · ${(entry.amountCents / 100).toFixed(2)}
                  </p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {formatRecurringInterval(entry)} · Starts {entry.startDate} ·{" "}
                    {entry.isActive ? `Next ${entry.nextOccurrenceDate}` : "Inactive"}
                    {entry.endDate ? ` · Ends ${entry.endDate}` : ""}
                  </p>
                  {entry.description && (
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      {entry.description}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => startEditingRecurringEntry(entry)}
                    aria-label={`Edit recurring ${entry.category} entry`}
                    className="rounded-md p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  >
                    <Pencil size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteRecurringEntry(entry)}
                    aria-label={`Delete recurring ${entry.category} entry`}
                    className="rounded-md p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-5 border-t border-slate-200 pt-6 dark:border-slate-800">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Budgets</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Set weekly or monthly spending limits for an entire expense category or one of its
            subcategories.
          </p>
        </div>

        <form
          onSubmit={handleBudgetSubmit}
          className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm dark:border-slate-800/60 dark:bg-slate-900/40"
        >
          <div className="min-w-40 flex-1">
            <label
              htmlFor="financial-settings-budget-target"
              className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Expense category or subcategory
            </label>
            <select
              id="financial-settings-budget-target"
              required
              value={
                selectedBudgetTarget
                  ? JSON.stringify([
                      selectedBudgetTarget.category,
                      selectedBudgetTarget.subcategory,
                    ])
                  : ""
              }
              onChange={(event) => {
                const target = budgetTargets.find(
                  (item) => JSON.stringify([item.category, item.subcategory]) === event.target.value
                );
                if (target) setBudgetTarget(target);
                setBudgetFormError(null);
              }}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {budgetTargets.length === 0 && (
                <option
                  value=""
                  className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
                >
                  Add an expense category first
                </option>
              )}
              {categories.expense.map((category) => (
                <optgroup key={category.name} label={category.name}>
                  <option
                    value={JSON.stringify([category.name, null])}
                    className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
                  >
                    Entire category
                  </option>
                  {category.subcategories
                    .filter((subcategory) => subcategory.toLowerCase() !== "other")
                    .map((subcategory) => (
                      <option
                        key={subcategory}
                        value={JSON.stringify([category.name, subcategory])}
                        className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
                      >
                        {subcategory}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="financial-settings-budget-limit"
              className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Limit ($)
            </label>
            <input
              id="financial-settings-budget-limit"
              type="number"
              min="0.01"
              step="0.01"
              required
              value={budgetLimit}
              onChange={(event) => {
                setBudgetLimit(event.target.value);
                setBudgetFormError(null);
              }}
              className="w-32 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label
              htmlFor="financial-settings-budget-period"
              className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Period
            </label>
            <select
              id="financial-settings-budget-period"
              value={budgetPeriod}
              onChange={(event) => {
                setBudgetPeriod(event.target.value as BudgetPeriod);
                setBudgetFormError(null);
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option
                className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
                value="weekly"
              >
                Weekly
              </option>
              <option
                className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
                value="monthly"
              >
                Monthly
              </option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={!selectedBudgetTarget}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-slate-200 dark:text-slate-900 dark:hover:bg-white"
            >
              {editingBudgetId ? (
                <Save size={15} aria-hidden="true" />
              ) : (
                <Plus size={15} aria-hidden="true" />
              )}
              {editingBudgetId ? "Save changes" : "Add budget"}
            </button>
            {editingBudgetId && (
              <button
                type="button"
                onClick={resetBudgetForm}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <X size={15} aria-hidden="true" />
                Cancel
              </button>
            )}
          </div>
        </form>

        {budgetFormError && (
          <p
            role="alert"
            className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300"
          >
            {budgetFormError}
          </p>
        )}

        {budgets.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
            No budgets yet. Add one above to track category spending.
          </p>
        ) : (
          <div className="space-y-3">
            {budgets.map((budget) => (
              <div
                key={budget.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-white p-4 dark:border-slate-800/60 dark:bg-slate-900/40"
              >
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {budget.category}
                    {budget.subcategory ? ` · ${budget.subcategory}` : " (entire category)"}
                  </p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {budget.period} · ${(budget.limitCents / 100).toFixed(2)} limit
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => startEditingBudget(budget)}
                    aria-label={`Edit ${budget.period} ${budget.category}${
                      budget.subcategory ? ` ${budget.subcategory}` : ""
                    } budget`}
                    className="rounded-md p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  >
                    <Pencil size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteBudget(budget.id)}
                    aria-label={`Delete ${budget.period} ${budget.category}${
                      budget.subcategory ? ` ${budget.subcategory}` : ""
                    } budget`}
                    className="rounded-md p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export const financialTrackerModule = {
  id: FINANCIAL_TRACKER_MODULE_ID,
  title: "Financial Tracker",
  card: {
    showOptions: true,
    showTitle: true,
    maxMetrics: 2,
  },
  page: FinancialTrackerPage,
  settingsPage: FinancialTrackerSettingsPage,
} satisfies ModuleDefinition<typeof FINANCIAL_TRACKER_MODULE_ID>;
