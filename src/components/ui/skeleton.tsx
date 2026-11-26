import { type ReactNode } from "react";

/** Bloque gris animado para fallbacks de carga. */
export function SkeletonBlock({ className }: { className: string }) {
  return <div aria-hidden className={`animate-pulse rounded-lg bg-slate-200 ${className}`} />;
}

export function SkeletonCard({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">{children}</div>
  );
}

/** Región de carga accesible: los lectores de pantalla anuncian `label`. */
export function SkeletonRegion({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className="space-y-6">
      <span className="sr-only">{label}…</span>
      {children}
    </div>
  );
}

/** Rejilla de tarjetas KPI en carga. */
export function MetricCardsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: count }, (_, i) => (
        <SkeletonCard key={i}>
          <SkeletonBlock className="h-4 w-32" />
          <SkeletonBlock className="mt-3 h-7 w-24" />
          <SkeletonBlock className="mt-3 h-3 w-40" />
        </SkeletonCard>
      ))}
    </div>
  );
}

/** Lista de filas en carga. */
export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <SkeletonCard>
      <SkeletonBlock className="h-5 w-40" />
      {Array.from({ length: rows }, (_, i) => (
        <SkeletonBlock key={i} className="mt-4 h-14 w-full" />
      ))}
    </SkeletonCard>
  );
}
