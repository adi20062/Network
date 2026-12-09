import { Cookie, Lock, Settings2, ShieldCheck } from 'lucide-react';
import { useCookieConsent } from '../context/cookieConsentHook';
import SeoHead from '../components/seo/SeoHead';
import Breadcrumbs from '../components/seo/Breadcrumbs';

export default function CookiePolicyPage() {
  const { consent, hasConsent, openSettings, revokeConsent, saving } = useCookieConsent();

  return (
    <div className="mx-auto max-w-4xl space-y-6 py-4">
      <SeoHead canonicalPath="/cookie-policy" />
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Cookie Policy', to: '/cookie-policy' }]} />
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-500">
              <Cookie className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                Cookie &amp; Privacy Preference Policy
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Policy Version: <span className="font-mono">{consent.policy_version || '2026-12-01'}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={openSettings}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
            >
              <Settings2 className="h-4 w-4" />
              Manage Cookie Settings
            </button>
            {hasConsent && (
              <button
                type="button"
                disabled={saving}
                onClick={revokeConsent}
                className="rounded-lg border border-rose-500/40 px-3.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-500/10 disabled:opacity-60 dark:text-rose-400"
              >
                Withdraw Optional Consent
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100">
            <Lock className="h-4 w-4 text-emerald-500" />
            <h2>Strictly Necessary</h2>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Includes <code className="font-mono">NETPROTOCOL_SID</code> (HttpOnly PHP session), CSRF tokens, and
            first-party consent state (<code className="font-mono">NPE_CONSENT_ID</code>). Always active for security.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100">
            <ShieldCheck className="h-4 w-4 text-cyan-500" />
            <h2>Analytics Cookies</h2>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Optional usage and performance telemetry. Disabled by default and never initialized before explicit opt-in.
          </p>
          <p className="mt-3 text-[11px] font-semibold text-slate-500">
            Status: {consent.analytics_enabled ? 'Enabled' : 'Disabled'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100">
            <Settings2 className="h-4 w-4 text-cyan-500" />
            <h2>Functional Cookies</h2>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Optional interface and workspace personalization preferences. Disabled by default until you consent.
          </p>
          <p className="mt-3 text-[11px] font-semibold text-slate-500">
            Status: {consent.functional_enabled ? 'Enabled' : 'Disabled'}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          Consent Persistence &amp; Withdrawal
        </h2>
        <p className="mt-2">
          Authenticated users have their consent preferences stored in MySQL (<code className="font-mono">cookie_consents</code>)
          with timestamp and policy version. Guest visitors receive a first-party HttpOnly consent token linked to their
          stored preference record without requiring account registration. You may update or withdraw optional consent at
          any time using the <strong>Cookie Settings</strong> button in the footer or on this page.
        </p>
      </div>
    </div>
  );
}
