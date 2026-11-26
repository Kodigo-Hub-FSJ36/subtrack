import { formatCurrency, formatPercent } from "@/lib/format";
import type { DashboardMetrics } from "@/services/subscription-service";

type MetricCardsProps = {
  metrics: DashboardMetrics;
  monthlyLimit: number;
  activeCount: number;
  totalCount: number;
};

type UsageTone = "ok" | "warning" | "over";

function getUsageTone(percentage: number, isOverBudget: boolean): UsageTone {
  if (isOverBudget) return "over";
  if (percentage >= 80) return "warning";
  return "ok";
}

const USAGE_STYLES: Record<UsageTone, { bar: string; text: string; card: string }> = {
  ok: { bar: "bg-emerald-500", text: "text-emerald-700", card: "border-slate-200 bg-white" },
  warning: { bar: "bg-amber-500", text: "text-amber-700", card: "border-amber-200 bg-amber-50" },
  over: { bar: "bg-red-500", text: "text-red-700", card: "border-red-300 bg-red-50" },
};

function MetricCard({
  label,
  value,
  hint,
  className = "border-slate-200 bg-white",
  children,
}: {
  label: string;
  value: string;
  hint: string;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <article className={`rounded-2xl border p-4 shadow-sm sm:p-5 ${className}`}>
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
        {value}
      </p>
      {children}
      <p className="mt-2 text-xs text-slate-500">{hint}</p>
    </article>
  );
}

export function MetricCards({ metrics, monthlyLimit, activeCount, totalCount }: MetricCardsProps) {
  const tone = getUsageTone(metrics.budgetUsagePercentage, metrics.isOverBudget);
  const styles = USAGE_STYLES[tone];
  const barWidth = Math.min(metrics.budgetUsagePercentage, 100);
  const difference = Math.abs(monthlyLimit - metrics.monthlyTotal);

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <MetricCard
        label="Gasto mensual prorrateado"
        value={formatCurrency(metrics.monthlyTotal)}
        hint="Mensuales + anuales ÷ 12, solo activas."
      />
      <MetricCard
        label="Proyección anual"
        value={formatCurrency(metrics.yearlyProjected)}
        hint="Gasto mensual prorrateado × 12."
      />
      <MetricCard
        label="Presupuesto usado"
        value={formatPercent(metrics.budgetUsagePercentage)}
        hint={
          metrics.isOverBudget
            ? `Excedes el límite de ${formatCurrency(monthlyLimit)} por ${formatCurrency(difference)}.`
            : `Quedan ${formatCurrency(difference)} de ${formatCurrency(monthlyLimit)}.`
        }
        className={styles.card}
      >
        <div
          className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200"
          role="progressbar"
          aria-label="Porcentaje del presupuesto mensual usado"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(barWidth)}
          aria-valuetext={formatPercent(metrics.budgetUsagePercentage)}
        >
          <div className={`h-full rounded-full ${styles.bar}`} style={{ width: `${barWidth}%` }} />
        </div>
        {metrics.isOverBudget ? (
          <p className={`mt-2 text-sm font-semibold ${styles.text}`}>⚠ Presupuesto excedido</p>
        ) : null}
      </MetricCard>
      <MetricCard
        label="Suscripciones activas"
        value={`${activeCount} / ${totalCount}`}
        hint={`${totalCount - activeCount} inactiva${totalCount - activeCount === 1 ? "" : "s"}.`}
      />
    </div>
  );
}
