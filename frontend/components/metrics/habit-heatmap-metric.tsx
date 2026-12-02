"use client";

import { useMemo, useState } from "react";
import { useHabitTrackerStore } from "@/providers/modules-store-provider";
import { getLocalDateKey, isHabitDueOnDate } from "@/stores/habit-tracker-store";

function formatDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export function HabitHeatmapMetric() {
  const habits = useHabitTrackerStore((state) => state.habits);
  const completions = useHabitTrackerStore((state) => state.completions);

  const activeHabits = useMemo(() => habits.filter((habit) => !habit.archivedAt), [habits]);
  const activeHabitIds = useMemo(
    () => new Set(activeHabits.map((habit) => habit.id)),
    [activeHabits]
  );
  const todayStr = getLocalDateKey();
  const currentYear = new Date().getFullYear();

  // Derive earliest year from habit start dates and completion records
  const availableYears = useMemo(() => {
    let earliestYear = currentYear;

    activeHabits.forEach((habit) => {
      if (!habit.startsOn) return;
      const year = Number(habit.startsOn.slice(0, 4));
      if (!Number.isNaN(year) && year < earliestYear) {
        earliestYear = year;
      }
    });

    completions.forEach((completion) => {
      if (!activeHabitIds.has(completion.habitId)) return;
      if (!completion.completedOn) return;
      const year = Number(completion.completedOn.slice(0, 4));
      if (!Number.isNaN(year) && year < earliestYear) {
        earliestYear = year;
      }
    });

    const years: number[] = [];
    for (let year = currentYear; year >= earliestYear; year--) {
      years.push(year);
    }
    return years;
  }, [activeHabits, activeHabitIds, completions, currentYear]);

  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const activeYear = availableYears.includes(selectedYear) ? selectedYear : currentYear;

  // Map each YYYY-MM-DD to the Set of habitIds completed on that day
  const completionsByDate = useMemo(() => {
    const map: Record<string, Set<string>> = {};

    completions.forEach((completion) => {
      if (!activeHabitIds.has(completion.habitId)) return;
      if (!completion.completedOn) return;
      if (!map[completion.completedOn]) {
        map[completion.completedOn] = new Set();
      }
      map[completion.completedOn].add(completion.habitId);
    });

    return map;
  }, [activeHabitIds, completions]);

  // Build Jan 1 – Dec 31 calendar grid with due counts, completed counts, and perfect-day status
  const weeks = useMemo(() => {
    const janFirst = new Date(activeYear, 0, 1);
    const decLast = new Date(activeYear, 11, 31);

    const firstWeekStart = new Date(janFirst);
    firstWeekStart.setDate(janFirst.getDate() - janFirst.getDay());

    const lastWeekEnd = new Date(decLast);
    lastWeekEnd.setDate(decLast.getDate() + (6 - decLast.getDay()));

    const generatedWeeks: {
      date: Date;
      dateStr: string;
      completedCount: number;
      dueCount: number;
      isPerfect: boolean;
      isFuture: boolean;
      inYear: boolean;
    }[][] = [];

    const cursor = new Date(firstWeekStart);

    while (cursor <= lastWeekEnd) {
      const week = Array.from({ length: 7 }, () => {
        const date = new Date(cursor);
        const dateStr = formatDateKey(date);
        const inYear = date.getFullYear() === activeYear;
        const isFuture = dateStr > todayStr;

        let dueCount = 0;
        let completedCount = 0;

        if (inYear && !isFuture) {
          const completedSet = completionsByDate[dateStr];

          activeHabits.forEach((habit) => {
            if (isHabitDueOnDate(habit, dateStr)) {
              dueCount++;
              if (completedSet?.has(habit.id)) {
                completedCount++;
              }
            }
          });
        }

        const isPerfect = !isFuture && dueCount > 0 && completedCount === dueCount;

        cursor.setDate(cursor.getDate() + 1);

        return {
          date,
          dateStr,
          completedCount,
          dueCount,
          isPerfect,
          isFuture,
          inYear,
        };
      });

      generatedWeeks.push(week);
    }

    return generatedWeeks;
  }, [activeHabits, completionsByDate, activeYear, todayStr]);

  const monthLabels = useMemo(() => {
    const labels: { name: string; colSpan: number }[] = [];
    const monthNames = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ];

    if (weeks.length === 0) return [];

    const getColumnMonth = (week: (typeof weeks)[number]) => {
      const firstDayInYear = week.find((day) => day.inYear) ?? week[0];
      return firstDayInYear.date.getMonth();
    };

    let currentMonth = getColumnMonth(weeks[0]);
    let currentSpan = 0;

    weeks.forEach((week, index) => {
      const colMonth = getColumnMonth(week);

      if (colMonth !== currentMonth) {
        labels.push({ name: monthNames[currentMonth], colSpan: currentSpan });
        currentMonth = colMonth;
        currentSpan = 1;
      } else {
        currentSpan++;
      }

      if (index === weeks.length - 1) {
        labels.push({ name: monthNames[currentMonth], colSpan: currentSpan });
      }
    });

    return labels;
  }, [weeks]);

  const getColorClass = (completedCount: number, dueCount: number, isPerfect: boolean) => {
    if (isPerfect) return "bg-blue-500 text-white shadow-xs shadow-blue-500/30";
    if (completedCount === 0 || dueCount <= 0) return "bg-slate-100 dark:bg-slate-800/60";

    const step = (dueCount - 1) / 4;

    if (completedCount <= step) return "bg-[#0e4429] text-white";
    if (completedCount <= step * 2) return "bg-[#196c2e] text-white";
    if (completedCount <= step * 3) return "bg-[#2ea043] text-white";
    return "bg-[#56d364] text-black";
  };


  return (
    <div className="flex w-full flex-col rounded-2xl border border-slate-100 bg-white p-4 shadow-sm dark:border-slate-800/60 dark:bg-slate-900/40">
      {/* Year Selector */}
      <div className="mb-2 flex w-full items-center justify-start px-2">
        <select
          aria-label="Select year"
          value={activeYear}
          onChange={(e) => setSelectedYear(Number(e.target.value))}
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-blue-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          {availableYears.map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </select>
      </div>

      <div className="flex w-full items-start px-2 py-2 font-mono text-[10px] text-slate-400 select-none dark:text-slate-500">
        {/* Left Column: Mon / Wed / Fri */}
        <div className="flex w-8 shrink-0 flex-col gap-[24px] pt-[39px] pr-2 text-right font-sans leading-none font-medium text-slate-400">
          <span>Mon</span>
          <span>Wed</span>
          <span>Fri</span>
        </div>

        {/* Scrollable Right Container: Month Headers + Heatmap Squares */}
        <div className="scrollbar-thin scrollbar-thumb-slate-200 min-w-0 flex-1 overflow-x-auto pb-2 dark:scrollbar-thumb-slate-800">
          <div className="inline-flex flex-col">
            {/* Month Labels */}
            <div className="mb-1.5 flex h-4 font-sans font-medium text-slate-400 dark:text-slate-500">
              {monthLabels.map((month, idx) => (
                <div
                  key={idx}
                  style={{ width: `${month.colSpan * 17}px` }}
                  className="shrink-0 truncate pr-1 text-left"
                >
                  {month.colSpan >= 2 && month.name}
                </div>
              ))}
            </div>

            {/* Heatmap Grid */}
            <div className="flex h-[116px] flex-row gap-[3px]">
              {weeks.map((week, weekIdx) => (
                <div key={weekIdx} className="flex flex-col gap-[3px]">
                  {week.map((day) =>
                    day.inYear ? (
                      <div
                        key={day.dateStr}
                        title={
                          day.isFuture
                            ? `${day.dateStr}: Upcoming`
                            : `${day.dateStr}: ${day.completedCount}/${day.dueCount} habits complete${day.isPerfect ? " (Perfect Day!)" : ""}`
                        }
                        className={`h-[14px] w-[14px] cursor-crosshair rounded-[2px] transition-all duration-200 hover:scale-125 hover:ring-2 hover:ring-blue-500/40 ${getColorClass(day.completedCount, day.dueCount, day.isPerfect)}`}
                      />
                    ) : (
                      <div
                        key={day.dateStr}
                        aria-hidden="true"
                        className="pointer-events-none h-[14px] w-[14px] opacity-0"
                      />
                    )
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Fixed Bottom Legend */}
      <div className="mt-2 flex w-full flex-wrap items-center justify-end gap-3 px-2 text-[10px] font-medium text-slate-400">
        <div className="flex items-center gap-1.5">
          <span>Less</span>
          <div className="h-2.5 w-2.5 rounded-[1px] bg-slate-100 dark:bg-slate-800/60" />
          <div className="h-2.5 w-2.5 rounded-[1px] bg-[#196c2e]" />
          <div className="h-2.5 w-2.5 rounded-[1px] bg-[#2ea043]" />
          <div className="h-2.5 w-2.5 rounded-[1px] bg-[#56d364]" />
          <span>More</span>
        </div>

        <div className="flex items-center gap-1.5 border-l border-slate-200 pl-3 dark:border-slate-700">
          <div className="h-2.5 w-2.5 rounded-[1px] bg-blue-500" />
          <span className="text-blue-500 dark:text-blue-400">Perfect Day</span>
        </div>
      </div>
    </div>
  );
}
