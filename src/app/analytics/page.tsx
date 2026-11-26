import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import { CategoryBreakdown } from "@/components/analytics/category-breakdown";
import { SavingsSimulator } from "@/components/analytics/savings-simulator";
import { PageHeader } from "@/components/layout/page-header";
import { SkeletonBlock, SkeletonCard, SkeletonRegion } from "@/components/ui/skeleton";
import { getDashboardData } from "@/services/subscription-service";

export const metadata: Metadata = {
  title: "Análisis",
};

/**
 * El desglose se lee en el servidor; el simulador recibe el total actual y el
 * límite como referencia y obtiene la lista desde `/api/subscriptions`.
 */
async function AnalyticsContent() {
  await connection();
  const { metrics, budget } = await getDashboardData();

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
      <div className="xl:col-span-1">
        <CategoryBreakdown breakdown={metrics.categoryBreakdown} monthlyTotal={metrics.monthlyTotal} />
      </div>
      <div className="xl:col-span-2">
        <SavingsSimulator
          currentMonthlyTotal={metrics.monthlyTotal}
          monthlyLimit={budget.monthlyLimit}
        />
      </div>
    </div>
  );
}

function AnalyticsSkeleton() {
  return (
    <SkeletonRegion label="Cargando análisis">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <SkeletonCard>
          <SkeletonBlock className="h-5 w-44" />
          {Array.from({ length: 5 }, (_, i) => (
            <SkeletonBlock key={i} className="mt-5 h-3 w-full" />
          ))}
        </SkeletonCard>
        <div className="xl:col-span-2">
          <SkeletonCard>
            <SkeletonBlock className="h-5 w-40" />
            <SkeletonBlock className="mt-4 h-10 w-full" />
            {Array.from({ length: 4 }, (_, i) => (
              <SkeletonBlock key={i} className="mt-3 h-12 w-full" />
            ))}
          </SkeletonCard>
        </div>
      </div>
    </SkeletonRegion>
  );
}

export default function AnalyticsPage() {
  return (
    <>
      <PageHeader
        title="Análisis"
        description="Descubre en qué categorías se va tu dinero y simula cuánto ahorrarías desactivando suscripciones."
      />
      <Suspense fallback={<AnalyticsSkeleton />}>
        <AnalyticsContent />
      </Suspense>
    </>
  );
}
