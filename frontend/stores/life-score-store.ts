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

function distributeWeight(budget: number, weights: readonly number[]): number[] {
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const shares = weights.map((weight, index) => {
    const exact = total > 0 ? (budget * weight) / total : budget / weights.length;
    const whole = Math.floor(exact);
    return { index, whole, fraction: exact - whole };
  });
  const result = shares.map(({ whole }) => whole);
  const leftover = budget - result.reduce((sum, weight) => sum + weight, 0);
  shares.sort((a, b) => b.fraction - a.fraction);
  for (const { index } of shares.slice(0, leftover)) result[index] += 1;
  return result;
}

export function rebalanceWeightsForActiveModules(
  modules: LifeScoreModulesMap,
  activeModuleIds: readonly UserModuleId[],
  hasCalculator: (moduleId: UserModuleId) => boolean
): { nextModules: LifeScoreModulesMap; hasChanges: boolean } {
  const scoringIds = new Set(activeModuleIds.filter(hasCalculator));
  const nextModules = { ...modules };
  let hasChanges = false;
  let removedActive = false;

  function setWeight(id: UserModuleId, isActive: boolean, weight: number) {
    const existing = modules[id];
    if (existing?.isActive === isActive && existing.weight === weight) return;
    nextModules[id] = { scores: {}, ...existing, isActive, weight };
    hasChanges = true;
  }

  for (const id of Object.keys(modules) as UserModuleId[]) {
    if (scoringIds.has(id)) continue;
    removedActive ||= modules[id]?.isActive === true;
    setWeight(id, false, 0);
  }

  const continuing = [...scoringIds].filter((id) => modules[id]?.isActive);
  const incoming = [...scoringIds].filter((id) => !modules[id]?.isActive);
  if (!incoming.length && continuing.length === 1 && !removedActive) {
    return { nextModules, hasChanges };
  }

  const incomingBudget = scoringIds.size
    ? Math.round((100 * incoming.length) / scoringIds.size)
    : 0;
  const incomingWeights = distributeWeight(
    incomingBudget,
    incoming.map(() => 0)
  );
  const continuingWeights = distributeWeight(
    100 - incomingBudget,
    continuing.map((id) => modules[id]?.weight ?? 0)
  );

  incoming.forEach((id, index) => setWeight(id, true, incomingWeights[index]));
  continuing.forEach((id, index) => setWeight(id, true, continuingWeights[index]));
  return { nextModules, hasChanges };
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
  const contributors = Object.values(modules).filter((data) => data?.isActive && data.weight > 0);
  const [first] = contributors;
  if (!first) return [];

  const excluded = Object.values(modules).filter(
    (data) => data && (!data.isActive || data.weight <= 0)
  );

  return Object.keys(first.scores)
    .sort()
    .flatMap((date) => {
      if (
        contributors.some((data) => typeof data.scores[date] !== "number") ||
        excluded.some((data) => typeof data.scores[date] === "number")
      ) {
        return [];
      }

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
          const { userId } = get();
          if (!userId) return;

          try {
            for (let attempt = 0; attempt < 2; attempt += 1) {
              const snapshot = await readLifeScoreState(userId);
              const { state } = snapshot;
              const modules = normalizeModulesMap(state.modules);
              const { nextModules, hasChanges } = rebalanceWeightsForActiveModules(
                modules,
                activeModuleIds,
                (id) => Boolean(registry.getScoreCalculator(id))
              );

              if (!hasChanges) return;

              const savedModules = { ...state.modules };
              for (const id of Object.keys(nextModules) as UserModuleId[]) {
                const next = nextModules[id];
                if (next && next !== modules[id]) {
                  savedModules[id] = {
                    ...next,
                    ...savedModules[id],
                    weight: next.weight,
                    isActive: next.isActive,
                  };
                }
              }
              if (
                await saveLifeScoreChanges(userId, { ...state, modules: savedModules }, snapshot)
              ) {
                set({ modules: nextModules, error: null });
                return;
              }
            }
            throw new Error("Life Score changed during the weight sync. Please reload to retry.");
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
            const peerWeights = distributeWeight(
              100 - selectedWeight,
              peers.map(([, module]) => module.weight)
            );
            const nextModules = { ...state.modules };
            nextModules[moduleId] = { ...state.modules[moduleId]!, weight: selectedWeight };
            peers.forEach(([id], index) => {
              const peerId = id as UserModuleId;
              nextModules[peerId] = {
                ...state.modules[peerId]!,
                weight: peerWeights[index],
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
