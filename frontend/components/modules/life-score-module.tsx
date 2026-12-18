import Link from "next/link";
import { LifeScoreMainMetric } from "@/components/metrics/life-score-main-metric";
import { ModulePageFrame } from "@/components/module-shell/module-page-frame";

type LifeScorePageProps = {
  showBackButton?: boolean;
};

export function LifeScorePage({ showBackButton }: LifeScorePageProps) {
  return (
    <ModulePageFrame
      title="Dashboard"
      backHref="/modules"
      backLabel="Back to modules"
      showBackButton={showBackButton}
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
      </section>
    </ModulePageFrame>
  );
}

export function LifeScoreSettingsPage() {
  return (
    <ModulePageFrame
      title="Life Score Settings"
      backHref="/dashboard"
      backLabel="Back to dashboard"
    />
  );
}
