import {
  ListSkeleton,
  MetricCardsSkeleton,
  SkeletonBlock,
  SkeletonRegion,
} from "@/components/ui/skeleton";

/** Fallback de carga de cualquier ruta mientras llega su contenido. */
export default function Loading() {
  return (
    <SkeletonRegion label="Cargando página">
      <div>
        <SkeletonBlock className="h-8 w-56" />
        <SkeletonBlock className="mt-3 h-4 w-full max-w-md" />
      </div>
      <MetricCardsSkeleton />
      <ListSkeleton rows={3} />
    </SkeletonRegion>
  );
}
