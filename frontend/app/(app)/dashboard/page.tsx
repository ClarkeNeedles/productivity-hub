import { LifeScoreMainMetric } from "@/components/metrics/life-score-main-metric";

export default function DashboardPage() {
  return (
    <section className="@container space-y-6">
      <div>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
          Dashboard
        </h1>
        <p className="mt-1 text-base text-slate-500 dark:text-slate-400">
          Your overall Life Score and daily module breakdown.
        </p>
      </div>

      <div className="space-y-6">
        <LifeScoreMainMetric />
      </div>
    </section>
  );
}
