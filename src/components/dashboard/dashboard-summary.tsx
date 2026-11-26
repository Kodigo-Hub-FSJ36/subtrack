import { connection } from "next/server";

import { getDashboardData, selectUpcomingCharges } from "@/services/subscription-service";

import { BudgetForm } from "./budget-form";
import { MetricCards } from "./metric-cards";
import { UpcomingCharges } from "./upcoming-charges";

const UPCOMING_CHARGES_COUNT = 3;

/**
 * Parte dinámica del dashboard (va dentro de `<Suspense>`).
 *
 * `connection()` marca explícitamente la lectura como de tiempo de petición: los
 * datos de la base de datos no se cachean, así que no deben resolverse en el
 * prerender del build.
 */
export async function DashboardSummary() {
  await connection();
  const { subscriptions, budget, metrics } = await getDashboardData();
  const today = new Date();
  const upcoming = selectUpcomingCharges(subscriptions, today, UPCOMING_CHARGES_COUNT);
  const activeCount = subscriptions.filter((subscription) => subscription.isActive).length;

  return (
    <div className="space-y-6">
      <MetricCards
        metrics={metrics}
        monthlyLimit={budget.monthlyLimit}
        activeCount={activeCount}
        totalCount={subscriptions.length}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <BudgetForm monthlyLimit={budget.monthlyLimit} />
        </div>
        <div className="lg:col-span-2">
          <UpcomingCharges charges={upcoming} today={today} />
        </div>
      </div>
    </div>
  );
}
