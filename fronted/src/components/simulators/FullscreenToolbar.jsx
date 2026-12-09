import { useState } from 'react';
import { Keyboard, Maximize2, Minimize2, X } from 'lucide-react';

export function FullscreenToggleButton({ isFullscreen, onToggle, className = '' }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      title={isFullscreen ? 'Exit Full Screen (Esc / F)' : 'Enter Full Screen (F)'}
      aria-label={isFullscreen ? 'Exit Full Screen' : 'Enter Full Screen'}
      aria-pressed={isFullscreen}
      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
        isFullscreen
          ? 'border-rose-500/40 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20'
          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
      } ${className}`}
    >
      {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
      <span>{isFullscreen ? 'Exit Full Screen' : 'Full Screen'}</span>
    </button>
  );
}

export function ImmersiveHeaderBar({
  title,
  subtitle = 'Simulated Educational Environment',
  fullscreenMode = 'native',
  fullscreenError = null,
  shortcuts = [
    { key: 'Space', desc: 'Play / Pause' },
    { key: 'Left / Right', desc: 'Previous / Next step' },
    { key: 'F', desc: 'Toggle Full Screen' },
    { key: 'Esc', desc: 'Exit Full Screen' },
  ],
  onExit,
  actions = null,
}) {
  const [showHelp, setShowHelp] = useState(false);

  return (
    <div className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white/95 px-4 py-2.5 shadow-sm backdrop-blur-xs dark:border-slate-800 dark:bg-slate-950/95">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="truncate text-sm font-bold text-slate-900 dark:text-white">{title}</h2>
          <span className="rounded bg-cyan-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
            {fullscreenMode === 'native' ? 'Full Screen' : 'Expanded Workspace'}
          </span>
          <span className="hidden sm:inline rounded bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
            {subtitle}
          </span>
        </div>
        {fullscreenError && (
          <p className="mt-0.5 text-[11px] text-amber-500">{fullscreenError}</p>
        )}
      </div>

      <div className="relative flex flex-wrap items-center gap-2">
        {actions}

        <button
          type="button"
          onClick={() => setShowHelp((v) => !v)}
          aria-expanded={showHelp}
          title="Keyboard shortcuts & controls help"
          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <Keyboard className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Shortcuts</span>
        </button>

        <button
          type="button"
          onClick={onExit}
          title="Exit Full Screen (Esc / F)"
          className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
        >
          <Minimize2 className="h-3.5 w-3.5" />
          <span>Exit Full Screen</span>
        </button>

        {showHelp && (
          <div className="absolute right-0 top-full z-40 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-1.5 dark:border-slate-800">
              <span className="font-bold text-slate-900 dark:text-white">Keyboard Shortcuts</span>
              <button
                type="button"
                onClick={() => setShowHelp(false)}
                aria-label="Close shortcuts help"
                className="rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <ul className="space-y-1.5">
              {shortcuts.map((s) => (
                <li key={s.key} className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">{s.desc}</span>
                  <kbd className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    {s.key}
                  </kbd>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
