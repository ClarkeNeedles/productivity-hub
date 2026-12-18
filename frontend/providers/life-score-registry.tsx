import type { UserModuleId } from "@/configs/modules-config";

type ScoreCalculator = (dateKey: string) => number | null;
export type LifeScoreUpdater = (moduleId: UserModuleId, dateKey?: string) => Promise<void>;

const calculators = new Map<UserModuleId, ScoreCalculator>();
let updateHandler: LifeScoreUpdater | null = null;

export function registerScoreCalculator(moduleId: UserModuleId, fn: ScoreCalculator) {
  calculators.set(moduleId, fn);
}

export function getScoreCalculator(moduleId: UserModuleId): ScoreCalculator | undefined {
  return calculators.get(moduleId);
}

export function registerLifeScoreUpdater(fn: LifeScoreUpdater) {
  updateHandler = fn;
}

export async function updateLifeScore(moduleId: UserModuleId, dateKey?: string): Promise<void> {
  if (updateHandler) {
    await updateHandler(moduleId, dateKey);
  }
}
