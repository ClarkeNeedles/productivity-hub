import type { ModuleMetricDefinition } from "@/types/module-metric-definition";
import {
  HABIT_TRACKER_MODULE_ID,
  STREAK_COUNTER_MODULE_ID,
  TODO_LIST_MODULE_ID,
  FINANCIAL_TRACKER_MODULE_ID,
  type ModuleId,
} from "@/configs/modules-config";
import { CurrentStreakMetric } from "@/components/metrics/current-streak-metric";
import { BestStreakMetric } from "@/components/metrics/best-streak-metric";
import { HabitsCompletedMetric } from "@/components/metrics/habits-completed-metric";
import { NetIncomeMetric } from "@/components/metrics/net-income-metric";
import { LifeScoreMainMetric } from "@/components/metrics/life-score-main-metric";
// import { Metric } from ...

export const AVAILABLE_METRICS = [
  "current-streak",
  "best-streak",
  "habits-completed",
  "financial-log",
  "net-income",
  "life-score-main",
] as const;

// Evaluates to "current-streak" | "best-streak" | etc.
export type MetricId = (typeof AVAILABLE_METRICS)[number];

export const AVAILABLE_MODULE_METRICS = {
  [STREAK_COUNTER_MODULE_ID]: [
    { id: "current-streak", name: "Current Streak", renderMetric: CurrentStreakMetric },
    { id: "best-streak", name: "Best Streak", renderMetric: BestStreakMetric },
  ],
  [HABIT_TRACKER_MODULE_ID]: [
    { id: "habits-completed", name: "Habits Completed", renderMetric: HabitsCompletedMetric },
  ],
  [TODO_LIST_MODULE_ID]: [],
  [FINANCIAL_TRACKER_MODULE_ID]: [
    { id: "net-income", name: "Financial Net Income", renderMetric: NetIncomeMetric }
  ],
} satisfies Record<ModuleId, readonly ModuleMetricDefinition<MetricId>[]>;

export const DEFAULT_MODULE_METRICS = {
  [STREAK_COUNTER_MODULE_ID]: ["current-streak", "best-streak"],
  [HABIT_TRACKER_MODULE_ID]: ["habits-completed"],
  [TODO_LIST_MODULE_ID]: [],
  [FINANCIAL_TRACKER_MODULE_ID]: ["net-income"],
} satisfies Record<ModuleId, MetricId[]>;
