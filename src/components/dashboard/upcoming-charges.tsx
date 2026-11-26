import Link from "next/link";

import { Card } from "@/components/ui/card";
import {
  BILLING_CYCLE_LABELS,
  CATEGORY_COLORS,
  CATEGORY_LABELS,
  formatCurrency,
  formatDate,
} from "@/lib/format";
import type { Subscription } from "@/services/subscription-service";

const DAY_MS = 24 * 60 * 60 * 1000;

type UpcomingChargesProps = {
  charges: Subscription[];
  /** Fecha de referencia ("hoy") calculada en la petición. */
  today: Date;
};

function describeDaysUntil(date: Date, today: Date): string {
  const startOfToday = new Date(today);
  startOfToday.setHours(0, 0, 0, 0);
  const days = Math.floor((date.getTime() - startOfToday.getTime()) / DAY_MS);

  if (days <= 0) return "Hoy";
  if (days === 1) return "Mañana";
  return `En ${days} días`;
}

export function UpcomingCharges({ charges, today }: UpcomingChargesProps) {
  return (
    <Card
      title="Próximos cobros"
      description="Las 3 suscripciones activas que se cobran antes."
      action={
        <Link
          href="/subscriptions"
          className="shrink-0 text-sm font-semibold text-indigo-600 hover:text-indigo-500"
        >
          Ver todas →
        </Link>
      }
    >
      {charges.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">
          No hay cobros próximos de suscripciones activas.
        </p>
      ) : (
        <ol className="divide-y divide-slate-100">
          {charges.map((charge) => (
            <li key={charge.id} className="flex items-center gap-4 py-3">
              <div className="w-20 shrink-0 rounded-lg bg-slate-50 px-2 py-1.5 text-center">
                <p className="text-xs font-semibold text-indigo-600">
                  {describeDaysUntil(charge.nextBillingDate, today)}
                </p>
                <p className="text-xs text-slate-500">{formatDate(charge.nextBillingDate)}</p>
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-slate-900">{charge.name}</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                  <span className={`size-2 rounded-full ${CATEGORY_COLORS[charge.category]}`} aria-hidden />
                  {CATEGORY_LABELS[charge.category]} · {BILLING_CYCLE_LABELS[charge.billingCycle]}
                </p>
              </div>
              <p className="shrink-0 font-semibold text-slate-900 tabular-nums">
                {formatCurrency(charge.amount)}
              </p>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
