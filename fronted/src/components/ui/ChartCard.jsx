export default function ChartCard({ title, subtitle = '', items = [], valueSuffix = '' }) {
  const maxVal = Math.max(1, ...items.map((item) => Number(item.value) || 0));

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4">
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
        {subtitle && <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>}
      </div>

      {items.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">No chart data available.</p>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const val = Number(item.value) || 0;
            const pct = Math.round((val / maxVal) * 100);
            return (
              <div key={item.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-300">{item.label}</span>
                  <span className="tabular-nums text-slate-500 dark:text-slate-400">
                    {val}
                    {valueSuffix}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-cyan-600 transition-all duration-300 dark:bg-cyan-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
