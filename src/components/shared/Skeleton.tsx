type SkeletonProps = {
  className?: string;
  count?: number;
};

export default function Skeleton({
  className = "h-4 w-full",
  count = 1,
}: SkeletonProps) {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          aria-hidden="true"
          className={`animate-pulse rounded-md bg-surface-muted ${className}`}
        />
      ))}
    </>
  );
}

export function CardGridSkeleton({
  cards = 6,
  cols = "grid-cols-1 md:grid-cols-2 lg:grid-cols-3",
}: {
  cards?: number;
  cols?: string;
}) {
  return (
    <div className={`grid gap-6 ${cols}`} aria-busy="true" aria-label="Loading items">
      {Array.from({ length: cards }).map((_, i) => (
        <div
          key={i}
          className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/40 space-y-3"
        >
          <div className="flex items-center gap-3">
            <Skeleton className="h-12 w-12 rounded-full shrink-0" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          </div>
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-5/6" />
        </div>
      ))}
    </div>
  );
}
