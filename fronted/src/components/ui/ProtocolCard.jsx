import { Link } from 'react-router-dom';
import { Bookmark, CheckCircle2, Lock, Unlock, ArrowRight } from 'lucide-react';
import Badge from './Badge';

const DIFFICULTY_TONES = {
  Beginner: 'emerald',
  Intermediate: 'amber',
  Advanced: 'rose',
};

export default function ProtocolCard({ protocol, onToggleBookmark, bookmarkPending = false }) {
  return (
    <article className="np-card-interactive flex flex-col justify-between p-5">
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone="sky">{protocol.osi_layer}</Badge>
            <Badge tone={DIFFICULTY_TONES[protocol.difficulty] || 'neutral'}>
              {protocol.difficulty}
            </Badge>
            {protocol.is_secure ? (
              <Badge tone="emerald">
                <Lock className="h-3 w-3" />
                Encrypted
              </Badge>
            ) : (
              <Badge tone="neutral">
                <Unlock className="h-3 w-3" />
                Plain/Core
              </Badge>
            )}
          </div>

          {onToggleBookmark && (
            <button
              type="button"
              disabled={bookmarkPending}
              onClick={() => onToggleBookmark(protocol.id)}
              aria-label={protocol.is_bookmarked ? 'Remove bookmark' : 'Bookmark protocol'}
              className={`rounded-lg p-1.5 transition-colors ${
                protocol.is_bookmarked
                  ? 'bg-amber-500/10 text-amber-500 hover:bg-amber-500/20'
                  : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Bookmark className={`h-4 w-4 ${protocol.is_bookmarked ? 'fill-current' : ''}`} />
            </button>
          )}
        </div>

        <Link to={`/protocols/${protocol.slug}`} className="group mt-3 block">
          <h3 className="text-base font-semibold text-slate-900 group-hover:text-cyan-600 dark:text-slate-100 dark:group-hover:text-cyan-400">
            {protocol.name}
          </h3>
        </Link>
        <p className="mt-1.5 line-clamp-2 text-sm text-slate-600 dark:text-slate-400">
          {protocol.summary}
        </p>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
        <div className="flex items-center gap-3">
          {protocol.default_port && <span>Port: {protocol.default_port}</span>}
          {protocol.learning_status === 'completed' && (
            <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Completed
            </span>
          )}
        </div>
        <Link
          to={`/protocols/${protocol.slug}`}
          className="inline-flex items-center gap-1 font-medium text-cyan-600 hover:text-cyan-500 dark:text-cyan-400"
        >
          Inspect
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </article>
  );
}
