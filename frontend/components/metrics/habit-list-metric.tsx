"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Settings2 } from "lucide-react";
import { getLocalDateKey, isHabitDueOnDate, type Habit } from "@/stores/habit-tracker-store";
import { useHabitTrackerStore } from "@/providers/module-stores-provider";

function isCompletedOnDate(habit: Habit, completedHabitIds: ReadonlySet<string>, dateKey: string) {
  return isHabitDueOnDate(habit, dateKey) && completedHabitIds.has(habit.id);
}

export function HabitListMetric() {
  const habits = useHabitTrackerStore((state) => state.habits);
  const completions = useHabitTrackerStore((state) => state.completions);
  const error = useHabitTrackerStore((state) => state.error);
  const completeHabitForDate = useHabitTrackerStore((state) => state.completeHabitForDate);
  const uncompleteHabitForDate = useHabitTrackerStore((state) => state.uncompleteHabitForDate);

  const today = getLocalDateKey();
  const [selectedDate, setSelectedDate] = useState(today);

  // Generate Today, Yesterday, and 2 Days Ago using local date keys
  const recentDays = [0, 1, 2].map((daysAgo) => {
    const date = new Date();
    date.setDate(date.getDate() - daysAgo);
    const key = getLocalDateKey(date);

    let label = date.toLocaleDateString("en-CA", {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
    if (daysAgo === 0) label = "Today";
    if (daysAgo === 1) label = "Yesterday";

    return { key, label };
  });

  const completedHabitIds = new Set(
    completions
      .filter((completion) => completion.completedOn === selectedDate)
      .map((completion) => completion.habitId)
  );

  const dueHabits = habits
    .filter((habit) => !habit.archivedAt && isHabitDueOnDate(habit, selectedDate))
    .sort((a, b) => {
      const aDone = completedHabitIds.has(a.id);
      const bDone = completedHabitIds.has(b.id);
      if (aDone !== bDone) return aDone ? 1 : -1;
      return a.title.localeCompare(b.title);
    });

  const completedCount = dueHabits.filter((habit) =>
    isCompletedOnDate(habit, completedHabitIds, selectedDate)
  ).length;

  const toggleCompletion = async (habit: Habit) => {
    if (isCompletedOnDate(habit, completedHabitIds, selectedDate)) {
      await uncompleteHabitForDate(habit.id, selectedDate);
    } else {
      await completeHabitForDate(habit.id, selectedDate);
    }
  };

  const selectedDayLabel =
    recentDays.find((day) => day.key === selectedDate)?.label ?? selectedDate;

  return (
    <section className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm dark:border-slate-800/60 dark:bg-slate-900/40">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-[0.16em] text-slate-400 uppercase dark:text-slate-500">
            {selectedDate === today ? "Today's Habits" : `${selectedDayLabel}'s Habits`}
          </p>
          <h2 className="mt-1 text-xl font-semibold text-slate-900 dark:text-white">
            {completedCount}/{dueHabits.length} complete
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select day"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:border-blue-300 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {recentDays.map((day) => (
              <option key={day.key} value={day.key}>
                {day.label}
              </option>
            ))}
          </select>

          <Link
            href="/modules/habit-tracker/settings"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 hover:border-blue-300 hover:text-blue-600 dark:border-slate-700 dark:text-slate-300 dark:hover:border-blue-500 dark:hover:text-blue-400"
          >
            <Settings2 size={16} aria-hidden="true" />
            Manage Habits
          </Link>
        </div>
      </div>

      {error && (
        <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
          {error}
        </p>
      )}

      {dueHabits.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
          {selectedDate === today
            ? "No habits are scheduled for today."
            : `No habits were scheduled for ${selectedDayLabel}.`}
        </p>
      ) : (
        <div className="max-h-[34rem] space-y-2 overflow-y-auto pr-1">
          {dueHabits.map((habit) => {
            const completed = isCompletedOnDate(habit, completedHabitIds, selectedDate);

            return (
              <div
                key={habit.id}
                className="flex items-center gap-3 rounded-lg border border-slate-100 px-3 py-3 dark:border-slate-800"
              >
                <button
                  type="button"
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${completed ? "border-blue-600 bg-blue-600 text-white" : "border-slate-300 text-transparent dark:border-slate-600"}`}
                  onClick={() => toggleCompletion(habit)}
                  aria-label={
                    completed ? `Mark ${habit.title} incomplete` : `Complete ${habit.title}`
                  }
                  aria-pressed={completed}
                >
                  <Check size={15} aria-hidden="true" />
                </button>

                <p
                  className={`truncate text-sm font-medium ${completed ? "text-slate-400 line-through" : "text-slate-800 dark:text-slate-100"}`}
                >
                  {habit.title}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
