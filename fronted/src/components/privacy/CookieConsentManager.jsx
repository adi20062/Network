import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Cookie, Lock, Settings2, ShieldCheck, X } from 'lucide-react';
import { useCookieConsent } from '../../context/cookieConsentHook';

function ToggleSwitch({ id, checked, onChange, disabled = false, label }) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => !disabled && onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-offset-2 focus:ring-offset-slate-900 ${
        checked ? 'bg-cyan-500' : 'bg-slate-700'
      } ${disabled ? 'cursor-not-allowed opacity-60' : ''}`}
    >
      <span
        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-0.5'
        }`}
      />
    </button>
  );
}

export default function CookieConsentManager() {
  const {
    consent,
    hasConsent,
    showBanner,
    showModal,
    loading,
    saving,
    acceptAll,
    rejectOptional,
    savePreferences,
    revokeConsent,
    openSettings,
    closeSettings,
  } = useCookieConsent();

  const [analyticsEnabled, setAnalyticsEnabled] = useState(Boolean(consent.analytics_enabled));
  const [functionalEnabled, setFunctionalEnabled] = useState(Boolean(consent.functional_enabled));

  useEffect(() => {
    if (!showModal) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') closeSettings();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showModal, closeSettings]);

  return (
    <>
      {!loading && showBanner && !showModal && (
        <aside
          aria-label="Cookie consent banner"
          className="fixed inset-x-0 bottom-0 z-50 p-3 sm:p-5 motion-safe:animate-[fadeIn_0.2s_ease-out]"
        >
          <div className="mx-auto flex max-w-6xl flex-col gap-4 rounded-2xl border border-slate-800 bg-slate-950/95 p-4 text-slate-100 shadow-2xl backdrop-blur-md lg:flex-row lg:items-center lg:justify-between lg:gap-6 lg:px-6 lg:py-4">
            <div className="flex items-start gap-3.5 sm:items-center">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-400">
                <Cookie className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-cyan-400">
                    Cookie Choice
                  </span>
                  <h2 className="text-sm font-semibold text-white">Your Privacy &amp; Cookie Preferences</h2>
                </div>
                <p className="text-xs leading-relaxed text-slate-300">
                  We use strictly necessary cookies for secure authentication, CSRF protection, and session integrity.
                  Optional analytics and functional cookies remain disabled unless you consent.{' '}
                  <Link to="/cookie-policy" className="font-medium text-cyan-400 underline hover:text-cyan-300">
                    Cookie Policy
                  </Link>
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end lg:shrink-0">
              <button
                type="button"
                disabled={saving}
                onClick={openSettings}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-cyan-500 disabled:opacity-60"
              >
                <Settings2 className="h-3.5 w-3.5" />
                Settings
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={rejectOptional}
                className="inline-flex items-center justify-center rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-cyan-500 disabled:opacity-60"
              >
                Reject Optional
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={acceptAll}
                className="inline-flex items-center justify-center rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-400 disabled:opacity-60"
              >
                Accept All
              </button>
            </div>
          </div>
        </aside>
      )}

      {showModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cookie-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 text-slate-100 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-5 w-5 text-cyan-400" />
                <h2 id="cookie-modal-title" className="text-base font-bold text-white">
                  Privacy &amp; Cookie Settings
                </h2>
              </div>
              <button
                type="button"
                onClick={closeSettings}
                aria-label="Close cookie settings"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[65vh] space-y-4 overflow-y-auto px-6 py-5 text-xs">
              <p className="leading-relaxed text-slate-300">
                Manage your consent preferences for <strong>NETPROTOCOL EXPLORER</strong>. Policy version:{' '}
                <span className="font-mono text-cyan-400">{consent.policy_version || '2026-12-01'}</span>.
              </p>

              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-1.5 font-semibold text-white">
                      <Lock className="h-3.5 w-3.5 text-emerald-400" />
                      <span>Strictly Necessary Cookies</span>
                    </div>
                    <p className="mt-1 text-slate-400">
                      Required for PHP authentication sessions, CSRF protection tokens, and security controls. Cannot be disabled.
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-400">
                    Always Active
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <label htmlFor="toggle-analytics" className="font-semibold text-white">
                      Analytics Cookies
                    </label>
                    <p className="mt-1 text-slate-400">
                      Helps measure learning module usage and performance metrics. Disabled until you explicitly opt in.
                    </p>
                  </div>
                  <ToggleSwitch
                    id="toggle-analytics"
                    label="Toggle analytics cookies"
                    checked={analyticsEnabled}
                    onChange={setAnalyticsEnabled}
                    disabled={saving}
                  />
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <label htmlFor="toggle-functional" className="font-semibold text-white">
                      Functional Cookies
                    </label>
                    <p className="mt-1 text-slate-400">
                      Remembers optional interface and workspace personalization preferences across sessions.
                    </p>
                  </div>
                  <ToggleSwitch
                    id="toggle-functional"
                    label="Toggle functional cookies"
                    checked={functionalEnabled}
                    onChange={setFunctionalEnabled}
                    disabled={saving}
                  />
                </div>
              </div>

              {hasConsent && (
                <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/40 px-3.5 py-2.5 text-[11px] text-slate-400">
                  <span>Current status: {consent.consent_action || 'saved'}</span>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={revokeConsent}
                    className="font-semibold text-rose-400 hover:underline disabled:opacity-60"
                  >
                    Withdraw Optional Consent
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2 border-t border-slate-800 bg-slate-900/60 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={rejectOptional}
                  className="rounded-lg border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-60"
                >
                  Reject Optional
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={acceptAll}
                  className="rounded-lg border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-60"
                >
                  Accept All
                </button>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  savePreferences({
                    analytics_enabled: analyticsEnabled,
                    functional_enabled: functionalEnabled,
                  })
                }
                className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Preferences'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
