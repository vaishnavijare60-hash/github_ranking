export function DashboardSkeleton() {
  return (
    <div className="animate-pulse space-y-6" aria-busy="true" aria-label="Loading dashboard">
      <div className="space-y-2">
        <div className="h-6 w-48 rounded bg-merit-elevated" />
        <div className="h-4 w-96 max-w-full rounded bg-merit-elevated" />
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className="h-[100px] rounded-lg border border-merit-border bg-merit-surface p-4"
          >
            <div className="h-3.5 w-28 rounded bg-merit-elevated" />
            <div className="mt-4 h-6 w-24 rounded bg-merit-elevated" />
            <div className="mt-2 h-3 w-36 rounded bg-merit-elevated" />
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-merit-border bg-merit-surface p-5">
        <div className="mb-4 flex items-center justify-between">
          <div className="h-5 w-40 rounded bg-merit-elevated" />
          <div className="h-7 w-28 rounded bg-merit-elevated" />
        </div>
        <div className="space-y-3">
          {[0, 1, 2, 3, 4, 5].map((row) => (
            <div key={row} className="flex items-center gap-4 border-t border-merit-border pt-3">
              <div className="h-6 w-6 rounded bg-merit-elevated" />
              <div className="h-8 w-8 rounded-full bg-merit-elevated" />
              <div className="h-4 w-32 rounded bg-merit-elevated" />
              <div className="ml-auto h-4 w-16 rounded bg-merit-elevated" />
              <div className="h-4 w-14 rounded bg-merit-elevated" />
              <div className="h-4 w-20 rounded bg-merit-elevated" />
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="h-72 rounded-lg border border-merit-border bg-merit-surface lg:col-span-2" />
        <div className="h-72 rounded-lg border border-merit-border bg-merit-surface" />
      </div>
    </div>
  );
}
