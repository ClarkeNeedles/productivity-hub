export const STREAK_COUNTER_MODULE_ID = "streak-counter" as const;
export const HABIT_TRACKER_MODULE_ID = "habit-tracker" as const;
export const TODO_LIST_MODULE_ID = "todo-list" as const;
export const FINANCIAL_TRACKER_MODULE_ID = "financial-tracker" as const;

export const USER_MODULE_IDS = [
  STREAK_COUNTER_MODULE_ID,
  HABIT_TRACKER_MODULE_ID,
  TODO_LIST_MODULE_ID,
  FINANCIAL_TRACKER_MODULE_ID,
] as const;

export type UserModuleId = (typeof USER_MODULE_IDS)[number];

export const ADD_MODULE_ID = "add-module" as const;
export const LIFE_SCORE_MODULE_ID = "life-score" as const;

export const SYSTEM_MODULE_IDS = [ADD_MODULE_ID, LIFE_SCORE_MODULE_ID] as const;
export type SystemModuleId = (typeof SYSTEM_MODULE_IDS)[number];

export const MODULE_IDS = [...USER_MODULE_IDS, ...SYSTEM_MODULE_IDS] as const;
export type ModuleId = UserModuleId | SystemModuleId;

// Only IDs with a focused module page are routable under /modules.
export const FOCUSED_MODULE_IDS = [...USER_MODULE_IDS, ADD_MODULE_ID] as const;
export type FocusedModuleId = (typeof FOCUSED_MODULE_IDS)[number];
