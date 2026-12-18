import type { UserModuleId } from "@/configs/modules-config";

type ScoreCalculator = (dateKey: string) => number | null;
export type LifeScoreUpdater = (
  moduleId: UserModuleId,
  dates?: string | readonly string[]
) => Promise<void>;

export function createLifeScoreRegistry() {
  const calculators = new Map<UserModuleId, ScoreCalculator>();
  let updateHandler: LifeScoreUpdater | undefined;

  return {
    registerScoreCalculator(moduleId: UserModuleId, calculate: ScoreCalculator) {
      calculators.set(moduleId, calculate);
    },
    getScoreCalculator(moduleId: UserModuleId) {
      return calculators.get(moduleId);
    },
    registerLifeScoreUpdater(update: LifeScoreUpdater) {
      updateHandler = update;
    },
    async updateLifeScore(moduleId: UserModuleId, dates?: string | readonly string[]) {
      await updateHandler?.(moduleId, dates);
    },
  };
}

export type LifeScoreRegistry = ReturnType<typeof createLifeScoreRegistry>;

export function getScoreDateKeys(start: string, end: string): string[] {
  const dates: string[] = [];
  const cursor = new Date(`${start}T00:00:00Z`);
  const last = new Date(`${end}T00:00:00Z`);
  while (cursor <= last) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}
