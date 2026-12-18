"use client";

import { createContext, useState, useContext, useEffect, type ReactNode } from "react";
import { useStore } from "zustand";

// Import all module store creators
import { createStreakStore, type StreakStore } from "@/stores/streak-counter-store";
import { createModulesStore, type ModulesStore } from "@/stores/modules-store";
import { createMetricsStore, type MetricsStore } from "@/stores/metrics-store";
import { createHabitTrackerStore, type HabitTrackerStore } from "@/stores/habit-tracker-store";
import {
  createFinancialTrackerStore,
  type FinancialTrackerStore,
} from "@/stores/financial-tracker-store";
import {
  createLifeScoreStore,
  getLocalDateKey,
  type LifeScoreStore,
} from "@/stores/life-score-store";

import { createLifeScoreRegistry, getScoreDateKeys } from "@/providers/life-score-registry";
import { HABIT_TRACKER_MODULE_ID, STREAK_COUNTER_MODULE_ID } from "@/configs/modules-config";

interface ModuleStores {
  streakStore: ReturnType<typeof createStreakStore>;
  modulesStore: ReturnType<typeof createModulesStore>;
  metricsStore: ReturnType<typeof createMetricsStore>;
  habitTrackerStore: ReturnType<typeof createHabitTrackerStore>;
  financialTrackerStore: ReturnType<typeof createFinancialTrackerStore>;
  lifeScoreStore: ReturnType<typeof createLifeScoreStore>;
} // ModuleStores

const ModuleStoresContext = createContext<ModuleStores | undefined>(undefined);

export const ModuleStoresProvider = ({
  children,
  userId,
}: {
  children: ReactNode;
  userId: string;
}) => {
  const [stores] = useState<ModuleStores>(() => {
    const registry = createLifeScoreRegistry();
    const lifeScoreStore = createLifeScoreStore(registry, { userId });

    // Instantiate all module stores simultaneously on mount
    return {
      modulesStore: createModulesStore({ userId }, (ids) =>
        lifeScoreStore.getState().syncActiveModuleWeights(ids)
      ),
      metricsStore: createMetricsStore(),
      streakStore: createStreakStore(registry, { userId }),
      habitTrackerStore: createHabitTrackerStore(registry, { userId }),
      financialTrackerStore: createFinancialTrackerStore({ userId }),
      lifeScoreStore,
    }; // Instantiate
  });

  // Automate hydration for all modules right here on startup
  useEffect(() => {
    if (!userId) return;

    let cancelled = false;
    const { streakStore, modulesStore, habitTrackerStore, financialTrackerStore, lifeScoreStore } =
      stores;
    void financialTrackerStore.getState().fetchFinancialData();
    void Promise.all([
      streakStore.getState().fetchStreak(),
      modulesStore.getState().fetchActiveModuleIds(),
      habitTrackerStore.getState().fetchHabits(),
      lifeScoreStore.getState().fetchLifeScoreData(),
    ]).then(async () => {
      if (cancelled || modulesStore.getState().error || lifeScoreStore.getState().error) return;

      const today = getLocalDateKey();
      const { activeModuleIds } = modulesStore.getState();
      for (const id of activeModuleIds) {
        if (cancelled) return;
        if (id === STREAK_COUNTER_MODULE_ID && streakStore.getState().error) continue;
        if (id === HABIT_TRACKER_MODULE_ID && habitTrackerStore.getState().error) continue;

        const { modules, updateLifeScore } = lifeScoreStore.getState();
        const scores = modules[id]?.scores ?? {};
        const lastDate = Object.keys(scores)
          .sort()
          .findLast((date) => date <= today);
        const dates = getScoreDateKeys(lastDate ?? today, today).filter(
          (date) => date === today || scores[date] === undefined
        );
        await updateLifeScore(id, dates);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [stores, userId]);

  return <ModuleStoresContext.Provider value={stores}>{children}</ModuleStoresContext.Provider>;
};

// Create scoped hooks so components can tap into exactly what they need
export const useStreakCounterStore = <T,>(selector: (store: StreakStore) => T): T => {
  const context = useContext(ModuleStoresContext);
  if (!context) throw new Error("useModulesStreak must be used within ModuleStoresProvider");

  return useStore(context.streakStore, selector);
};

export const useModulesStore = <T,>(selector: (store: ModulesStore) => T): T => {
  const context = useContext(ModuleStoresContext);
  if (!context) throw new Error("useModulesStreak must be used within ModuleStoresProvider");

  return useStore(context.modulesStore, selector);
};

export const useMetricsStore = <T,>(selector: (store: MetricsStore) => T): T => {
  const context = useContext(ModuleStoresContext);
  if (!context) throw new Error("useModulesStreak must be used within ModuleStoresProvider");

  return useStore(context.metricsStore, selector);
};

export const useHabitTrackerStore = <T,>(selector: (store: HabitTrackerStore) => T): T => {
  const context = useContext(ModuleStoresContext);
  if (!context) throw new Error("useHabitTrackerStore must be used within ModuleStoresProvider");

  return useStore(context.habitTrackerStore, selector);
};

export const useFinancialTrackerStore = <T,>(selector: (store: FinancialTrackerStore) => T): T => {
  const context = useContext(ModuleStoresContext);
  if (!context)
    throw new Error("useFinancialTrackerStore must be used within ModuleStoresProvider");

  return useStore(context.financialTrackerStore, selector);
};

export const useLifeScoreStore = <T,>(selector: (store: LifeScoreStore) => T): T => {
  const context = useContext(ModuleStoresContext);
  if (!context) throw new Error("useLifeScoreStore must be used within ModuleStoresProvider");

  return useStore(context.lifeScoreStore, selector);
};

// End of file
