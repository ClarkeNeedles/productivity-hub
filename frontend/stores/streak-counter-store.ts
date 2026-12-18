import { createStore } from "zustand";
import { createClient } from "@/utils/supabase/client";
import { STREAK_COUNTER_MODULE_ID } from "@/configs/modules-config";
import type { LifeScoreRegistry } from "@/providers/life-score-registry";

export interface StreakStateProps {
  userId: string | null;
  currentStreak: number;
  bestStreak: number;
  streakStartedAt: string | null;
  resetHistory: string[];
  error: string | null;
}

export interface StreakActions {
  fetchStreak: () => Promise<void>;
  resetStreak: () => Promise<void>;
}

export type StreakStore = StreakStateProps & StreakActions;

const supabase = createClient();
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

// Create a function that constructs the store instance on-demand
export const createStreakStore = (
  registry: LifeScoreRegistry,
  initProps: Partial<StreakStateProps> = {}
) => {
  let resetting = false;
  const store = createStore<StreakStore>((set, get) => ({
    userId: null,
    currentStreak: 0,
    bestStreak: 0,
    streakStartedAt: null,
    resetHistory: [],
    error: null,
    ...initProps, // Allows passing initial hydration data from Server Components

    // Called automatically on app startup
    fetchStreak: async () => {
      const { userId } = get();
      if (!userId) return;

      const { data, error } = await supabase
        .from("user_module_data")
        .select("state")
        .eq("user_id", userId)
        .eq("module_id", STREAK_COUNTER_MODULE_ID)
        .single();

      if (error && error.code !== "PGRST116") {
        set({ error: error.message });
        return;
      }

      const nowIso = new Date().toISOString();

      if (data?.state) {
        type PersistedStreakState = {
          best_streak?: number;
          streak_started_at?: string;
          reset_history?: string[];
        };

        let dbState: PersistedStreakState;

        try {
          dbState = (
            typeof data.state === "string" ? JSON.parse(data.state) : data.state
          ) as PersistedStreakState;
        } catch {
          set({ error: "Stored streak data is not valid JSON." });
          return;
        }

        // Calculate streak based on previous reset
        const startedAt = dbState.streak_started_at ?? nowIso;
        const nowMs = new Date().getTime();
        const startMs = new Date(startedAt).getTime();
        const computedStreak = Math.floor((nowMs - startMs) / TWENTY_FOUR_HOURS_MS);

        const previousBest = dbState.best_streak ?? 0;
        const newBest = computedStreak > previousBest ? computedStreak : previousBest;

        set({
          currentStreak: computedStreak,
          bestStreak: newBest,
          streakStartedAt: startedAt,
          resetHistory: dbState.reset_history ?? [],
        });

        // If your best streak changed because time advanced, update the DB silently
        if (newBest > previousBest) {
          await supabase.from("user_module_data").upsert({
            user_id: userId,
            module_id: STREAK_COUNTER_MODULE_ID,
            state: { ...dbState, best_streak: newBest },
            updated_at: nowIso,
          });
        }
      } else {
        // First-time initialization setup if no row exists
        const { error: initError } = await supabase.from("user_module_data").upsert({
          user_id: userId,
          module_id: STREAK_COUNTER_MODULE_ID,
          state: { best_streak: 0, streak_started_at: nowIso, reset_history: [] },
          updated_at: nowIso,
        });
        if (initError) {
          set({ error: initError.message });
          return;
        }
        set({ currentStreak: 0, bestStreak: 0, streakStartedAt: nowIso, error: null });
      }
    },

    resetStreak: async () => {
      const { userId, resetHistory, bestStreak } = get();
      if (!userId || resetting) return;

      resetting = true;
      try {
        const now = new Date();
        const nowIso = now.toISOString();
        const updatedHistory = [nowIso, ...resetHistory];
        const { error } = await supabase.from("user_module_data").upsert({
          user_id: userId,
          module_id: STREAK_COUNTER_MODULE_ID,
          state: {
            best_streak: bestStreak,
            streak_started_at: nowIso,
            reset_history: updatedHistory,
          },
          updated_at: nowIso,
        });
        if (error) throw new Error(error.message);

        set({
          currentStreak: 0,
          streakStartedAt: nowIso,
          resetHistory: updatedHistory,
          error: null,
        });
        await registry.updateLifeScore(STREAK_COUNTER_MODULE_ID, getLocalDateKey(now));
      } catch (error) {
        set({ error: error instanceof Error ? error.message : "Unable to reset streak." });
      } finally {
        resetting = false;
      }
    },
  }));

  registry.registerScoreCalculator(STREAK_COUNTER_MODULE_ID, (date) => {
    const { streakStartedAt, resetHistory } = store.getState();
    const resetDates = resetHistory.map((timestamp) => getLocalDateKey(new Date(timestamp)));
    if (resetDates.includes(date)) return 0;

    const start = streakStartedAt && getLocalDateKey(new Date(streakStartedAt));
    return (start && start <= date) || resetDates.some((resetDate) => resetDate <= date)
      ? 100
      : null;
  });

  return store;
};

function getLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
