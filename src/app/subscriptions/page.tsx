import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { SubscriptionList } from "@/components/subscriptions/subscription-list";
import { ListSkeleton, SkeletonRegion } from "@/components/ui/skeleton";
import { primaryButtonClass } from "@/components/ui/styles";
import { getSubscriptions } from "@/services/subscription-service";

export const metadata: Metadata = {
  title: "Suscripciones",
};

type SearchParams = PageProps<"/subscriptions">["searchParams"];

async function SubscriptionsSection({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const [subscriptions, params] = await Promise.all([getSubscriptions(), searchParams]);

  return <SubscriptionList subscriptions={subscriptions} justCreated={params["created"] === "1"} />;
}

export default function SubscriptionsPage({ searchParams }: PageProps<"/subscriptions">) {
  return (
    <>
      <PageHeader
        title="Suscripciones"
        description="Filtra por estado, categoría o nombre; activa, pausa o elimina tus suscripciones."
        actions={
          <Link href="/subscriptions/new" className={primaryButtonClass}>
            + Nueva suscripción
          </Link>
        }
      />
      <Suspense
        fallback={
          <SkeletonRegion label="Cargando suscripciones">
            <ListSkeleton rows={6} />
          </SkeletonRegion>
        }
      >
        <SubscriptionsSection searchParams={searchParams} />
      </Suspense>
    </>
  );
}
