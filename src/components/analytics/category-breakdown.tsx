import { Card } from "@/components/ui/card";
import { CATEGORY_COLORS, CATEGORY_LABELS, formatCurrency, formatPercent } from "@/lib/format";
import { CATEGORIES } from "@/lib/validations/subscription";
import type { CategoryBreakdown as CategoryBreakdownData } from "@/services/subscription-service";

type CategoryBreakdownProps = {
  breakdown: CategoryBreakdownData;
  monthlyTotal: number;
};

export function CategoryBreakdown({ breakdown, monthlyTotal }: CategoryBreakdownProps) {
  const rows = CATEGORIES.map((category) => ({
    category,
    total: breakdown[category],
    share: monthlyTotal > 0 ? (breakdown[category] / monthlyTotal) * 100 : 0,
  })).sort((a, b) => b.total - a.total);

  return (
    <Card title="Desglose por categoría" description="Gasto mensual prorrateado de las suscripciones activas.">
      <ul className="space-y-4">
        {rows.map(({ category, total, share }) => (
          <li key={category}>
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span className="flex items-center gap-2 font-medium text-slate-700">
                <span className={`size-2.5 rounded-full ${CATEGORY_COLORS[category]}`} aria-hidden />
                {CATEGORY_LABELS[category]}
              </span>
              <span className="tabular-nums text-slate-900">
                {formatCurrency(total)}
                <span className="ml-2 text-xs text-slate-500">{formatPercent(share)}</span>
              </span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100" aria-hidden>
              <div
                className={`h-full rounded-full ${CATEGORY_COLORS[category]}`}
                style={{ width: `${share}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
