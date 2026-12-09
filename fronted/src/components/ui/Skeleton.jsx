import { memo } from 'react';

/**
 * Base GPU-friendly shimmer skeleton primitive (Part 23).
 * Decorative blocks are hidden from screen readers; parent containers carry aria-busy.
 */
export function Skeleton({
  className = '',
  width,
  height,
  circle = false,
  rounded = 'rounded-lg',
  style = {},
}) {
  const inlineStyle = {
    ...(width !== undefined ? { width } : {}),
    ...(height !== undefined ? { height } : {}),
    ...style,
  };

  return (
    <div
      aria-hidden="true"
      style={inlineStyle}
      className={`np-skeleton ${circle ? 'rounded-full' : rounded} ${className}`}
    />
  );
}

export const SkeletonBlock = Skeleton;

export const SkeletonTitle = memo(function SkeletonTitle({ className = 'h-7 w-56' }) {
  return <Skeleton className={className} rounded="rounded-lg" />;
});

export const SkeletonText = memo(function SkeletonText({ lines = 3, className = '' }) {
  const widths = ['w-full', 'w-11/12', 'w-4/5', 'w-5/6', 'w-3/4'];
  return (
    <div className={`space-y-2 ${className}`} aria-hidden="true">
      {Array.from({ length: lines }).map((_, idx) => (
        <Skeleton
          key={idx}
          className={`h-3.5 ${widths[idx % widths.length]}`}
          rounded="rounded-md"
        />
      ))}
    </div>
  );
});

export const SkeletonAvatar = memo(function SkeletonAvatar({ size = 'md', className = '' }) {
  const sizes = {
    sm: 'h-8 w-8',
    md: 'h-10 w-10',
    lg: 'h-14 w-14',
    xl: 'h-20 w-20',
  };
  return <Skeleton circle className={`${sizes[size] || sizes.md} shrink-0 ${className}`} />;
});

export const SkeletonButton = memo(function SkeletonButton({
  size = 'md',
  fullWidth = false,
  className = '',
}) {
  const sizes = {
    sm: 'h-8 w-24',
    md: 'h-10 w-36',
    lg: 'h-11 w-44',
  };
  return (
    <Skeleton
      className={`${fullWidth ? 'w-full h-10' : sizes[size] || sizes.md} ${className}`}
      rounded="rounded-xl"
    />
  );
});

export const SkeletonCard = memo(function SkeletonCard({ className = '' }) {
  return (
    <div
      aria-hidden="true"
      className={`rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 ${className}`}
    >
      <div className="flex items-center justify-between gap-2">
        <Skeleton className="h-5 w-20" rounded="rounded-full" />
        <Skeleton className="h-5 w-16" rounded="rounded-full" />
      </div>
      <SkeletonTitle className="mt-4 h-5 w-3/4" />
      <SkeletonText lines={2} className="mt-3" />
      <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
        <Skeleton className="h-5 w-16" rounded="rounded-md" />
        <Skeleton className="h-5 w-20" rounded="rounded-md" />
      </div>
    </div>
  );
});

export const SkeletonCardGrid = memo(function SkeletonCardGrid({
  count = 6,
  colsClass = 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3',
  label = 'Loading content...',
}) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className={colsClass}>
      <span className="sr-only">{label}</span>
      {Array.from({ length: count }).map((_, idx) => (
        <SkeletonCard key={idx} />
      ))}
    </div>
  );
});

export const CardSkeleton = SkeletonCardGrid;

export const SkeletonTable = memo(function SkeletonTable({
  rows = 5,
  cols = 5,
  label = 'Loading table data...',
}) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label}
      className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
    >
      <span className="sr-only">{label}</span>
      <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/60">
        <div
          className="grid gap-4"
          style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: cols }).map((_, idx) => (
            <Skeleton key={idx} className="h-3.5 w-3/4" rounded="rounded-md" />
          ))}
        </div>
      </div>
      <div className="divide-y divide-slate-200 dark:divide-slate-800">
        {Array.from({ length: rows }).map((_, r) => (
          <div
            key={r}
            className="grid gap-4 px-4 py-3.5"
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: cols }).map((__, c) => (
              <Skeleton key={c} className="h-4 w-full" rounded="rounded-md" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
});

export const TableSkeleton = SkeletonTable;

export const SkeletonList = memo(function SkeletonList({
  rows = 4,
  withAvatar = false,
  label = 'Loading list...',
}) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className="space-y-3">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex min-w-0 flex-1 items-center gap-3">
            {withAvatar && <SkeletonAvatar size="md" />}
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-3 w-3/4" />
            </div>
          </div>
          <Skeleton className="h-6 w-16 shrink-0" rounded="rounded-full" />
        </div>
      ))}
    </div>
  );
});

export const SkeletonChart = memo(function SkeletonChart({ label = 'Loading chart...' }) {
  const barHeights = ['h-24', 'h-32', 'h-20', 'h-36', 'h-28', 'h-16', 'h-30'];
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label}
      className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
    >
      <span className="sr-only">{label}</span>
      <div className="flex items-center justify-between">
        <SkeletonTitle className="h-5 w-44" />
        <Skeleton className="h-5 w-20" rounded="rounded-full" />
      </div>
      <div className="mt-6 flex h-40 items-end gap-3 pt-2">
        {barHeights.map((h, i) => (
          <div key={i} className="flex flex-1 flex-col items-center gap-2">
            <Skeleton className={`w-full ${h}`} rounded="rounded-t-lg" />
            <Skeleton className="h-2.5 w-8" />
          </div>
        ))}
      </div>
    </div>
  );
});

export const SkeletonForm = memo(function SkeletonForm({
  fields = 4,
  label = 'Loading form...',
  className = '',
}) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label}
      className={`space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 ${className}`}
    >
      <span className="sr-only">{label}</span>
      <div className="space-y-2">
        <SkeletonTitle className="h-6 w-48" />
        <Skeleton className="h-3.5 w-72 max-w-full" />
      </div>
      <div className="space-y-4 pt-2">
        {Array.from({ length: fields }).map((_, idx) => (
          <div key={idx} className="space-y-1.5">
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="h-10 w-full" rounded="rounded-xl" />
          </div>
        ))}
      </div>
      <SkeletonButton fullWidth className="mt-2" />
    </div>
  );
});

export const SkeletonProfile = memo(function SkeletonProfile({ label = 'Loading profile...' }) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className="space-y-6">
      <span className="sr-only">{label}</span>
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
        <SkeletonAvatar size="xl" />
        <div className="flex-1 space-y-2.5">
          <SkeletonTitle className="h-6 w-48" />
          <Skeleton className="h-4 w-64 max-w-full" />
          <div className="flex gap-2 pt-1">
            <Skeleton className="h-6 w-20" rounded="rounded-full" />
            <Skeleton className="h-6 w-28" rounded="rounded-full" />
          </div>
        </div>
        <SkeletonButton size="md" />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <SkeletonForm fields={4} />
        <SkeletonForm fields={3} />
      </div>
    </div>
  );
});

export const SkeletonDashboard = memo(function SkeletonDashboard({ label = 'Loading dashboard...' }) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className="space-y-6">
      <span className="sr-only">{label}</span>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-2">
          <SkeletonTitle className="h-7 w-64" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <div className="flex gap-2">
          <SkeletonButton size="sm" />
          <SkeletonButton size="sm" />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-8 w-8" rounded="rounded-lg" />
            </div>
            <SkeletonTitle className="mt-3 h-7 w-20" />
            <Skeleton className="mt-2 h-3 w-32" />
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <SkeletonChart />
        <SkeletonList rows={4} />
      </div>

      <SkeletonCardGrid count={3} />
    </div>
  );
});

export const SkeletonProtocolDetail = memo(function SkeletonProtocolDetail({
  label = 'Loading protocol specifications...',
}) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className="space-y-6">
      <span className="sr-only">{label}</span>
      <Skeleton className="h-4 w-36" />
      <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-3">
            <div className="flex gap-2">
              <Skeleton className="h-6 w-24" rounded="rounded-full" />
              <Skeleton className="h-6 w-20" rounded="rounded-full" />
              <Skeleton className="h-6 w-28" rounded="rounded-full" />
            </div>
            <SkeletonTitle className="h-8 w-72 max-w-full" />
            <Skeleton className="h-4 w-96 max-w-full" />
          </div>
          <div className="flex gap-2">
            <SkeletonButton size="sm" />
            <SkeletonButton size="sm" />
          </div>
        </div>
      </div>
      <div className="flex gap-2 overflow-hidden">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-9 w-36 shrink-0" rounded="rounded-lg" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
          <SkeletonTitle className="h-5 w-48" />
          <SkeletonText lines={6} className="mt-4" />
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <SkeletonTitle className="h-5 w-36" />
          <Skeleton className="mt-4 h-44 w-full" rounded="rounded-xl" />
        </div>
      </div>
    </div>
  );
});

export const SkeletonChatMessage = memo(function SkeletonChatMessage({
  label = 'NETPRO AI is composing response...',
}) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className="flex items-start gap-2.5">
      <span className="sr-only">{label}</span>
      <SkeletonAvatar size="sm" />
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-2.5 flex items-center gap-2">
          <Skeleton className="h-3.5 w-24" />
          <Skeleton className="h-3.5 w-14" rounded="rounded-full" />
        </div>
        <SkeletonText lines={3} />
      </div>
    </div>
  );
});

export const SkeletonResponsePanel = memo(function SkeletonResponsePanel({
  label = 'Executing request...',
}) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label}
      className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
    >
      <span className="sr-only">{label}</span>
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-6 w-28" rounded="rounded-full" />
        <Skeleton className="h-4 w-24" />
      </div>
      <Skeleton className="h-28 w-full" rounded="rounded-xl" />
      <Skeleton className="h-44 w-full" rounded="rounded-xl" />
    </div>
  );
});

export const SkeletonSimulatorCanvas = memo(function SkeletonSimulatorCanvas({
  heightClass = 'min-h-[380px]',
  label = 'Initializing network simulator...',
}) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label}
      className={`flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 ${heightClass}`}
    >
      <span className="sr-only">{label}</span>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SkeletonTitle className="h-6 w-52" />
        <div className="flex gap-2">
          <SkeletonButton size="sm" />
          <SkeletonButton size="sm" />
        </div>
      </div>
      <div className="my-6 grid flex-1 place-items-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 dark:border-slate-800 dark:bg-slate-950/60">
        <div className="flex w-full max-w-md items-center justify-between gap-4">
          <SkeletonAvatar size="lg" />
          <Skeleton className="h-1.5 flex-1" rounded="rounded-full" />
          <SkeletonAvatar size="lg" />
          <Skeleton className="h-1.5 flex-1" rounded="rounded-full" />
          <SkeletonAvatar size="lg" />
        </div>
      </div>
      <Skeleton className="h-10 w-full" rounded="rounded-xl" />
    </div>
  );
});

export const SkeletonSimulatorWorkspace = memo(function SkeletonSimulatorWorkspace({
  label = 'Loading protocol simulator workspace...',
}) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className="space-y-5">
      <span className="sr-only">{label}</span>

      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="space-y-2">
          <SkeletonTitle className="h-7 w-80 max-w-full" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-6 w-28" rounded="rounded-full" />
          <SkeletonButton size="sm" />
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-12">
        <aside className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5 xl:col-span-3 dark:border-slate-800 dark:bg-slate-900">
          <Skeleton className="h-8 w-full" rounded="rounded-lg" />
          <Skeleton className="h-8 w-full" rounded="rounded-lg" />
          <div className="space-y-2 pt-1">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 p-2.5 dark:border-slate-800/80"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <Skeleton className="h-3.5 w-3/4" />
                  <Skeleton className="h-2.5 w-1/2" />
                </div>
                <Skeleton className="h-4 w-4 shrink-0" rounded="rounded-full" />
              </div>
            ))}
          </div>
        </aside>

        <div className="space-y-4 xl:col-span-6">
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-2">
                <SkeletonTitle className="h-6 w-56" />
                <Skeleton className="h-3.5 w-72 max-w-full" />
              </div>
              <Skeleton className="h-8 w-40" rounded="rounded-lg" />
            </div>
            <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              <SkeletonButton size="sm" />
              <Skeleton className="h-8 w-8" rounded="rounded-lg" />
              <Skeleton className="h-8 w-8" rounded="rounded-lg" />
              <Skeleton className="h-8 w-20" rounded="rounded-lg" />
              <Skeleton className="h-8 w-24" rounded="rounded-lg" />
            </div>
            <Skeleton className="h-2 w-full" rounded="rounded-full" />
          </div>

          <SkeletonSimulatorCanvas heightClass="min-h-[380px]" label={label} />
          <SkeletonTable rows={4} cols={5} label="Loading packet capture stream..." />
        </div>

        <div className="space-y-4 xl:col-span-3">
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900">
            <SkeletonTitle className="h-5 w-40" />
            <SkeletonText lines={4} />
            <Skeleton className="h-24 w-full" rounded="rounded-xl" />
          </div>
          <SkeletonList rows={4} label="Loading timeline events..." />
        </div>
      </div>
    </div>
  );
});

export const SkeletonBitcoinOverview = memo(function SkeletonBitcoinOverview({
  label = 'Loading Bitcoin Learning Center...',
}) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className="space-y-6">
      <span className="sr-only">{label}</span>

      <section className="rounded-2xl border border-amber-500/20 bg-white p-6 sm:p-8 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl flex-1 space-y-3">
            <Skeleton className="h-6 w-52" rounded="rounded-full" />
            <SkeletonTitle className="h-8 w-64" />
            <SkeletonText lines={2} />
            <div className="flex flex-wrap gap-3 pt-1">
              <SkeletonButton size="md" />
              <SkeletonButton size="md" />
              <SkeletonButton size="sm" className="h-10" />
            </div>
          </div>

          <div className="w-full max-w-sm space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex items-center justify-between">
              <Skeleton className="h-3.5 w-44" />
              <Skeleton className="h-4 w-10" />
            </div>
            <Skeleton className="h-2.5 w-full" rounded="rounded-full" />
            <Skeleton className="h-3 w-56 max-w-full" />
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-8 w-8" rounded="rounded-lg" />
            </div>
            <SkeletonTitle className="mt-3 h-7 w-20" />
            <Skeleton className="mt-2 h-3 w-36" />
          </div>
        ))}
      </section>

      <section className="space-y-4">
        <div className="space-y-1.5">
          <SkeletonTitle className="h-6 w-64" />
          <Skeleton className="h-3.5 w-80 max-w-full" />
        </div>
        <SkeletonCardGrid count={6} label="Loading 18 Bitcoin lessons..." />
      </section>
    </div>
  );
});

export const SkeletonNavbar = memo(function SkeletonNavbar() {
  return (
    <header
      aria-hidden="true"
      className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6 dark:border-slate-800 dark:bg-slate-950"
    >
      <div className="flex items-center gap-3">
        <Skeleton className="h-8 w-8 lg:hidden" rounded="rounded-lg" />
        <Skeleton className="h-5 w-44 hidden sm:block" />
      </div>
      <div className="flex items-center gap-2.5">
        <Skeleton className="h-8 w-8" rounded="rounded-lg" />
        <Skeleton className="h-8 w-8" rounded="rounded-lg" />
        <SkeletonAvatar size="sm" />
      </div>
    </header>
  );
});

export const SkeletonSidebar = memo(function SkeletonSidebar() {
  return (
    <aside
      aria-hidden="true"
      className="hidden w-64 flex-col border-r border-slate-200 bg-white p-4 lg:flex dark:border-slate-800 dark:bg-slate-950"
    >
      <Skeleton className="mb-6 h-10 w-44" rounded="rounded-xl" />
      <div className="space-y-5">
        {[5, 5, 4].map((groupCount, g) => (
          <div key={g} className="space-y-2">
            <Skeleton className="h-3 w-24" />
            {Array.from({ length: groupCount }).map((_, idx) => (
              <Skeleton key={idx} className="h-8 w-full" rounded="rounded-lg" />
            ))}
          </div>
        ))}
      </div>
    </aside>
  );
});

export const SkeletonAppShell = memo(function SkeletonAppShell({ label = 'Loading application workspace...' }) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label}
      className="flex min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)]"
    >
      <span className="sr-only">{label}</span>
      <SkeletonSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <SkeletonNavbar />
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          <SkeletonDashboard label={label} />
        </main>
      </div>
    </div>
  );
});

export const SkeletonPage = memo(function SkeletonPage({ label = 'Loading page...' }) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className="space-y-6">
      <span className="sr-only">{label}</span>
      <div className="space-y-2">
        <SkeletonTitle className="h-7 w-56" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28 w-full" rounded="rounded-xl" />
        ))}
      </div>
      <SkeletonCardGrid count={3} />
    </div>
  );
});

export const PageSkeleton = SkeletonPage;

export const RouteContentSkeleton = memo(function RouteContentSkeleton({ pathname = '' }) {
  if (
    pathname.startsWith('/simulators/protocols') ||
    pathname.startsWith('/protocol-simulators') ||
    pathname.startsWith('/simulators/topology')
  ) {
    return <SkeletonSimulatorWorkspace />;
  }
  if (pathname === '/bitcoin' || pathname === '/bitcoin/lessons') {
    return <SkeletonBitcoinOverview />;
  }
  if (pathname.startsWith('/bitcoin/lessons/') || pathname.startsWith('/protocols/')) {
    return <SkeletonProtocolDetail />;
  }
  if (pathname.startsWith('/bitcoin/')) {
    return <SkeletonSimulatorCanvas heightClass="min-h-[460px]" label="Loading Bitcoin interactive lab..." />;
  }
  if (pathname.startsWith('/dashboard') || pathname.startsWith('/admin')) {
    return <SkeletonDashboard />;
  }
  if (pathname.startsWith('/profile') || pathname.startsWith('/account')) {
    return <SkeletonProfile />;
  }
  return <SkeletonPage />;
});
