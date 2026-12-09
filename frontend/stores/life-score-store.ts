import { createStore } from "zustand";
import { createClient } from "@/utils/supabase/client";
import type { ModuleId } from "@/configs/modules-config";
import {
  getScoreCalculator,
  registerLifeScoreUpdater,
} from "@/providers/life-score-registry";

export const LIFE_SCORE_MODULE_ID = "life-score";
export const DEFAULT_MODULE_WEIGHT = 50;

export type ModuleLifeScoreData = {
  weight: number; // Integer 0-100
  isActive: boolean; // Is the current module activated by user
  scores: Record<string, number>; // Keyed by YYYY-MM-DD -> Integer 0-100
};

export type LifeScoreModulesMap = Partial<Record<ModuleId, ModuleLifeScoreData>>;

type PersistedLifeScoreState = {
  modules: LifeScoreModulesMap;
};

export interface LifeScoreStateProps {
  userId: string | null;
  modules: LifeScoreModulesMap;
  error: string | null;
}

export interface LifeScoreActions {
  fetchLifeScoreData: () => Promise<void>;
  syncActiveModuleWeights: (activeModuleIds: readonly ModuleId[]) => Promise<void>;
  updateLifeScore: (moduleId: ModuleId, dateKey?: string) => Promise<void>;
  updateModuleWeight: (moduleId: ModuleId, weight: number) => Promise<void>;
}

export type LifeScoreStore = LifeScoreStateProps & LifeScoreActions;

const supabase = createClient();

export function getLocalDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function clampWeight(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function normalizeModulesMap(rawModules: unknown): LifeScoreModulesMap {
  if (typeof rawModules !== "object" || rawModules === null) {
    return {};
  }

  const normalized: LifeScoreModulesMap = {};
  for (const [rawId, rawData] of Object.entries(rawModules as Record<string, unknown>)) {
    if (typeof rawData !== "object" || rawData === null) continue;
    const entry = rawData as Record<string, unknown>;

    const weight =
      typeof entry.weight === "number" && Number.isFinite(entry.weight)
        ? clampWeight(entry.weight)
        : DEFAULT_MODULE_WEIGHT;

    const scores: Record<string, number> = {};
    if (typeof entry.scores === "object" && entry.scores !== null) {
      for (const [dateKey, rawScore] of Object.entries(
        entry.scores as Record<string, unknown>
      )) {
        if (
          /^\d{4}-\d{2}-\d{2}$/.test(dateKey) &&
          typeof rawScore === "number" &&
          Number.isFinite(rawScore)
        ) {
          scores[dateKey] = clampScore(rawScore);
        }
      }
    }

    const isActive = typeof entry.isActive === "boolean" ? entry.isActive : false;

    normalized[rawId as ModuleId] = { isActive, weight, scores };
  }

  return normalized;
}

export function rebalanceWeightsForActiveModules(
  modules: LifeScoreModulesMap,
  activeModuleIds: readonly ModuleId[]
): { nextModules: LifeScoreModulesMap; hasChanges: boolean } {
  const scoringActiveIds = activeModuleIds.filter((id) => Boolean(getScoreCalculator(id)));
  const nextModules: LifeScoreModulesMap = { ...modules };
  let hasChanges = false;

  // Mark any modules no longer in activeModuleIds as inactive while preserving historical scores
  for (const [id, data] of Object.entries(nextModules) as [ModuleId, ModuleLifeScoreData][]) {
    if (!scoringActiveIds.includes(id) && (data.isActive || data.weight !== 0)) {
      nextModules[id] = { ...data, isActive: false, weight: 0 };
      hasChanges = true;
    }
  }

  if (scoringActiveIds.length === 0) {
    return { nextModules, hasChanges };
  }

  // Separate modules that were already active vs newly added or re-added (isActive === false)
  const continuingActive = scoringActiveIds.filter((id) => nextModules[id]?.isActive === true);
  const newlyActivated = scoringActiveIds.filter((id) => nextModules[id]?.isActive !== true);

  if (newlyActivated.length === 0) {
    // Only removals occurred—proportionally scale continuing active weights to sum to 100
    const currentSum = continuingActive.reduce((sum, id) => sum + nextModules[id]!.weight, 0);
    if (currentSum !== 100 && currentSum > 0) {
      let allocated = 0;
      continuingActive.forEach((id, idx) => {
        const scaled =
          idx === continuingActive.length - 1
            ? 100 - allocated
            : Math.round((nextModules[id]!.weight / currentSum) * 100);
        allocated += scaled;
        if (nextModules[id]!.weight !== scaled) {
          nextModules[id] = { ...nextModules[id]!, weight: scaled };
          hasChanges = true;
        }
      });
    }
    return { nextModules, hasChanges };
  }

  // New or re-added modules: allocate equal share (100 / N) to newly activated ones
  // and scale continuing active modules proportionally into the remaining budget
  const equalShare = Math.round(100 / scoringActiveIds.length);
  const newModulesTotal = equalShare * newlyActivated.length;
  const remainingBudget = Math.max(0, 100 - newModulesTotal);
  const continuingSum = continuingActive.reduce((sum, id) => sum + nextModules[id]!.weight, 0);

  let allocated = 0;
  for (const id of newlyActivated) {
    const existingData = nextModules[id] ?? { isActive: false, weight: 0, scores: {} };
    nextModules[id] = { ...existingData, isActive: true, weight: equalShare };
    allocated += equalShare;
    hasChanges = true;
  }

  continuingActive.forEach((id, idx) => {
    const isLast = idx === continuingActive.length - 1;
    const scaled = isLast
      ? 100 - allocated
      : continuingSum > 0
        ? Math.round((nextModules[id]!.weight / continuingSum) * remainingBudget)
        : Math.round(remainingBudget / continuingActive.length);
    allocated += scaled;
    if (nextModules[id]!.weight !== scaled) {
      nextModules[id] = { ...nextModules[id]!, weight: scaled };
      hasChanges = true;
    }
  });

  return { nextModules, hasChanges };
}

async function persistLifeScoreState(userId: string | null, state: PersistedLifeScoreState) {
  if (!userId) return;

  const { error } = await supabase.from("user_module_data").upsert(
    {
      user_id: userId,
      module_id: LIFE_SCORE_MODULE_ID,
      state,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,module_id" }
  );

  if (error) throw new Error(error.message);
}

/**
 * Pure aggregation helpers for UI selectors / useMemo hooks
 */
export function getWeightedScoreForDate(
  modules: LifeScoreModulesMap,
  dateKey: string
): number | null {
  let weightedSum = 0;
  let totalWeight = 0;

  for (const modData of Object.values(modules)) {
    if (!modData || !modData.isActive || modData.weight <= 0) continue;
    const score = modData.scores[dateKey];
    if (typeof score !== "number") continue;

    weightedSum += score * modData.weight;
    totalWeight += modData.weight;
  }

  if (totalWeight === 0) return null;
  return Math.round(weightedSum / totalWeight);
}

export function getDailyWeightedHistory(
  modules: LifeScoreModulesMap
): Array<{ date: string; score: number }> {
  const allDates = new Set<string>();
  for (const modData of Object.values(modules)) {
    if (!modData || !modData.isActive) continue;
    for (const dateKey of Object.keys(modData.scores)) {
      allDates.add(dateKey);
    }
  }

  return Array.from(allDates)
    .sort((a, b) => a.localeCompare(b))
    .flatMap((date) => {
      const score = getWeightedScoreForDate(modules, date);
      return score === null ? [] : [{ date, score }];
    });
}
export const createLifeScoreStore = (initProps: Partial<LifeScoreStateProps> = {}) => {
  return createStore<LifeScoreStore>((set, get) => {
    const updateLifeScore = async (
      moduleId: ModuleId,
      dateKey: string = getLocalDateKey()
    ) => {
      // Validate user and date and module calculator
      const { userId, modules } = get();
      if (!userId) return;

      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
        set({ error: "Date must use the YYYY-MM-DD format." });
        return;
      }

      const calculator = getScoreCalculator(moduleId);
      if (!calculator) return;

      // Calculate the score for the module
      const calculatedScore = calculator(dateKey);
      // Get the existing score entries for the module
      // Or create a new entry with the defaults
      const existingModule = modules[moduleId] ?? {
        isActive: true,
        weight: DEFAULT_MODULE_WEIGHT,
        scores: {},
      };

      const newScores = { ...existingModule.scores };
      let dbChange = !(moduleId in modules);

      if (calculatedScore === null) {
        if (dateKey in newScores) {
          delete newScores[dateKey];
          dbChange = true;
        }
      } else {
        const clamped = clampScore(calculatedScore);
        if (newScores[dateKey] !== clamped) {
          newScores[dateKey] = clamped;
          dbChange = true;
        }
      }

      if (!dbChange) return;

      const newModules: LifeScoreModulesMap = {
        ...modules,
        [moduleId]: {
          isActive: existingModule.isActive,
          weight: existingModule.weight,
          scores: newScores,
        },
      };

      set({ modules: newModules, error: null });

      try {
        await persistLifeScoreState(userId, { modules: newModules });
      } catch (error) {
        set({
          error: error instanceof Error ? error.message : "Unable to update life score.",
        });
      }
    };

    // Register this store's updater with the cross-store registry
    registerLifeScoreUpdater(updateLifeScore);

    return {
      userId: null,
      modules: {},
      error: null,
      ...initProps,

      fetchLifeScoreData: async () => {
        const { userId } = get();
        if (!userId) return;

        const { data, error } = await supabase
          .from("user_module_data")
          .select("state")
          .eq("user_id", userId)
          .eq("module_id", LIFE_SCORE_MODULE_ID)
          .maybeSingle();

        if (error) {
          set({ error: error.message });
          return;
        }

        if (!data?.state) return;

        try {
          const parsed = (
            typeof data.state === "string" ? JSON.parse(data.state) : data.state
          ) as Partial<PersistedLifeScoreState>;

          const modules = normalizeModulesMap(parsed.modules);
          set({ modules, error: null });
        } catch {
          set({ error: "Stored life score data is not valid JSON." });
        }
      },

      syncActiveModuleWeights: async (activeModuleIds) => {
        const { userId, modules } = get();
        if (!userId) return;

        const { nextModules, hasChanges } = rebalanceWeightsForActiveModules(
          modules,
          activeModuleIds
        );

        if (!hasChanges) return;

        set({ modules: nextModules, error: null });

        try {
          await persistLifeScoreState(userId, { modules: nextModules });
        } catch (error) {
          set({
            error:
              error instanceof Error ? error.message : "Unable to sync active module weights.",
          });
        }
      },

      updateLifeScore,

      updateModuleWeight: async (moduleId, weight) => {
        try {
          if (!Number.isFinite(weight) || weight < 0 || weight > 100) {
            throw new Error("Module weight must be between 0 and 100.");
          }

          const clampedWeight = clampWeight(weight);
          const existingMod = get().modules[moduleId] ?? {
            isActive: true,
            weight: DEFAULT_MODULE_WEIGHT,
            scores: {},
          };

          const nextModules: LifeScoreModulesMap = {
            ...get().modules,
            [moduleId]: {
              ...existingMod,
              weight: clampedWeight,
            },
          };

          set({ modules: nextModules, error: null });

          await persistLifeScoreState(get().userId, { modules: nextModules });
        } catch (error) {
          set({
            error:
              error instanceof Error ? error.message : "Unable to update module weight.",
          });
        }
      },
    };
  });
};
