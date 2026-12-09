import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import BrandLogo from '../brand/BrandLogo';

/**
 * Shared CodePen WNpWeWw-inspired split-screen layout for standalone auth routes
 * (/verify-email, /forgot-password, /reset-password, etc.).
 */
export default function AuthLayout({
  panelTitle,
  panelDescription,
  badgeText = 'NETPROTOCOL EXPLORER PRO',
  children,
}) {
  return (
    <div className="np-auth-stage flex min-h-screen flex-col text-slate-900">
      {/* Curved green gradient on desktop right half */}
      <div aria-hidden="true" className="hidden md:block">
        <div className="np-auth-curtain" />
      </div>

      {/* Top quick navigation */}
      <header className="relative z-30 flex items-center justify-between px-4 py-4 sm:px-8">
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-full border border-slate-200/80 bg-white/95 px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-xs backdrop-blur transition-colors hover:border-[#4EA685] hover:text-[#2d8a68]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Platform
        </Link>
        <div className="hidden md:flex items-center gap-2 rounded-full border border-white/25 bg-white/15 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-sm">
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>{badgeText}</span>
        </div>
      </header>

      {/* Mobile compact green curved header */}
      <div className="relative z-20 mx-3 mb-4 rounded-3xl bg-gradient-to-br from-[#2d8a68] via-[#4ea685] to-[#57b894] px-6 py-6 text-center text-white shadow-lg md:hidden">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-emerald-100">
          {badgeText}
        </p>
        <h2 className="mt-1.5 text-2xl font-bold tracking-tight">{panelTitle}</h2>
        <p className="mt-1.5 text-xs leading-relaxed text-emerald-50/95">{panelDescription}</p>
      </div>

      {/* Main split grid */}
      <main className="relative z-20 mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-center gap-6 px-4 pb-10 pt-2 md:grid-cols-2 md:gap-8 md:px-8 md:py-6">
        <section className="flex w-full justify-center">
          <div className="w-full max-w-[440px] rounded-3xl border border-slate-100 bg-white p-6 shadow-[0_20px_50px_-14px_rgba(15,23,42,0.16)] sm:p-8">
            <div className="mb-5 flex justify-center md:justify-start">
              <div className="rounded-xl bg-slate-900 px-3 py-1.5 shadow-xs">
                <BrandLogo variant="compact" size="sm" />
              </div>
            </div>
            {children}
          </div>
        </section>

        <aside className="hidden md:flex flex-col items-center justify-center px-8 text-center text-white">
          <div className="max-w-md space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/15 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-white backdrop-blur-xs">
              <ShieldCheck className="h-3.5 w-3.5" />
              {badgeText}
            </span>
            <h2 className="text-4xl font-extrabold tracking-tight drop-shadow-xs lg:text-5xl">
              {panelTitle}
            </h2>
            <p className="text-base leading-relaxed text-emerald-50/95">{panelDescription}</p>
          </div>
        </aside>
      </main>
    </div>
  );
}
