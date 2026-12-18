import { createStore } from "zustand";
import { createClient } from "@/utils/supabase/client";
import { LIFE_SCORE_MODULE_ID, type UserModuleId } from "@/configs/modules-config";
import { type LifeScoreRegistry, type LifeScoreUpdater } from "@/providers/life-score-registry";

export const DEFAULT_MODULE_WEIGHT = 50;

export type ModuleLifeScoreData = {
  weight: number; // Integer 0-100
  isActive: boolean; // Is the current module activated by user
  scores: Record<string, number>; // Keyed by YYYY-MM-DD -> Integer 0-100
};

export type LifeScoreModulesMap = Partial<Record<UserModuleId, ModuleLifeScoreData>>;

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
  syncActiveModuleWeights: (activeModuleIds: readonly UserModuleId[]) => Promise<void>;
  updateLifeScore: LifeScoreUpdater;
  updateModuleWeight: (moduleId: UserModuleId, weight: number) => Promise<boolean>;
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
      for (const [dateKey, rawScore] of Object.entries(entry.scores as Record<string, unknown>)) {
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

    normalized[rawId as UserModuleId] = { isActive, weight, scores };
  }

  return normalized;
}

export function rebalanceWeightsForActiveModules(
  modules: LifeScoreModulesMap,
  activeModuleIds: readonly UserModuleId[],
  hasCalculator: (moduleId: UserModuleId) => boolean
): { nextModules: LifeScoreModulesMap; hasChanges: boolean } {
  const scoringActiveIds = activeModuleIds.filter(hasCalculator);
  const nextModules: LifeScoreModulesMap = { ...modules };
  let hasChanges = false;

  // Mark any modules no longer in activeModuleIds as inactive while preserving historical scores
  for (const [id, data] of Object.entries(nextModules) as [UserModuleId, ModuleLifeScoreData][]) {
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

async function readLifeScoreState(userId: string) {
  const { data, error } = await supabase
    .from("user_module_data")
    .select("state, updated_at")
    .eq("user_id", userId)
    .eq("module_id", LIFE_SCORE_MODULE_ID)
    .maybeSingle();
  if (error) throw new Error(error.message);

  const state: PersistedLifeScoreState = data?.state
    ? typeof data.state === "string"
      ? JSON.parse(data.state)
      : data.state
    : { modules: {} };
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("Stored Life Score data has an invalid format.");
  }

  return { state, updatedAt: data?.updated_at as string | null | undefined, exists: Boolean(data) };
}

async function saveLifeScoreChanges(
  userId: string,
  state: PersistedLifeScoreState,
  snapshot: Awaited<ReturnType<typeof readLifeScoreState>>
) {
  const updated_at = new Date().toISOString();
  if (!snapshot.exists) {
    const { error } = await supabase.from("user_module_data").insert({
      user_id: userId,
      module_id: LIFE_SCORE_MODULE_ID,
      state,
      updated_at,
    });
    if (error?.code === "23505") return false;
    if (error) throw new Error(error.message);
    return true;
  }

  const update = supabase
    .from("user_module_data")
    .update({ state, updated_at })
    .eq("user_id", userId)
    .eq("module_id", LIFE_SCORE_MODULE_ID);
  const guarded =
    snapshot.updatedAt == null
      ? update.is("updated_at", null)
      : update.eq("updated_at", snapshot.updatedAt);
  const { data, error } = await guarded.select("module_id").maybeSingle();
  if (error) throw new Error(error.message);
  return Boolean(data);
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
export const createLifeScoreStore = (
  registry: LifeScoreRegistry,
  initProps: Partial<LifeScoreStateProps> = {}
) => {
  return createStore<LifeScoreStore>((set, get) => {
    let pending = Promise.resolve();
    function enqueue<Result>(operation: () => Promise<Result>): Promise<Result> {
      const result = pending.then(operation);
      pending = result.then(
        () => undefined,
        () => undefined
      );
      return result;
    }

    const updateLifeScore: LifeScoreUpdater = (moduleId, dates = getLocalDateKey()) =>
      enqueue(async () => {
        const { userId } = get();
        const calculate = registry.getScoreCalculator(moduleId);
        if (!userId || !calculate) return;

        const dateKeys = typeof dates === "string" ? [dates] : dates;
        if (dateKeys.some((date) => !/^\d{4}-\d{2}-\d{2}$/.test(date))) {
          set({ error: "Date must use the YYYY-MM-DD format." });
          return;
        }

        if (!dateKeys.length) return;

        try {
          for (let attempt = 0; attempt < 2; attempt += 1) {
            const snapshot = await readLifeScoreState(userId);
            const { state } = snapshot;
            const existing = state.modules?.[moduleId] ?? {
              isActive: true,
              weight: DEFAULT_MODULE_WEIGHT,
              scores: {},
            };
            const scores = { ...existing.scores };
            let changed = false;

            for (const date of dateKeys) {
              const calculated = calculate(date);
              const score = calculated === null ? undefined : clampScore(calculated);
              if (scores[date] === score) continue;

              changed = true;
              if (score === undefined) delete scores[date];
              else scores[date] = score;
            }
            if (!changed) return;

            const nextModules = { ...state.modules, [moduleId]: { ...existing, scores } };
            if (await saveLifeScoreChanges(userId, { ...state, modules: nextModules }, snapshot)) {
              set({ modules: normalizeModulesMap(nextModules), error: null });
              return;
            }
          }
          throw new Error("Life Score changed during the update. Please try again.");
        } catch (error) {
          set({ error: error instanceof Error ? error.message : "Unable to update life score." });
        }
      });

    registry.registerLifeScoreUpdater(updateLifeScore);

    return {
      userId: null,
      modules: {},
      error: null,
      ...initProps,

      fetchLifeScoreData: () =>
        enqueue(async () => {
          const { userId } = get();
          if (!userId) return;

          try {
            const { state } = await readLifeScoreState(userId);
            set({ modules: normalizeModulesMap(state.modules), error: null });
          } catch (error) {
            set({ error: error instanceof Error ? error.message : "Unable to load Life Score." });
          }
        }),

      syncActiveModuleWeights: (activeModuleIds) =>
        enqueue(async () => {
          const { userId, modules } = get();
          if (!userId) return;

          const { nextModules, hasChanges } = rebalanceWeightsForActiveModules(
            modules,
            activeModuleIds,
            (id) => Boolean(registry.getScoreCalculator(id))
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
        }),

      updateLifeScore,

      updateModuleWeight: (moduleId, weight) =>
        enqueue(async () => {
          try {
            if (!Number.isFinite(weight) || weight < 0 || weight > 100) {
              throw new Error("Module weight must be between 0 and 100.");
            }

            const { userId } = get();
            if (!userId) throw new Error("Sign in to update Life Score weights.");

            const snapshot = await readLifeScoreState(userId);
            const { state } = snapshot;
            const modules = normalizeModulesMap(state.modules);
            const selected = modules[moduleId];
            if (!selected?.isActive)
              throw new Error("Only active modules can contribute to Life Score.");

            const selectedWeight = clampWeight(weight);
            const peers = Object.entries(modules).filter(([id, module]) => {
              return id !== moduleId && module.isActive;
            });
            const totalPeerWeight = peers.reduce((sum, [, module]) => sum + module.weight, 0);
            const remaining = 100 - selectedWeight;
            const shares = peers.map(([id, module]) => {
              const exact =
                remaining * (totalPeerWeight ? module.weight / totalPeerWeight : 1 / peers.length);
              const whole = Math.floor(exact);
              return { id, whole, fraction: exact - whole };
            });
            shares.sort((a, b) => b.fraction - a.fraction);
            const leftover = remaining - shares.reduce((sum, share) => sum + share.whole, 0);
            const nextModules = { ...state.modules };
            nextModules[moduleId] = { ...state.modules[moduleId]!, weight: selectedWeight };
            shares.forEach(({ id, whole }, index) => {
              const peerId = id as UserModuleId;
              nextModules[peerId] = {
                ...state.modules[peerId]!,
                weight: whole + Number(index < leftover),
              };
            });

            if (
              !(await saveLifeScoreChanges(userId, { ...state, modules: nextModules }, snapshot))
            ) {
              throw new Error("Life Score changed during the save. Try again.");
            }

            set({ modules: normalizeModulesMap(nextModules), error: null });
            return true;
          } catch (error) {
            set({
              error: error instanceof Error ? error.message : "Unable to update module weight.",
            });
            return false;
          }
        }),
    };
  });
};
