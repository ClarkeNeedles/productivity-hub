import { createStore } from "zustand";
import { createClient } from "@/utils/supabase/client";
import { FINANCIAL_TRACKER_MODULE_ID } from "@/configs/modules-config";

export type TransactionType = "expense" | "revenue";
export type RecurrenceUnit = "days" | "months";
export type BudgetPeriod = "weekly" | "monthly";

export type FinancialEntry = {
  id: string;
  type: TransactionType;
  amountCents: number;
  category: string;
  description: string | null;
  date: string; // YYYY-MM-DD (transaction date or recurring start date)
  repeatInterval: number | null;
  repeatUnit: RecurrenceUnit | null;
  endDate: string | null;
  createdAt: string;
};

export type FinancialBudget = {
  id: string;
  category: string;
  limitCents: number;
  period: BudgetPeriod;
};

export type FinancialCategories = {
  expense: string[];
  revenue: string[];
};

export type ProjectedOccurrence = FinancialEntry & {
  occurrenceDate: string;
  isProjected: boolean;
};

export type CreateEntryInput = {
  type: TransactionType;
  amountCents: number;
  category: string;
  description?: string | null;
  date: string;
  repeatInterval?: number | null;
  repeatUnit?: RecurrenceUnit | null;
  endDate?: string | null;
};

export type UpdateEntryInput = Partial<CreateEntryInput>;

export type UpsertBudgetInput = {
  id?: string;
  category: string;
  limitCents: number;
  period: BudgetPeriod;
};

export interface FinancialTrackerStateProps {
  userId: string | null;
  entries: FinancialEntry[];
  budgets: FinancialBudget[];
  categories: FinancialCategories;
  error: string | null;
}

export interface FinancialTrackerActions {
  fetchFinancialData: () => Promise<void>;
  createEntry: (input: CreateEntryInput) => Promise<void>;
  updateEntry: (entryId: string, input: UpdateEntryInput) => Promise<void>;
  deleteEntry: (entryId: string) => Promise<void>;
  upsertBudget: (input: UpsertBudgetInput) => Promise<void>;
  deleteBudget: (budgetId: string) => Promise<void>;
  addCategory: (type: TransactionType, categoryName: string) => Promise<void>;
  removeCategory: (type: TransactionType, categoryName: string) => Promise<void>;
}

export type FinancialTrackerStore = FinancialTrackerStateProps & FinancialTrackerActions;

type PersistedFinancialState = {
  entries: FinancialEntry[];
  budgets: FinancialBudget[];
  categories: FinancialCategories;
};

const DEFAULT_CATEGORIES: FinancialCategories = {
  expense: ["Rent", "Utilities", "Food", "Personal Care", "Gifts", "Clothes", "Travel", "Miscellaneous"],
  revenue: ["Paycheque", "Other"],
};

const supabase = createClient();

export function getLocalDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export function getDateFromKey(dateKey: string): Date {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function formatUtcDateKey(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addIntervalToUtcDate(date: Date, interval: number, unit: RecurrenceUnit): Date {
  const next = new Date(date.getTime());
  if (unit === "days") {
    next.setUTCDate(next.getUTCDate() + interval);
  } else {
    const targetMonth = next.getUTCMonth() + interval;
    next.setUTCMonth(targetMonth);
  }
  return next;
}

/**
 * Expands all one-time entries and recurring rules into concrete occurrences
 * inside [startDateKey, endDateKey] inclusive.
 */
export function getOccurrencesInRange(
  entries: FinancialEntry[],
  startDateKey: string,
  endDateKey: string
): ProjectedOccurrence[] {
  const todayKey = getLocalDateKey();
  const rangeStart = getDateFromKey(startDateKey);
  const rangeEnd = getDateFromKey(endDateKey);
  const occurrences: ProjectedOccurrence[] = [];

  for (const entry of entries) {
    // One-time entry
    if (!entry.repeatInterval || !entry.repeatUnit) {
      if (entry.date >= startDateKey && entry.date <= endDateKey) {
        occurrences.push({
          ...entry,
          occurrenceDate: entry.date,
          isProjected: entry.date > todayKey,
        });
      }
      continue;
    }

    // Recurring entry
    const ruleEndKey =
      entry.endDate && entry.endDate < endDateKey ? entry.endDate : endDateKey;
    const ruleEnd = getDateFromKey(ruleEndKey);

    let cursor = getDateFromKey(entry.date);
    if (cursor > ruleEnd) continue;

    while (cursor <= ruleEnd) {
      if (cursor >= rangeStart) {
        const occKey = formatUtcDateKey(cursor);
        occurrences.push({
          ...entry,
          occurrenceDate: occKey,
          isProjected: occKey > todayKey,
        });
      }
      cursor = addIntervalToUtcDate(cursor, entry.repeatInterval, entry.repeatUnit);
    }
  }

  return occurrences.sort((a, b) => b.occurrenceDate.localeCompare(a.occurrenceDate));
}

function validateEntryInput(input: CreateEntryInput): CreateEntryInput {
  const category = input.category.trim();
  if (!category) throw new Error("Category is required.");
  if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) {
    throw new Error("Amount must be greater than zero.");
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    throw new Error("Date must use the YYYY-MM-DD format.");
  }
  if (input.repeatInterval !== null && input.repeatInterval !== undefined) {
    if (!Number.isInteger(input.repeatInterval) || input.repeatInterval < 1) {
      throw new Error("Repeat interval must be a whole number greater than zero.");
    }
    if (input.repeatUnit !== "days" && input.repeatUnit !== "months") {
      throw new Error("Repeat unit must be either 'days' or 'months'.");
    }
  }

  return {
    ...input,
    category,
    description: input.description?.trim() || null,
    repeatInterval: input.repeatInterval ?? null,
    repeatUnit: input.repeatInterval ? (input.repeatUnit ?? "days") : null,
    endDate: input.endDate ?? null,
  };
}

async function persistFinancialState(
  userId: string | null,
  state: PersistedFinancialState
) {
  if (!userId) return;

  const { error } = await supabase.from("user_module_data").upsert(
    {
      user_id: userId,
      module_id: FINANCIAL_TRACKER_MODULE_ID,
      state,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,module_id" }
  );

  if (error) throw new Error(error.message);
}

export const createFinancialTrackerStore = (
  initProps: Partial<FinancialTrackerStateProps> = {}
) => {
  return createStore<FinancialTrackerStore>((set, get) => ({
    userId: null,
    entries: [],
    budgets: [],
    categories: DEFAULT_CATEGORIES,
    error: null,
    ...initProps,

    fetchFinancialData: async () => {
      const { userId } = get();
      if (!userId) return;

      const { data, error } = await supabase
        .from("user_module_data")
        .select("state")
        .eq("user_id", userId)
        .eq("module_id", FINANCIAL_TRACKER_MODULE_ID)
        .maybeSingle();

      if (error) {
        set({ error: error.message });
        return;
      }

      if (!data?.state) return;

      try {
        const parsed = (
          typeof data.state === "string" ? JSON.parse(data.state) : data.state
        ) as Partial<PersistedFinancialState>;

        set({
          entries: parsed.entries ?? [],
          budgets: parsed.budgets ?? [],
          categories: {
            expense: parsed.categories?.expense ?? DEFAULT_CATEGORIES.expense,
            revenue: parsed.categories?.revenue ?? DEFAULT_CATEGORIES.revenue,
          },
          error: null,
        });
      } catch {
        set({ error: "Stored financial data is not valid JSON." });
      }
    },

    createEntry: async (input) => {
      try {
        const validated = validateEntryInput(input);
        const newEntry: FinancialEntry = {
          id: crypto.randomUUID(),
          type: validated.type,
          amountCents: validated.amountCents,
          category: validated.category,
          description: validated.description ?? null,
          date: validated.date,
          repeatInterval: validated.repeatInterval ?? null,
          repeatUnit: validated.repeatUnit ?? null,
          endDate: validated.endDate ?? null,
          createdAt: new Date().toISOString(),
        };

        const entries = [newEntry, ...get().entries];
        set({ entries, error: null });

        await persistFinancialState(get().userId, {
          entries,
          budgets: get().budgets,
          categories: get().categories,
        });
      } catch (error) {
        set({ error: error instanceof Error ? error.message : "Unable to create entry." });
      }
    },

    updateEntry: async (entryId, input) => {
      try {
        const existing = get().entries.find((e) => e.id === entryId);
        if (!existing) throw new Error("Entry could not be found.");

        const validated = validateEntryInput({
          type: input.type ?? existing.type,
          amountCents: input.amountCents ?? existing.amountCents,
          category: input.category ?? existing.category,
          description:
            input.description !== undefined ? input.description : existing.description,
          date: input.date ?? existing.date,
          repeatInterval:
            input.repeatInterval !== undefined
              ? input.repeatInterval
              : existing.repeatInterval,
          repeatUnit:
            input.repeatUnit !== undefined ? input.repeatUnit : existing.repeatUnit,
          endDate: input.endDate !== undefined ? input.endDate : existing.endDate,
        });

        const entries = get().entries.map((entry) =>
          entry.id === entryId ? { ...entry, ...validated } : entry
        );

        set({ entries, error: null });

        await persistFinancialState(get().userId, {
          entries,
          budgets: get().budgets,
          categories: get().categories,
        });
      } catch (error) {
        set({ error: error instanceof Error ? error.message : "Unable to update entry." });
      }
    },

    deleteEntry: async (entryId) => {
      try {
        const entries = get().entries.filter((entry) => entry.id !== entryId);
        set({ entries, error: null });

        await persistFinancialState(get().userId, {
          entries,
          budgets: get().budgets,
          categories: get().categories,
        });
      } catch (error) {
        set({ error: error instanceof Error ? error.message : "Unable to delete entry." });
      }
    },

    upsertBudget: async (input) => {
      try {
        const category = input.category.trim();
        if (!category) throw new Error("Budget category is required.");
        if (!Number.isInteger(input.limitCents) || input.limitCents <= 0) {
          throw new Error("Budget limit must be greater than zero.");
        }

        const existingIndex = get().budgets.findIndex(
          (b) =>
            (input.id && b.id === input.id) ||
            (b.category.toLowerCase() === category.toLowerCase() && b.period === input.period)
        );

        let budgets: FinancialBudget[];
        if (existingIndex >= 0) {
          budgets = get().budgets.map((b, idx) =>
            idx === existingIndex
              ? { ...b, category, limitCents: input.limitCents, period: input.period }
              : b
          );
        } else {
          budgets = [
            ...get().budgets,
            {
              id: crypto.randomUUID(),
              category,
              limitCents: input.limitCents,
              period: input.period,
            },
          ];
        }

        set({ budgets, error: null });

        await persistFinancialState(get().userId, {
          entries: get().entries,
          budgets,
          categories: get().categories,
        });
      } catch (error) {
        set({ error: error instanceof Error ? error.message : "Unable to save budget." });
      }
    },

    deleteBudget: async (budgetId) => {
      try {
        const budgets = get().budgets.filter((b) => b.id !== budgetId);
        set({ budgets, error: null });

        await persistFinancialState(get().userId, {
          entries: get().entries,
          budgets,
          categories: get().categories,
        });
      } catch (error) {
        set({ error: error instanceof Error ? error.message : "Unable to delete budget." });
      }
    },

    addCategory: async (type, categoryName) => {
      try {
        const trimmed = categoryName.trim();
        if (!trimmed) throw new Error("Category name is required.");

        const currentList = get().categories[type];
        if (currentList.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
          return;
        }

        const categories: FinancialCategories = {
          ...get().categories,
          [type]: [...currentList, trimmed],
        };

        set({ categories, error: null });

        await persistFinancialState(get().userId, {
          entries: get().entries,
          budgets: get().budgets,
          categories,
        });
      } catch (error) {
        set({ error: error instanceof Error ? error.message : "Unable to add category." });
      }
    },

    removeCategory: async (type, categoryName) => {
      try {
        const categories: FinancialCategories = {
          ...get().categories,
          [type]: get().categories[type].filter((c) => c !== categoryName),
        };

        set({ categories, error: null });

        await persistFinancialState(get().userId, {
          entries: get().entries,
          budgets: get().budgets,
          categories,
        });
      } catch (error) {
        set({ error: error instanceof Error ? error.message : "Unable to remove category." });
      }
    },
  }));
};