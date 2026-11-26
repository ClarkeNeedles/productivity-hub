"use client";

import type { ModuleDefinition } from "@/types/module-definition";
import { FINANCIAL_TRACKER_MODULE_ID } from "@/configs/modules-config";

function FinancialTrackerPage() {
  return(
    <div>
    </div>
  )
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
