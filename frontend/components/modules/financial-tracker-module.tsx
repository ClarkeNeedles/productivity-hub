"use client";

import type { ModuleDefinition } from "@/types/module-definition";
import { FINANCIAL_TRACKER_MODULE_ID } from "@/configs/modules-config";
import { FinancialTrackerMetric } from "@/components/metrics/financial-tracker-metric";

function FinancialTrackerPage() {
  return (
    <div className="space-y-6 p-1">
      <div>
        <h2 className="text-xl text-slate-500 dark:text-slate-400">
          Get a better idea of where your money goes.
        </h2>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <FinancialTrackerMetric />
        </div>
      </div>
    </div>
  );
}

export function FinancialTrackerSettingsPage() {
  return(
    <div>
    </div>
  )
}

export const financialTrackerModule = {
  id: FINANCIAL_TRACKER_MODULE_ID,
  title: "Financial Tracker",
  card: {
    showOptions: true,
    showTitle: true,
    maxMetrics: 2,
  },
  page: FinancialTrackerPage,
  settingsPage: FinancialTrackerSettingsPage,
} satisfies ModuleDefinition<typeof FINANCIAL_TRACKER_MODULE_ID>;
