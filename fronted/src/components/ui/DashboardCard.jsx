import { useEffect, useState } from 'react';

function AnimatedStatValue({ value }) {
  const isNumeric = typeof value === 'number' && Number.isFinite(value);
  const [display, setDisplay] = useState(() => (isNumeric ? 0 : value));

  useEffect(() => {
    if (!isNumeric) return undefined;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || value === 0) {
      const id = window.requestAnimationFrame(() => setDisplay(value));
      return () => window.cancelAnimationFrame(id);
    }

    let rafId = 0;
    const duration = 420;
    const start = performance.now();
    const tick = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(value * eased));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isNumeric, value]);

  return isNumeric ? display : value;
}

export default function DashboardCard({ title, value, subtitle, icon: Icon, tone = 'cyan', action = null }) {
  const iconColors = {
    cyan: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400',
    sky: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400',
    emerald: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
    amber: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
    indigo: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400',
  };

  return (
    <div className="np-card-interactive group flex flex-col justify-between p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {title}
          </p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            <AnimatedStatValue value={value} />
          </p>
          {subtitle && (
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{subtitle}</p>
          )}
        </div>
        {Icon && (
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-transform duration-200 group-hover:scale-105 ${
              iconColors[tone] || iconColors.cyan
            }`}
          >
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
      {action && <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">{action}</div>}
    </div>
  );
}
