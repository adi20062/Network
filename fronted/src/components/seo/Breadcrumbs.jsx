import { Link } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';

/**
 * Breadcrumbs — Accessible navigation trail paired with BreadcrumbList JSON-LD.
 */
export default function Breadcrumbs({ items = [], className = '' }) {
  if (!Array.isArray(items) || items.length === 0) return null;

  return (
    <nav aria-label="Breadcrumb" className={`flex items-center text-xs text-slate-500 dark:text-slate-400 ${className}`}>
      <ol className="flex flex-wrap items-center gap-1.5">
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          const isHome = idx === 0 && item.to === '/';

          return (
            <li key={`${item.to || item.label}-${idx}`} className="inline-flex items-center gap-1.5">
              {idx > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />}
              {isLast ? (
                <span aria-current="page" className="font-semibold text-slate-800 dark:text-slate-200">
                  {item.label}
                </span>
              ) : (
                <Link
                  to={item.to || '/'}
                  className="inline-flex items-center gap-1 font-medium transition-colors hover:text-cyan-600 dark:hover:text-cyan-400"
                >
                  {isHome && <Home className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                  <span>{item.label}</span>
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
