"use client";

import Link from "next/link";
import { useState } from "react";
import { MODULE_LIST } from "@/configs/add-module-config";
import type { UserModuleId } from "@/configs/modules-config";
import { useLifeScoreStore } from "@/providers/module-stores-provider";
import { LifeScoreMainMetric } from "@/components/metrics/life-score-main-metric";
import { LifeScoreGraphMetric } from "@/components/metrics/life-score-graph-metric";
import { ModulePageFrame } from "@/components/module-shell/module-page-frame";

export function LifeScorePage() {
  return (
    <ModulePageFrame
      title="Dashboard"
      backHref="/modules"
      backLabel="Back to modules"
      showBackButton={false}
    >
      <section className="@container space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-base text-slate-500 dark:text-slate-400">
            Your overall Life Score and daily module breakdown.
          </p>
          <Link
            href="/dashboard/settings"
            className="text-sm font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
          >
            Life Score settings
          </Link>
        </div>

        <LifeScoreMainMetric />
        <LifeScoreGraphMetric />
      </section>
    </ModulePageFrame>
  );
}

export function LifeScoreSettingsPage() {
  const modules = useLifeScoreStore((state) => state.modules);
  const updateModuleWeight = useLifeScoreStore((state) => state.updateModuleWeight);
  const error = useLifeScoreStore((state) => state.error);
  const [draft, setDraft] = useState<{ id: UserModuleId; weight: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const moduleIds = Object.keys(modules) as UserModuleId[];

  return (
    <ModulePageFrame
      title="Life Score Settings"
      backHref="/dashboard"
      backLabel="Back to dashboard"
    >
      <section className="space-y-4" aria-labelledby="life-score-weights">
        <div>
          <h2
            id="life-score-weights"
            className="text-lg font-semibold text-slate-900 dark:text-slate-100"
          >
            Module weights
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Saving a weight redistributes the remaining percentage across the other active modules.
          </p>
        </div>

        <form
          className="max-w-xl space-y-4"
          onSubmit={async (event) => {
            event.preventDefault();
            if (!draft || saving) return;

            setSaving(true);
            try {
              if (await updateModuleWeight(draft.id, draft.weight)) setDraft(null);
            } finally {
              setSaving(false);
            }
          }}
        >
          {moduleIds.length === 0 && (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              No saved Life Score modules.
            </p>
          )}
          {moduleIds.map((id) => {
            const moduleData = modules[id];
            if (!moduleData) return null;

            const weight = draft?.id === id ? draft.weight : moduleData.weight;
            return (
              <div
                key={id}
                className="rounded-lg border border-slate-200 p-4 dark:border-slate-800"
              >
                <div className="flex justify-between gap-3 text-sm text-slate-900 dark:text-slate-100">
                  <label htmlFor={`life-score-weight-${id}`} className="font-medium">
                    {MODULE_LIST[id]?.title ?? id}
                    {!moduleData.isActive && " (inactive)"}
                  </label>
                  <span className="tabular-nums">{weight}%</span>
                </div>
                <input
                  id={`life-score-weight-${id}`}
                  type="range"
                  min={0}
                  max={100}
                  value={weight}
                  disabled={!moduleData.isActive || saving}
                  onChange={(event) => setDraft({ id, weight: event.currentTarget.valueAsNumber })}
                  className="mt-2 w-full accent-slate-800 disabled:opacity-50 dark:accent-slate-200"
                />
              </div>
            );
          })}
          {error && (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {error}
            </p>
          )}
          {moduleIds.some((id) => modules[id]?.isActive) && (
            <button
              type="submit"
              disabled={!draft || saving}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 dark:bg-white dark:text-slate-900"
            >
              {saving ? "Saving…" : "Save weight"}
            </button>
          )}
        </form>
      </section>
    </ModulePageFrame>
  );
}
