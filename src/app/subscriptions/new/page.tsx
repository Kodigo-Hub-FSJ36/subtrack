import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { SubscriptionForm } from "@/components/subscriptions/subscription-form";
import { SkeletonBlock, SkeletonCard, SkeletonRegion } from "@/components/ui/skeleton";
import { getDashboardData } from "@/services/subscription-service";

export const metadata: Metadata = {
  title: "Nueva suscripción",
};

/** Fecha local en formato `YYYY-MM-DD` para `<input type="date">`. */
function toDateInputValue(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Lee el gasto actual (para estimar el impacto) y la fecha de hoy en la petición. */
async function NewSubscriptionSection() {
  await connection();
  const { metrics, budget } = await getDashboardData();

  return (
    <SubscriptionForm
      defaultDate={toDateInputValue(new Date())}
      currentMonthlyTotal={metrics.monthlyTotal}
      monthlyLimit={budget.monthlyLimit}
    />
  );
}

function FormSkeleton() {
  return (
    <SkeletonRegion label="Cargando formulario">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SkeletonCard>
            <SkeletonBlock className="h-5 w-48" />
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {Array.from({ length: 6 }, (_, i) => (
                <SkeletonBlock key={i} className="h-10 w-full" />
              ))}
            </div>
          </SkeletonCard>
        </div>
        <SkeletonCard>
          <SkeletonBlock className="h-5 w-36" />
          <SkeletonBlock className="mt-4 h-8 w-28" />
          <SkeletonBlock className="mt-4 h-8 w-28" />
        </SkeletonCard>
      </div>
    </SkeletonRegion>
  );
}

export default function NewSubscriptionPage() {
  return (
    <>
      <Link
        href="/subscriptions"
        className="mb-4 inline-flex text-sm font-medium text-indigo-600 hover:text-indigo-500"
      >
        ← Volver al listado
      </Link>
      <PageHeader
        title="Nueva suscripción"
        description="Registra un servicio o gasto recurrente. Verás su costo mensual y anual antes de guardarlo."
      />
      <Suspense fallback={<FormSkeleton />}>
        <NewSubscriptionSection />
      </Suspense>
    </>
  );
}
