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
  subcategory: string;
  description: string | null;
  date: string; // YYYY-MM-DD (transaction date or recurring start date)
  createdAt: string;
};

export type RecurringFinancialEntry = {
  id: string;
  type: TransactionType;
  amountCents: number;
  category: string;
  subcategory: string;
  description: string | null;
  startDate: string;          // YYYY-MM-DD
  nextOccurrenceDate: string; // YYYY-MM-DD (next date to materialize)
  repeatInterval: number;
  repeatUnit: RecurrenceUnit;
  endDate: string | null;
  isActive: boolean;
  createdAt: string;
};

export type FinancialCategory = {
  name: string;
  subcategories: string[];
};

export type FinancialBudget = {
  id: string;
  category: string;
  subcategory: string | null;
  limitCents: number;
  period: BudgetPeriod;
};

export type FinancialCategories = {
  expense: FinancialCategory[];
  revenue: FinancialCategory[];
};

type ProjectedOccurrence = FinancialEntry & {
  occurrenceDate: string;
  isProjected: boolean;
};

export type DatedFinancialEntry = FinancialEntry & {
  isProjected: boolean;
};

export type CreateEntryInput = {
  type: TransactionType;
  amountCents: number;
  category: string;
  subcategory: string;
  description?: string | null;
  date: string;
};

export type UpdateEntryInput = Partial<CreateEntryInput>;

export type CreateRecurringEntryInput = {
  type: TransactionType;
  amountCents: number;
  category: string;
  subcategory: string;
  description?: string | null;
  startDate: string;
  repeatInterval: number;
  repeatUnit: RecurrenceUnit;
  endDate?: string | null;
};

export type UpdateRecurringEntryInput = Partial<CreateRecurringEntryInput> & {
  isActive?: boolean;
};

export type UpsertBudgetInput = {
  id?: string;
  category: string;
  subcategory?: string | null;
  limitCents: number;
  period: BudgetPeriod;
};

export interface FinancialTrackerStateProps {
  userId: string | null;
  entries: FinancialEntry[];
  recurringEntries: RecurringFinancialEntry[];
  budgets: FinancialBudget[];
  categories: FinancialCategories;
  error: string | null;
}

export interface FinancialTrackerActions {
  fetchFinancialData: () => Promise<void>;
  createEntry: (input: CreateEntryInput) => Promise<void>;
  updateEntry: (entryId: string, input: UpdateEntryInput) => Promise<void>;
  deleteEntry: (entryId: string) => Promise<void>;
  createRecurringEntry: (input: CreateRecurringEntryInput) => Promise<void>;
  updateRecurringEntry: (
    recurringId: string,
    input: UpdateRecurringEntryInput
  ) => Promise<void>;
  deleteRecurringEntry: (recurringId: string) => Promise<void>;
  processDueRecurringEntries: () => Promise<void>;
  upsertBudget: (input: UpsertBudgetInput) => Promise<void>;
  deleteBudget: (budgetId: string) => Promise<void>;
  addCategory: (type: TransactionType, categoryName: string) => Promise<void>;
  removeCategory: (type: TransactionType, categoryName: string) => Promise<void>;
  addSubcategory: (
    type: TransactionType,
    categoryName: string,
    subcategoryName: string
  ) => Promise<void>;
  removeSubcategory: (
    type: TransactionType,
    categoryName: string,
    subcategoryName: string
  ) => Promise<void>;
}

export type FinancialTrackerStore = FinancialTrackerStateProps & FinancialTrackerActions;

type PersistedFinancialState = {
  entries: FinancialEntry[];
  recurring_entries: RecurringFinancialEntry[];
  budgets: FinancialBudget[];
  categories: FinancialCategories;
};

type StoredFinancialEntry = Omit<FinancialEntry, "subcategory"> & {
  subcategory?: string;
};

type StoredFinancialBudget = Omit<FinancialBudget, "subcategory"> & {
  subcategory?: string | null;
};

const DEFAULT_CATEGORIES: FinancialCategories = {
  expense: [
    "Rent",
    "Utilities",
    "Food",
    "Personal Care",
    "Gifts",
    "Clothes",
    "Travel",
    "Miscellaneous",
  ].map((name) => ({ name, subcategories: ["Other"] })),
  revenue: ["Paycheque", "Other"].map((name) => ({
    name,
    subcategories: ["Other"],
  })),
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

function materializeDueRecurringEntries(
  entries: FinancialEntry[],
  recurringEntries: RecurringFinancialEntry[],
  todayKey: string
): {
  entries: FinancialEntry[];
  recurringEntries: RecurringFinancialEntry[];
  didMaterialize: boolean;
} {
  const newGeneratedEntries: FinancialEntry[] = [];
  let didMaterialize = false;

  const updatedRecurringEntries = recurringEntries.map((rule) => {
    if (!rule.isActive) return rule;

    let cursorKey = rule.nextOccurrenceDate;
    let isActive = rule.isActive;

    while (cursorKey <= todayKey) {
      if (rule.endDate && cursorKey > rule.endDate) {
        isActive = false;
        break;
      }

      newGeneratedEntries.push({
        id: crypto.randomUUID(),
        type: rule.type,
        amountCents: rule.amountCents,
        category: rule.category,
        subcategory: rule.subcategory,
        description: rule.description,
        date: cursorKey,
        createdAt: new Date().toISOString(),
      });

      didMaterialize = true;

      const nextDate = addIntervalToUtcDate(
        getDateFromKey(cursorKey),
        rule.repeatInterval,
        rule.repeatUnit
      );
      cursorKey = formatUtcDateKey(nextDate);

      if (rule.endDate && cursorKey > rule.endDate) {
        isActive = false;
        break;
      }
    }

    return {
      ...rule,
      nextOccurrenceDate: cursorKey,
      isActive,
    };
  });

  if (!didMaterialize) {
    return { entries, recurringEntries, didMaterialize: false };
  }

  return {
    entries: [...newGeneratedEntries, ...entries],
    recurringEntries: updatedRecurringEntries,
    didMaterialize: true,
  };
}

export function getEntriesInRange(
  entries: FinancialEntry[],
  startDateKey: string,
  endDateKey: string
): DatedFinancialEntry[] {
  const todayKey = getLocalDateKey();
  return entries
    .filter((entry) => entry.date >= startDateKey && entry.date <= endDateKey)
    .map((entry) => ({ ...entry, isProjected: entry.date > todayKey }))
    .sort((a, b) => b.date.localeCompare(a.date));
}

function normalizeCategoryList(
  savedCategories: unknown,
  defaults: FinancialCategory[]
): FinancialCategory[] {
  if (!Array.isArray(savedCategories)) {
    return defaults.map((category) => ({
      ...category,
      subcategories: [...category.subcategories],
    }));
  }

  return savedCategories.flatMap((savedCategory): FinancialCategory[] => {
    if (typeof savedCategory === "string") {
      const name = savedCategory.trim();
      return name ? [{ name, subcategories: ["Other"] }] : [];
    }

    if (typeof savedCategory !== "object" || savedCategory === null) return [];

    const category = savedCategory as Record<string, unknown>;
    if (typeof category.name !== "string" || !category.name.trim()) return [];

    const subcategories = Array.isArray(category.subcategories)
      ? category.subcategories.filter(
          (subcategory): subcategory is string =>
            typeof subcategory === "string" && Boolean(subcategory.trim())
        )
      : [];
    const uniqueSubcategories = subcategories
      .map((subcategory) => subcategory.trim())
      .filter(
        (subcategory, index, list) =>
          list.findIndex((item) => item.toLowerCase() === subcategory.toLowerCase()) === index
      );
    const otherSubcategory = uniqueSubcategories.find(
      (subcategory) => subcategory.toLowerCase() === "other"
    );

    return [
      {
        name: category.name.trim(),
        subcategories: [
          otherSubcategory ?? "Other",
          ...uniqueSubcategories.filter((subcategory) => subcategory !== otherSubcategory),
        ],
      },
    ];
  });
}

function normalizeFinancialCategories(savedCategories: unknown): FinancialCategories {
  if (typeof savedCategories !== "object" || savedCategories === null) {
    return {
      expense: normalizeCategoryList(undefined, DEFAULT_CATEGORIES.expense),
      revenue: normalizeCategoryList(undefined, DEFAULT_CATEGORIES.revenue),
    };
  }

  const categories = savedCategories as Record<string, unknown>;
  return {
    expense: normalizeCategoryList(categories.expense, DEFAULT_CATEGORIES.expense),
    revenue: normalizeCategoryList(categories.revenue, DEFAULT_CATEGORIES.revenue),
  };
}

function ensureEntryCategories(
  categories: FinancialCategories,
  entries: FinancialEntry[]
): FinancialCategories {
  const normalized: FinancialCategories = {
    expense: categories.expense.map((category) => ({
      ...category,
      subcategories: [...category.subcategories],
    })),
    revenue: categories.revenue.map((category) => ({
      ...category,
      subcategories: [...category.subcategories],
    })),
  };

  entries.forEach((entry) => {
    const category = normalized[entry.type].find(
      (item) => item.name.toLowerCase() === entry.category.toLowerCase()
    );
    if (!category) {
      const subcategories =
        entry.subcategory.toLowerCase() === "other" ? ["Other"] : ["Other", entry.subcategory];
      normalized[entry.type].push({
        name: entry.category,
        subcategories,
      });
      return;
    }

    if (
      !category.subcategories.some(
        (subcategory) => subcategory.toLowerCase() === entry.subcategory.toLowerCase()
      )
    ) {
      category.subcategories.push(entry.subcategory);
    }
  });

  return normalized;
}

function validateEntryInput(input: CreateEntryInput): CreateEntryInput {
  const category = input.category.trim();
  const subcategory = input.subcategory.trim();
  if (!category) throw new Error("Category is required.");
  if (!subcategory) throw new Error("Subcategory is required.");
  if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) {
    throw new Error("Amount must be greater than zero.");
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    throw new Error("Date must use the YYYY-MM-DD format.");
  }

  return {
    ...input,
    category,
    subcategory,
    description: input.description?.trim() || null,
  };
}

function validateRecurringEntryInput(
  input: CreateRecurringEntryInput
): CreateRecurringEntryInput {
  const category = input.category.trim();
  const subcategory = input.subcategory.trim();
  if (!category) throw new Error("Category is required.");
  if (!subcategory) throw new Error("Subcategory is required.");
  if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) {
    throw new Error("Amount must be greater than zero.");
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.startDate)) {
    throw new Error("Start date must use the YYYY-MM-DD format.");
  }
  if (!Number.isInteger(input.repeatInterval) || input.repeatInterval < 1) {
    throw new Error("Repeat interval must be a whole number greater than zero.");
  }
  if (input.repeatUnit !== "days" && input.repeatUnit !== "months") {
    throw new Error("Repeat unit must be either 'days' or 'months'.");
  }
  if (input.endDate && !/^\d{4}-\d{2}-\d{2}$/.test(input.endDate)) {
    throw new Error("End date must use the YYYY-MM-DD format.");
  }

  return {
    ...input,
    category,
    subcategory,
    description: input.description?.trim() || null,
    endDate: input.endDate ?? null,
  };
}

function validateEntryCategory(
  categories: FinancialCategories,
  type: TransactionType,
  categoryName: string,
  subcategoryName: string
): void {
  const category = categories[type].find(
    (item) => item.name.toLowerCase() === categoryName.toLowerCase()
  );
  if (!category) throw new Error("Category could not be found.");
  if (
    !category.subcategories.some(
      (subcategory) => subcategory.toLowerCase() === subcategoryName.toLowerCase()
    )
  ) {
    throw new Error("Subcategory could not be found in this category.");
  }
}

async function persistFinancialState(userId: string | null, state: PersistedFinancialState) {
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
        ) as Partial<Omit<PersistedFinancialState, "entries" | "budgets" | "categories">> & {
          entries?: StoredFinancialEntry[];
          categories?: unknown;
          budgets?: StoredFinancialBudget[];
        };
        const entries = (parsed.entries ?? []).map((entry) => ({
          ...entry,
          subcategory: entry.subcategory?.trim() || "Other",
        }));
        const budgets = (parsed.budgets ?? []).map((budget) => ({
          ...budget,
          subcategory: budget.subcategory?.trim() || null,
        }));
        const categories = ensureEntryCategories(
          normalizeFinancialCategories(parsed.categories),
          entries
        );
        const needsMigration =
          JSON.stringify(entries) !== JSON.stringify(parsed.entries ?? []) ||
          JSON.stringify(budgets) !== JSON.stringify(parsed.budgets ?? []) ||
          JSON.stringify(categories) !== JSON.stringify(parsed.categories);

        set({
          entries,
          budgets,
          categories,
          error: null,
        });

        if (needsMigration) {
          try {
            await persistFinancialState(userId, { entries, budgets, categories });
          } catch (error) {
            set({
              error:
                error instanceof Error
                  ? `Unable to migrate financial data: ${error.message}`
                  : "Unable to migrate financial data.",
            });
          }
        }
      } catch {
        set({ error: "Stored financial data is not valid JSON." });
      }
    },

    createEntry: async (input) => {
      try {
        const validated = validateEntryInput(input);
        validateEntryCategory(
          get().categories,
          validated.type,
          validated.category,
          validated.subcategory
        );
        const newEntry: FinancialEntry = {
          id: crypto.randomUUID(),
          type: validated.type,
          amountCents: validated.amountCents,
          category: validated.category,
          subcategory: validated.subcategory,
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
          subcategory: input.subcategory ?? existing.subcategory,
          description: input.description !== undefined ? input.description : existing.description,
          date: input.date ?? existing.date,
          repeatInterval:
            input.repeatInterval !== undefined ? input.repeatInterval : existing.repeatInterval,
          repeatUnit: input.repeatUnit !== undefined ? input.repeatUnit : existing.repeatUnit,
          endDate: input.endDate !== undefined ? input.endDate : existing.endDate,
        });
        validateEntryCategory(
          get().categories,
          validated.type,
          validated.category,
          validated.subcategory
        );

        const currentEntries = get().entries;
        const entries =
          existing.repeatInterval && existing.repeatUnit
            ? (() => {
                const todayKey = getLocalDateKey();
                const nextOccurrenceDate = getNextOccurrenceDate(existing, todayKey);
                if (!nextOccurrenceDate) {
                  throw new Error("This recurring entry has no future occurrences to update.");
                }

                const occurredEntries = getOccurredRecurringEntries(existing, todayKey);
                return currentEntries.flatMap((entry) =>
                  entry.id === entryId
                    ? [...occurredEntries, { ...entry, ...validated, date: nextOccurrenceDate }]
                    : [entry]
                );
              })()
            : currentEntries.map((entry) =>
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
        const existing = get().entries.find((entry) => entry.id === entryId);
        const occurredEntries = existing
          ? getOccurredRecurringEntries(existing, getLocalDateKey())
          : [];
        const entries = get().entries.flatMap((entry) =>
          entry.id === entryId ? occurredEntries : [entry]
        );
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
        const categorySubcategory = input.subcategory?.trim() || null;
        if (!category) throw new Error("Budget category is required.");
        if (!Number.isInteger(input.limitCents) || input.limitCents <= 0) {
          throw new Error("Budget limit must be greater than zero.");
        }
        const categoryDefinition = get().categories.expense.find(
          (item) => item.name.toLowerCase() === category.toLowerCase()
        );
        if (!categoryDefinition) throw new Error("Budget category could not be found.");

        let subcategory: string | null = null;
        if (categorySubcategory) {
          subcategory =
            categoryDefinition.subcategories.find(
              (item) => item.toLowerCase() === categorySubcategory.toLowerCase()
            ) ?? null;
          if (!subcategory) throw new Error("Budget subcategory could not be found.");
          if (subcategory.toLowerCase() === "other") {
            throw new Error("Create a category-wide budget to include the Other subcategory.");
          }
        }

        const matchesTarget = (budget: FinancialBudget) =>
          budget.category.toLowerCase() === category.toLowerCase() &&
          (budget.subcategory?.toLowerCase() ?? null) === (subcategory?.toLowerCase() ?? null) &&
          budget.period === input.period;
        if (get().budgets.some((budget) => budget.id !== input.id && matchesTarget(budget))) {
          throw new Error("A budget already exists for this category, subcategory, and period.");
        }

        const existingIndex = input.id
          ? get().budgets.findIndex((budget) => budget.id === input.id)
          : get().budgets.findIndex(matchesTarget);
        if (input.id && existingIndex < 0) {
          throw new Error("Budget could not be found.");
        }

        let budgets: FinancialBudget[];
        if (existingIndex >= 0) {
          budgets = get().budgets.map((b, idx) =>
            idx === existingIndex
              ? {
                  ...b,
                  category,
                  subcategory,
                  limitCents: input.limitCents,
                  period: input.period,
                }
              : b
          );
        } else {
          budgets = [
            ...get().budgets,
            {
              id: crypto.randomUUID(),
              category,
              subcategory,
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
        if (currentList.some((category) => category.name.toLowerCase() === trimmed.toLowerCase())) {
          return;
        }

        const categories: FinancialCategories = {
          ...get().categories,
          [type]: [...currentList, { name: trimmed, subcategories: ["Other"] }],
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
        const normalizedName = categoryName.toLowerCase();
        const exists = get().categories[type].some(
          (category) => category.name.toLowerCase() === normalizedName
        );
        if (!exists) throw new Error("Category could not be found.");
        if (
          get().entries.some(
            (entry) => entry.type === type && entry.category.toLowerCase() === normalizedName
          ) ||
          (type === "expense" &&
            get().budgets.some((budget) => budget.category.toLowerCase() === normalizedName))
        ) {
          throw new Error("Reassign or remove entries and budgets before removing this category.");
        }

        const categories: FinancialCategories = {
          ...get().categories,
          [type]: get().categories[type].filter(
            (category) => category.name.toLowerCase() !== normalizedName
          ),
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

    addSubcategory: async (type, categoryName, subcategoryName) => {
      try {
        const trimmed = subcategoryName.trim();
        if (!trimmed) throw new Error("Subcategory name is required.");

        const category = get().categories[type].find(
          (item) => item.name.toLowerCase() === categoryName.toLowerCase()
        );
        if (!category) throw new Error("Category could not be found.");
        if (
          category.subcategories.some(
            (subcategory) => subcategory.toLowerCase() === trimmed.toLowerCase()
          )
        ) {
          return;
        }

        const categories: FinancialCategories = {
          ...get().categories,
          [type]: get().categories[type].map((item) =>
            item.name.toLowerCase() === categoryName.toLowerCase()
              ? { ...item, subcategories: [...item.subcategories, trimmed] }
              : item
          ),
        };

        set({ categories, error: null });
        await persistFinancialState(get().userId, {
          entries: get().entries,
          budgets: get().budgets,
          categories,
        });
      } catch (error) {
        set({ error: error instanceof Error ? error.message : "Unable to add subcategory." });
      }
    },

    removeSubcategory: async (type, categoryName, subcategoryName) => {
      try {
        const normalizedCategory = categoryName.toLowerCase();
        const normalizedSubcategory = subcategoryName.toLowerCase();
        if (normalizedSubcategory === "other") {
          throw new Error("The Other subcategory is required.");
        }

        const category = get().categories[type].find(
          (item) => item.name.toLowerCase() === normalizedCategory
        );
        if (!category) throw new Error("Category could not be found.");
        if (
          !category.subcategories.some(
            (subcategory) => subcategory.toLowerCase() === normalizedSubcategory
          )
        ) {
          throw new Error("Subcategory could not be found.");
        }
        if (
          get().entries.some(
            (entry) =>
              entry.type === type &&
              entry.category.toLowerCase() === normalizedCategory &&
              entry.subcategory.toLowerCase() === normalizedSubcategory
          ) ||
          (type === "expense" &&
            get().budgets.some(
              (budget) =>
                budget.category.toLowerCase() === normalizedCategory &&
                budget.subcategory?.toLowerCase() === normalizedSubcategory
            ))
        ) {
          throw new Error(
            "Reassign or remove entries and budgets before removing this subcategory."
          );
        }

        const categories: FinancialCategories = {
          ...get().categories,
          [type]: get().categories[type].map((item) =>
            item.name.toLowerCase() === normalizedCategory
              ? {
                  ...item,
                  subcategories: item.subcategories.filter(
                    (subcategory) => subcategory.toLowerCase() !== normalizedSubcategory
                  ),
                }
              : item
          ),
        };

        set({ categories, error: null });
        await persistFinancialState(get().userId, {
          entries: get().entries,
          budgets: get().budgets,
          categories,
        });
      } catch (error) {
        set({
          error: error instanceof Error ? error.message : "Unable to remove subcategory.",
        });
      }
    },
  }));
};
