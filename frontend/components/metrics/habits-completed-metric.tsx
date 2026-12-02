"use client";

import { useHabitTrackerStore } from "@/providers/module-stores-provider";
import { getLocalDateKey, isHabitDueOnDate } from "@/stores/habit-tracker-store";

export function HabitsCompletedTodayMetric() {
  const habits = useHabitTrackerStore((state) => state.habits);
  const completions = useHabitTrackerStore((state) => state.completions);

  const today = getLocalDateKey();
  const dueHabits = habits.filter((habit) => !habit.archivedAt && isHabitDueOnDate(habit, today));
  const completedToday = dueHabits.filter((habit) =>
    completions.some(
      (completion) => completion.habitId === habit.id && completion.completedOn === today
    )
  ).length;

  return (
    <div className="rounded-xl border border-slate-100 bg-white p-5 shadow-sm dark:border-slate-800/60 dark:bg-slate-900/40">
      <span className="text-[0.68rem] font-bold tracking-[0.15em] text-slate-400 uppercase dark:text-slate-500">
        Today
      </span>
      <p className="mt-1 text-3xl font-black text-slate-800 dark:text-white">
        {completedToday}/{dueHabits.length}
      </p>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">habits complete</p>
    </div>
  );
}
