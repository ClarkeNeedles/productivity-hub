/*
"use client";

import { useState } from "react";
import { createClient } from "@/utils/supabase/client";
import {
  LIFE_SCORE_MODULE_ID,
  STREAK_COUNTER_MODULE_ID,
} from "@/configs/modules-config";
import {
  useLifeScoreStore,
  useStreakCounterStore,
} from "@/providers/module-stores-provider";
import type {
  LifeScoreModulesMap,
  ModuleLifeScoreData,
} from "@/stores/life-score-store";

const supabase = createClient();

function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDateKey(dateKey: string): Date {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function enumerateDateKeys(startKey: string, endKey: string): string[] {
  if (endKey < startKey) return [];
  const keys: string[] = [];
  const cursor = parseDateKey(startKey);
  const end = parseDateKey(endKey);

  while (cursor <= end) {
    keys.push(toLocalDateKey(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }

  return keys;
}

export function LifeScoreBackfillButton() {
  const userId = useLifeScoreStore((state) => state.userId);
  const modules = useLifeScoreStore((state) => state.modules);
  const resetHistory = useStreakCounterStore((state) => state.resetHistory);
  const streakStartedAt = useStreakCounterStore((state) => state.streakStartedAt);

  const [status, setStatus] = useState<"idle" | "running" | "done" | "error">("idle");
  const [message, setMessage] = useState<string>("");

  const handlePortStreakData = async () => {
    if (!userId) {
      setStatus("error");
      setMessage("No signed-in userId found.");
      return;
    }

    const oldestResetIso = resetHistory[resetHistory.length - 1];
    const earliestIso = oldestResetIso ?? streakStartedAt;

    if (!earliestIso) {
      setStatus("error");
      setMessage("No streak history or start date available to port.");
      return;
    }

    setStatus("running");
    setMessage("");

    try {
      const startDateKey = toLocalDateKey(new Date(earliestIso));
      const todayDateKey = toLocalDateKey(new Date());

      const resetDateSet = new Set(
        resetHistory.map((iso) => toLocalDateKey(new Date(iso)))
      );

      const existingModule: ModuleLifeScoreData = modules[STREAK_COUNTER_MODULE_ID] ?? {
        weight: 100,
        isActive: true,
        scores: {},
      };

      const portedScores: Record<string, number> = { ...existingModule.scores };
      const allDates = enumerateDateKeys(startDateKey, todayDateKey);

      for (const dateKey of allDates) {
        portedScores[dateKey] = resetDateSet.has(dateKey) ? 0 : 100;
      }

      const nextModules: LifeScoreModulesMap = {
        ...modules,
        [STREAK_COUNTER_MODULE_ID]: {
          ...existingModule,
          scores: portedScores,
        },
      };

      const { error } = await supabase.from("user_module_data").upsert(
        {
          user_id: userId,
          module_id: LIFE_SCORE_MODULE_ID,
          state: { modules: nextModules },
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id,module_id" }
      );

      if (error) {
        throw new Error(error.message);
      }

      useLifeScoreStore.setState({ modules: nextModules });

      setStatus("done");
      setMessage(`Ported ${allDates.length} days (${startDateKey} → ${todayDateKey}).`);
    } catch (err) {
      setStatus("error");
      setMessage(err instanceof Error ? err.message : "Failed to port streak scores.");
    }
  };

  return (
    <div className="inline-flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <button
        type="button"
        onClick={handlePortStreakData}
        disabled={status === "running"}
        className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100"
      >
        {status === "running" ? "Porting..." : "Port Streak History to Life Score"}
      </button>

      {message && (
        <span
          className={`text-xs font-medium ${
            status === "error"
              ? "text-red-600 dark:text-red-400"
              : "text-emerald-600 dark:text-emerald-400"
          }`}
        >
          {message}
        </span>
      )}
    </div>
  );
}
*/