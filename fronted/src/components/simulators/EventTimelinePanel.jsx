import { Clock } from 'lucide-react';
import Badge from '../ui/Badge';

export default function EventTimelinePanel({ steps, currentStepIndex, onSelectStep }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-cyan-500" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Synchronized Event Timeline
          </h3>
        </div>
        <span className="text-[11px] text-slate-500" aria-live="polite">
          Step {currentStepIndex + 1} of {steps.length}
        </span>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
        {steps.map((st, idx) => {
          const active = idx === currentStepIndex;
          const past = idx < currentStepIndex;
          const isErr = st.packet.state === 'error' || st.packet.state === 'dropped';
          return (
            <button
              key={st.packet.id}
              type="button"
              onClick={() => onSelectStep(idx)}
              className={`flex items-start justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                active
                  ? 'border-cyan-500 bg-cyan-500/10'
                  : past
                    ? 'border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/60'
                    : 'border-slate-200/70 opacity-75 hover:opacity-100 dark:border-slate-800'
              }`}
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-[10px] font-bold text-slate-400">
                    [{st.timestamp}] #{st.stepNumber}
                  </span>
                  <Badge tone={isErr ? 'rose' : active ? 'cyan' : 'neutral'}>
                    {st.packet.type}
                  </Badge>
                </div>
                <p className="mt-1 font-medium text-slate-900 dark:text-slate-100">{st.title}</p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {st.packet.from} &rarr; {st.packet.to}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
