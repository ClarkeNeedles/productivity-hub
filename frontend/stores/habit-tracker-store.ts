import { createStore } from "zustand";
import { createClient } from "@/utils/supabase/client";
import { HABIT_TRACKER_MODULE_ID } from "@/configs/modules-config";
import { getScoreDateKeys, type LifeScoreRegistry } from "@/providers/life-score-registry";

export type Habit = {
  id: string;
  title: string;
  repeatEveryDays: number;
  startsOn: string;
  createdAt: string;
  archivedAt: string | null;
};

export type HabitCompletion = {
  id: string;
  habitId: string;
  completedOn: string;
  completedAt: string;
};

export type CreateHabitInput = {
  title: string;
  repeatEveryDays: number;
  startsOn: string;
};

export type UpdateHabitInput = Partial<CreateHabitInput>;

export interface HabitTrackerStateProps {
  userId: string | null;
  habits: Habit[];
  completions: HabitCompletion[];
  error: string | null;
}

export interface HabitTrackerActions {
  fetchHabits: () => Promise<void>;
  createHabit: (input: CreateHabitInput) => Promise<void>;
  updateHabit: (habitId: string, input: UpdateHabitInput) => Promise<void>;
  archiveHabit: (habitId: string) => Promise<void>;
  completeHabitForDate: (habitId: string, completedOn: string) => Promise<void>;
  uncompleteHabitForDate: (habitId: string, completedOn: string) => Promise<void>;
}

export type HabitTrackerStore = HabitTrackerStateProps & HabitTrackerActions;

type PersistedHabitState = {
  habits: Habit[];
  completions: HabitCompletion[];
};

type StoredHabit = Partial<Habit> & {
  id: string;
  intervalDays?: number;
  startDate?: string;
};

const supabase = createClient();

function getLocalDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getDateFromKey(dateKey: string): Date {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function isHabitDueOnDate(habit: Habit, dateKey: string): boolean {
  const startDate = getDateFromKey(habit.startsOn);
  const targetDate = getDateFromKey(dateKey);
  const elapsedDays = Math.floor(
    (targetDate.getTime() - startDate.getTime()) / (24 * 60 * 60 * 1000)
  );

  return elapsedDays >= 0 && elapsedDays % habit.repeatEveryDays === 0;
}

function validateHabitInput(input: CreateHabitInput): CreateHabitInput {
  const title = input.title.trim();

  if (!title) throw new Error("Habit title is required.");
  if (!Number.isInteger(input.repeatEveryDays) || input.repeatEveryDays < 1) {
    throw new Error("Habit interval must be a whole number greater than zero.");
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.startsOn)) {
    throw new Error("Habit start date must use the YYYY-MM-DD format.");
  }

  return { ...input, title };
}

async function persistHabitState(
  userId: string | null,
  habits: Habit[],
  completions: HabitCompletion[]
) {
  if (!userId) return;

  const { error } = await supabase.from("user_module_data").upsert({
    user_id: userId,
    module_id: HABIT_TRACKER_MODULE_ID,
    state: {
      habits,
      completions,
    } satisfies PersistedHabitState,
    updated_at: new Date().toISOString(),
  });

  if (error) throw new Error(error.message);
}

export const createHabitTrackerStore = (
  registry: LifeScoreRegistry,
  initProps: Partial<HabitTrackerStateProps> = {}
) => {
  const store = createStore<HabitTrackerStore>((set, get) => {
    let pending = Promise.resolve();
    function enqueue(mutate: () => Promise<void>) {
      pending = pending.then(mutate, mutate);
      return pending;
    }

    return {
      userId: null,
      habits: [],
      completions: [],
      error: null,
      ...initProps,

      fetchHabits: async () => {
        const { userId } = get();
        if (!userId) return;

        const { data, error } = await supabase
          .from("user_module_data")
          .select("state")
          .eq("user_id", userId)
          .eq("module_id", HABIT_TRACKER_MODULE_ID)
          .maybeSingle();

        if (error) {
          set({ error: error.message });
          return;
        }

        if (!data?.state) return;

        try {
          const state = (
            typeof data.state === "string" ? JSON.parse(data.state) : data.state
          ) as Partial<PersistedHabitState> & {
            habits?: StoredHabit[];
          };

          const habits: Habit[] = (state.habits ?? []).map((habit) => ({
            id: habit.id,
            title: habit.title ?? "Untitled habit",
            repeatEveryDays: habit.repeatEveryDays ?? 1,
            startsOn: habit.startsOn ?? getLocalDateKey(),
            createdAt: habit.createdAt ?? new Date().toISOString(),
            archivedAt: habit.archivedAt ?? null,
          }));

          set({
            habits,
            completions: state.completions ?? [],
            error: null,
          });
        } catch {
          set({ error: "Stored habit data is not valid JSON." });
        }
      },

      createHabit: (input) =>
        enqueue(async () => {
          try {
            const validatedInput = validateHabitInput(input);
            const habit: Habit = {
              id: crypto.randomUUID(),
              ...validatedInput,
              createdAt: new Date().toISOString(),
              archivedAt: null,
            };
            const habits = [...get().habits, habit];

            await persistHabitState(get().userId, habits, get().completions);
            set({ habits, error: null });
            await registry.updateLifeScore(
              HABIT_TRACKER_MODULE_ID,
              getScoreDateKeys(habit.startsOn, getLocalDateKey())
            );
          } catch (error) {
            set({ error: error instanceof Error ? error.message : "Unable to create habit." });
          }
        }),

      updateHabit: (habitId, input) =>
        enqueue(async () => {
          try {
            const currentHabit = get().habits.find((habit) => habit.id === habitId);
            if (!currentHabit) throw new Error("Habit could not be found.");

            const validatedInput = validateHabitInput({
              title: input.title ?? currentHabit.title,
              repeatEveryDays: input.repeatEveryDays ?? currentHabit.repeatEveryDays,
              startsOn: input.startsOn ?? currentHabit.startsOn,
            });
            const habits = get().habits.map((habit) =>
              habit.id === habitId ? { ...habit, ...validatedInput } : habit
            );

            await persistHabitState(get().userId, habits, get().completions);
            set({ habits, error: null });
            if (
              currentHabit.startsOn !== validatedInput.startsOn ||
              currentHabit.repeatEveryDays !== validatedInput.repeatEveryDays
            ) {
              const first =
                currentHabit.startsOn < validatedInput.startsOn
                  ? currentHabit.startsOn
                  : validatedInput.startsOn;
              await registry.updateLifeScore(
                HABIT_TRACKER_MODULE_ID,
                getScoreDateKeys(first, getLocalDateKey())
              );
            }
          } catch (error) {
            set({ error: error instanceof Error ? error.message : "Unable to update habit." });
          }
        }),

      archiveHabit: (habitId) =>
        enqueue(async () => {
          try {
            const currentHabit = get().habits.find((habit) => habit.id === habitId);
            if (!currentHabit || currentHabit.archivedAt) return;
            const archivedAt = new Date();
            const habits = get().habits.map((habit) =>
              habit.id === habitId ? { ...habit, archivedAt: archivedAt.toISOString() } : habit
            );

            await persistHabitState(get().userId, habits, get().completions);
            set({ habits, error: null });
            await registry.updateLifeScore(HABIT_TRACKER_MODULE_ID, getLocalDateKey(archivedAt));
          } catch (error) {
            set({ error: error instanceof Error ? error.message : "Unable to delete habit." });
          }
        }),

      completeHabitForDate: (habitId, completedOn) =>
        enqueue(async () => {
          try {
            const habit = get().habits.find((item) => item.id === habitId);
            if (!habit || habit.archivedAt) throw new Error("Habit could not be found.");
            if (!isHabitDueOnDate(habit, completedOn)) {
              throw new Error("This habit is not scheduled for that date.");
            }

            const alreadyCompleted = get().completions.some(
              (completion) =>
                completion.habitId === habitId && completion.completedOn === completedOn
            );
            if (alreadyCompleted) return;

            const completions = [
              ...get().completions,
              {
                id: crypto.randomUUID(),
                habitId,
                completedOn,
                completedAt: new Date().toISOString(),
              },
            ];

            await persistHabitState(get().userId, get().habits, completions);
            set({ completions, error: null });
            if (completedOn <= getLocalDateKey()) {
              await registry.updateLifeScore(HABIT_TRACKER_MODULE_ID, completedOn);
            }
          } catch (error) {
            set({ error: error instanceof Error ? error.message : "Unable to complete habit." });
          }
        }),

      uncompleteHabitForDate: (habitId, completedOn) =>
        enqueue(async () => {
          try {
            const completions = get().completions.filter(
              (completion) =>
                !(completion.habitId === habitId && completion.completedOn === completedOn)
            );

            await persistHabitState(get().userId, get().habits, completions);
            set({ completions, error: null });
            if (completedOn <= getLocalDateKey()) {
              await registry.updateLifeScore(HABIT_TRACKER_MODULE_ID, completedOn);
            }
          } catch (error) {
            set({ error: error instanceof Error ? error.message : "Unable to undo completion." });
          }
        }),
    };
  });

  registry.registerScoreCalculator(HABIT_TRACKER_MODULE_ID, (date) => {
    const { habits, completions } = store.getState();
    const due = habits.filter((habit) => {
      const archivedOn = habit.archivedAt && getLocalDateKey(new Date(habit.archivedAt));
      return (!archivedOn || date < archivedOn) && isHabitDueOnDate(habit, date);
    });
    if (!due.length) return null;

    const completed = new Set(
      completions.filter((entry) => entry.completedOn === date).map((entry) => entry.habitId)
    );
    return (due.filter((habit) => completed.has(habit.id)).length / due.length) * 100;
  });

  return store;
};

export { getLocalDateKey, isHabitDueOnDate };
