import { createStore } from "zustand";
import { DEFAULT_MODULE_METRICS, MetricId } from "@/configs/metrics-config";
import { UserModuleId } from "@/configs/modules-config";

export interface MetricsStateProps {
  activeModuleMetricIds: Record<UserModuleId, MetricId[]>; // Keyed by UserModuleId
}

export interface MetricsActions {
  setActiveModuleMetricIds: (moduleId: UserModuleId, metricIds: MetricId[]) => void;
}

export type MetricsStore = MetricsStateProps & MetricsActions;

// Create a function that constructs the store instance on-demand
export const createMetricsStore = (initProps: Partial<MetricsStateProps> = {}) => {
  return createStore<MetricsStore>((set) => ({
    // Default metrics are assigned here
    activeModuleMetricIds: DEFAULT_MODULE_METRICS,
    ...initProps, // Allows passing initial hydration data from Server Components

    setActiveModuleMetricIds: (moduleId, metricIds) =>
      set((state) => ({
        activeModuleMetricIds: {
          ...state.activeModuleMetricIds,
          [moduleId]: metricIds, // Safely sets or overrides selections for that ID
        },
      })),
  }));
};
