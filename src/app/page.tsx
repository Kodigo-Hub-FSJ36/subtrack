import Link from "next/link";
import { Suspense } from "react";

import { DashboardSummary } from "@/components/dashboard/dashboard-summary";
import { PageHeader } from "@/components/layout/page-header";
import {
  ListSkeleton,
  MetricCardsSkeleton,
  SkeletonBlock,
  SkeletonCard,
  SkeletonRegion,
} from "@/components/ui/skeleton";
import { primaryButtonClass } from "@/components/ui/styles";

function DashboardSkeleton() {
  return (
    <SkeletonRegion label="Cargando resumen">
      <MetricCardsSkeleton />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <SkeletonCard>
          <SkeletonBlock className="h-5 w-36" />
          <SkeletonBlock className="mt-4 h-10 w-full" />
        </SkeletonCard>
        <div className="lg:col-span-2">
          <ListSkeleton rows={3} />
        </div>
      </div>
    </SkeletonRegion>
  );
}

export default function DashboardPage() {
  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Controla tus suscripciones y gastos recurrentes, conoce cuánto pagas al mes y al año, y mantente dentro de tu presupuesto mensual."
        actions={
          <Link href="/subscriptions/new" className={primaryButtonClass}>
            + Nueva suscripción
          </Link>
        }
      />
      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardSummary />
      </Suspense>
    </>
  );
}
