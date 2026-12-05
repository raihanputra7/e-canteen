export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-xl bg-slate-200/80 motion-reduce:animate-none ${className}`}
    />
  );
}

export function StanListSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      {[1, 2, 3, 4].map((idx) => (
        <div
          key={idx}
          className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-white p-3.5"
        >
          <Skeleton className="h-14 w-14 shrink-0 rounded-2xl" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-3/5" />
            <Skeleton className="h-3 w-2/5" />
          </div>
          <Skeleton className="h-6 w-14 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function MenuListSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      {[1, 2, 3, 4, 5].map((idx) => (
        <div
          key={idx}
          className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5"
        >
          <Skeleton className="h-14 w-14 shrink-0 rounded-xl" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-3 w-1/4" />
          </div>
          <Skeleton className="h-9 w-9 rounded-xl" />
        </div>
      ))}
    </div>
  );
}

export function OrderListSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      {[1, 2, 3].map((idx) => (
        <div
          key={idx}
          className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4"
        >
          <div className="space-y-2">
            <Skeleton className="h-5 w-20" />
            <Skeleton className="h-3 w-32" />
            <Skeleton className="h-3 w-24" />
          </div>
          <div className="flex flex-col items-end gap-2">
            <Skeleton className="h-5 w-20 rounded-full" />
            <Skeleton className="h-4 w-24" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function KanbanBoardSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      {[1, 2, 3].map((col) => (
        <div
          key={col}
          className="flex flex-col gap-3 rounded-2xl bg-slate-200/70 p-3.5"
        >
          <div className="flex items-center justify-between">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-5 w-8 rounded-full" />
          </div>
          {[1, 2].map((card) => (
            <div
              key={card}
              className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-3.5"
            >
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-2/3" />
              <Skeleton className="h-10 w-full rounded-xl" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
