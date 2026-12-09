import type { ModuleId } from "@/configs/modules-config";

type ScoreCalculator = (dateKey: string) => number | null;
export type LifeScoreUpdater = (moduleId: ModuleId, dateKey?: string) => Promise<void>;

const calculators = new Map<ModuleId, ScoreCalculator>();
let updateHandler: LifeScoreUpdater | null = null;

export function registerScoreCalculator(moduleId: ModuleId, fn: ScoreCalculator) {
  calculators.set(moduleId, fn);
}

export function getScoreCalculator(moduleId: ModuleId): ScoreCalculator | undefined {
  return calculators.get(moduleId);
}

export function registerLifeScoreUpdater(fn: LifeScoreUpdater) {
  updateHandler = fn;
}

export async function updateLifeScore(moduleId: ModuleId, dateKey?: string): Promise<void> {
  if (updateHandler) {
    await updateHandler(moduleId, dateKey);
  }
}