"use client";

import { createContext, useRef, useContext, useEffect, type ReactNode } from "react";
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
import { createLifeScoreStore, type LifeScoreStore } from "@/stores/life-score-store";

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
  const storesRef = useRef<ModuleStores>(null);

  if (!storesRef.current) {
    // Instantiate all module stores simultaneously on mount
    storesRef.current = {
      streakStore: createStreakStore({ userId }),
      modulesStore: createModulesStore({ userId }),
      metricsStore: createMetricsStore(),
      habitTrackerStore: createHabitTrackerStore({ userId }),
      financialTrackerStore: createFinancialTrackerStore({ userId }),
      lifeScoreStore: createLifeScoreStore({ userId }),
    }; // Instantiate
  }

  // Automate hydration for all modules right here on startup
  useEffect(() => {
    if (userId && storesRef.current) {
      storesRef.current.streakStore.getState().fetchStreak();
      storesRef.current.modulesStore.getState().fetchActiveModuleIds();
      storesRef.current.habitTrackerStore.getState().fetchHabits();
      storesRef.current.financialTrackerStore.getState().fetchFinancialData();
      storesRef.current.lifeScoreStore.getState().fetchLifeScoreData();
    } // Hydrate
  }, [userId]);

  return (
    <ModuleStoresContext.Provider value={storesRef.current}>
      {children}
    </ModuleStoresContext.Provider>
  );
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
