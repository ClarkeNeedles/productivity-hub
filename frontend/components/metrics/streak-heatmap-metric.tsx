"use client";

import { useMemo, useState } from "react";
import { useStreakCounterStore } from "@/providers/modules-store-provider";

function formatDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export function StreakHeatmapMetric() {
  const resetHistory = useStreakCounterStore((state) => state.resetHistory);
  const currentYear = new Date().getFullYear();

  // Find the earliest year in resetHistory and build a descending year list up to currentYear
  const availableYears = useMemo(() => {
    let earliestYear = currentYear;

    resetHistory.forEach((timestamp) => {
      if (!timestamp) return;
      const parsed = new Date(timestamp);
      if (!Number.isNaN(parsed.getTime()) && parsed.getFullYear() < earliestYear) {
        earliestYear = parsed.getFullYear();
      }
    });

    const years: number[] = [];
    for (let year = currentYear; year >= earliestYear; year--) {
      years.push(year);
    }
    return years;
  }, [resetHistory, currentYear]);

  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const activeYear = availableYears.includes(selectedYear) ? selectedYear : currentYear;

  // Group timestamps by clean calendar date string safely via memoization
  const activityMap = useMemo(() => {
    const counts: Record<string, number> = {};

    resetHistory.forEach((timestamp) => {
      if (!timestamp) return;

      const parsed = new Date(timestamp);
      if (Number.isNaN(parsed.getTime())) return;

      const dateKey = formatDateKey(parsed);
      counts[dateKey] = (counts[dateKey] || 0) + 1;
    });

    return counts;
  }, [resetHistory]);

  // Build Sunday-to-Saturday columns restricted strictly to activeYear (Jan 1 – Dec 31)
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
      count: number;
      inYear: boolean;
    }[][] = [];

    const cursor = new Date(firstWeekStart);

    while (cursor <= lastWeekEnd) {
      const week = Array.from({ length: 7 }, () => {
        const date = new Date(cursor);
        const dateStr = formatDateKey(date);
        const inYear = date.getFullYear() === activeYear;

        cursor.setDate(cursor.getDate() + 1);

        return {
          date,
          dateStr,
          count: inYear ? activityMap[dateStr] || 0 : 0,
          inYear,
        };
      });

      generatedWeeks.push(week);
    }

    return generatedWeeks;
  }, [activityMap, activeYear]);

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

  const getColorClass = (count: number) => {
    if (count === 0) return "bg-slate-100 dark:bg-slate-800/60";
    if (count === 1) return "bg-[#196c2e] text-white";
    if (count === 2) return "bg-[#2ea043] text-white";
    return "bg-[#56d364] text-black";
  };

  return (
    <div className="flex w-full flex-col p-2">
      {/* Fixed Top Bar: Year Selector */}
      <div className="mb-2 flex w-full items-center justify-start px-2">
        <select
          aria-label="Select year"
          value={activeYear}
          onChange={(e) => setSelectedYear(Number(e.target.value))}
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-indigo-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          {availableYears.map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </select>
      </div>

      {/* Main Split Row: Fixed Day Labels (Left) + Scrollable Months & Grid (Right) */}
      <div className="flex w-full items-start px-2 py-2 font-mono text-[10px] text-slate-400 select-none dark:text-slate-500">
        {/* Fixed Left Column: Mon / Wed / Fri */}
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
                        title={`${day.dateStr}: ${day.count} reset event${day.count !== 1 ? "s" : ""}`}
                        className={`h-[14px] w-[14px] cursor-crosshair rounded-[2px] transition-all duration-200 hover:scale-125 hover:ring-2 hover:ring-indigo-500/40 ${getColorClass(day.count)}`}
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
      <div className="mt-2 flex w-full items-center justify-end gap-1.5 px-2 text-[10px] font-medium text-slate-400">
        <span>Less Resets</span>
        <div className="h-2.5 w-2.5 rounded-[1px] bg-slate-100 dark:bg-slate-800/60" />
        <div className="h-2.5 w-2.5 rounded-[1px] bg-[#196c2e]" />
        <div className="h-2.5 w-2.5 rounded-[1px] bg-[#2ea043]" />
        <div className="h-2.5 w-2.5 rounded-[1px] bg-[#56d364]" />
        <span>More Resets</span>
      </div>
    </div>
  );
}
