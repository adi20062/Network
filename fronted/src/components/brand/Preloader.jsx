import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AlertTriangle, WifiOff } from 'lucide-react';
import { BrandMark } from './BrandLogo';

const STAGE_LABELS = {
  initializing: 'INITIALIZING SYSTEM',
  resources: 'LOADING RESOURCES',
  modules: 'CONNECTING MODULES',
  interface: 'PREPARING INTERFACE',
  ready: 'SYSTEM READY',
};

const RING_RADIUS = 50;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function resolvePrefersReducedMotion() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Preloader — Full-screen application startup preloader driven by real
 * browser and application readiness milestones with a safe timeout fallback.
 */
export default function Preloader({
  authReady = true,
  consentReady = true,
  routeSuspending = false,
  onComplete,
  maxWaitMs = 6000,
  slowThresholdMs = 3600,
}) {
  const [reducedMotion, setReducedMotion] = useState(resolvePrefersReducedMotion);
  const [domReady, setDomReady] = useState(
    () => typeof document !== 'undefined' && document.readyState !== 'loading'
  );
  const [windowLoaded, setWindowLoaded] = useState(
    () => typeof document !== 'undefined' && document.readyState === 'complete'
  );
  const [fontsLoaded, setFontsLoaded] = useState(false);
  const [routeSettled, setRouteSettled] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [isSlow, setIsSlow] = useState(false);
  const [isOffline, setIsOffline] = useState(
    () => typeof navigator !== 'undefined' && navigator.onLine === false
  );
  const [bootErrorNotice, setBootErrorNotice] = useState('');
  const [displayProgress, setDisplayProgress] = useState(0);
  const [isExiting, setIsExiting] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  const targetProgressRef = useRef(8);
  const progressRef = useRef(0);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  // Hand off cleanly from the zero-JS HTML backdrop (#np-boot-splash) before first paint
  // and prevent underlying page/horizontal scrollbars while preloader covers viewport.
  useLayoutEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const htmlSplash = document.getElementById('np-boot-splash');
    if (htmlSplash) {
      htmlSplash.remove();
    }

    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflowX = document.documentElement.style.overflowX;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflowX = 'hidden';

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflowX = prevHtmlOverflowX;
    };
  }, []);

  // Track prefers-reduced-motion updates live
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Track real browser readiness signals: DOMContentLoaded, window.load, fonts.ready, and connectivity/errors
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return undefined;

    const onDomReady = () => setDomReady(true);
    const onWinLoad = () => {
      setDomReady(true);
      setWindowLoaded(true);
    };
    const onOffline = () => setIsOffline(true);
    const onOnline = () => setIsOffline(false);
    const onBootError = (evt) => {
      const targetTag = evt?.target?.tagName;
      const msg = evt?.message || evt?.reason?.message || '';
      if (msg || targetTag === 'SCRIPT' || targetTag === 'LINK') {
        setBootErrorNotice('Module recovery active — continuing safely');
      }
    };

    if (document.readyState !== 'loading') {
      queueMicrotask(onDomReady);
    } else {
      document.addEventListener('DOMContentLoaded', onDomReady, { once: true });
    }

    if (document.readyState === 'complete') {
      queueMicrotask(onWinLoad);
    } else {
      window.addEventListener('load', onWinLoad, { once: true });
    }

    let fontsDone = false;
    const markFontsDone = () => {
      if (!fontsDone) {
        fontsDone = true;
        setFontsLoaded(true);
      }
    };
    if (document.fonts && typeof document.fonts.ready?.then === 'function') {
      document.fonts.ready.then(markFontsDone).catch(markFontsDone);
    } else {
      queueMicrotask(markFontsDone);
    }
    const fontCapTimer = window.setTimeout(markFontsDone, 1400);

    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    window.addEventListener('error', onBootError, true);
    window.addEventListener('unhandledrejection', onBootError);

    return () => {
      window.clearTimeout(fontCapTimer);
      document.removeEventListener('DOMContentLoaded', onDomReady);
      window.removeEventListener('load', onWinLoad);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('error', onBootError, true);
      window.removeEventListener('unhandledrejection', onBootError);
    };
  }, []);

  // Safe slow-network warning and non-blocking hard timeout fallback
  useEffect(() => {
    const slowTimer = window.setTimeout(() => {
      setIsSlow(true);
    }, slowThresholdMs);

    const hardTimeout = window.setTimeout(() => {
      setTimedOut(true);
    }, maxWaitMs);

    return () => {
      window.clearTimeout(slowTimer);
      window.clearTimeout(hardTimeout);
    };
  }, [slowThresholdMs, maxWaitMs]);

  // Confirm initial route lazy chunk + post-auth paint settle (two animation frames + micro buffer)
  useEffect(() => {
    if (routeSettled) return undefined;
    if (!timedOut && (!domReady || !authReady || routeSuspending)) {
      return undefined;
    }

    let raf1 = 0;
    let raf2 = 0;
    const settleTimer = window.setTimeout(() => {
      raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(() => {
          setRouteSettled(true);
        });
      });
    }, 90);

    return () => {
      window.clearTimeout(settleTimer);
      if (raf1) window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
    };
  }, [domReady, authReady, routeSuspending, timedOut, routeSettled]);

  // Derive real monotonic progress target from live readiness milestones
  const allGatesReady =
    timedOut ||
    dismissed ||
    (domReady && windowLoaded && fontsLoaded && authReady && consentReady && !routeSuspending && routeSettled);

  const computedTarget = allGatesReady
    ? 100
    : Math.min(
        96,
        12 +
          (domReady ? 10 : 0) +
          (windowLoaded ? 20 : 0) +
          (fontsLoaded ? 8 : 0) +
          (authReady ? 24 : 0) +
          (consentReady ? 8 : 0) +
          (!routeSuspending ? 8 : 0) +
          (routeSettled ? 6 : 0)
      );

  // Sync ref target for RAF easing loop
  useEffect(() => {
    if (computedTarget > targetProgressRef.current) {
      targetProgressRef.current = computedTarget;
    }
  }, [computedTarget]);

  // Smoothly ease displayed percentage toward actual milestone target (never decreases)
  useEffect(() => {
    let rafId = 0;
    let exitHoldTimer = 0;
    let finishTimer = 0;

    const triggerCompletion = () => {
      if (completedRef.current) return;
      completedRef.current = true;
      const holdMs = reducedMotion ? 120 : 210;
      const fadeMs = reducedMotion ? 80 : 420;

      exitHoldTimer = window.setTimeout(() => {
        setIsExiting(true);
        finishTimer = window.setTimeout(() => {
          onCompleteRef.current?.();
        }, fadeMs);
      }, holdMs);
    };

    const tick = () => {
      const current = progressRef.current;
      const target = targetProgressRef.current;

      if (current < target) {
        const delta = target - current;
        const step = reducedMotion ? delta : Math.max(0.8, delta * 0.18);
        const next = Math.min(target, current + step);
        progressRef.current = next;
        setDisplayProgress(Math.round(next));
      }

      if (progressRef.current >= 99.6 && target >= 100) {
        progressRef.current = 100;
        setDisplayProgress(100);
        triggerCompletion();
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (exitHoldTimer) window.clearTimeout(exitHoldTimer);
      if (finishTimer) window.clearTimeout(finishTimer);
    };
  }, [reducedMotion]);

  let statusKey = 'initializing';
  if (displayProgress >= 100) {
    statusKey = 'ready';
  } else if (displayProgress >= 72) {
    statusKey = 'interface';
  } else if (displayProgress >= 46) {
    statusKey = 'modules';
  } else if (displayProgress >= 22) {
    statusKey = 'resources';
  }

  const statusText = STAGE_LABELS[statusKey];
  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - displayProgress / 100);

  return (
    <div
      id="np-preloader"
      role="status"
      aria-live="polite"
      aria-busy={!isExiting}
      aria-label={`Loading NETPROTOCOL EXPLORER (${displayProgress}%): ${statusText}`}
      className={`fixed inset-0 z-[9999] flex min-h-dvh w-full max-w-full flex-col items-center justify-center overflow-hidden bg-[#080d1a] px-5 py-8 text-slate-100 select-none ${
        reducedMotion
          ? isExiting
            ? 'opacity-0 pointer-events-none'
            : 'opacity-100'
          : `transition-[opacity,transform] duration-[420ms] ease-out ${
              isExiting ? 'opacity-0 scale-[1.015] pointer-events-none' : 'opacity-100 scale-100'
            }`
      }`}
    >
      {/* Ambient Grid & Radial Glows matching Netprotocol Dark Theme */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 np-bg-grid opacity-60"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 np-ambient-glow"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-500/10 blur-3xl sm:h-96 sm:w-96"
      />

      {/* Centered Loader Container */}
      <div className="relative z-10 flex w-full max-w-sm flex-col items-center text-center sm:max-w-md">
        {/* Orbital Circular Progress Ring + Existing BrandMark */}
        <div className="relative flex h-28 w-28 items-center justify-center sm:h-32 sm:w-32">
          <svg
            viewBox="0 0 120 120"
            className="absolute inset-0 h-full w-full -rotate-90"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="np-preloader-ring-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#06b6d4" />
                <stop offset="55%" stopColor="#3b82f6" />
                <stop offset="100%" stopColor="#10b981" />
              </linearGradient>
            </defs>
            <circle
              cx="60"
              cy="60"
              r={RING_RADIUS}
              fill="none"
              stroke="rgba(38, 51, 74, 0.72)"
              strokeWidth="3.5"
            />
            <circle
              cx="60"
              cy="60"
              r={RING_RADIUS}
              fill="none"
              stroke="url(#np-preloader-ring-grad)"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={strokeDashoffset}
              className={reducedMotion ? '' : 'transition-[stroke-dashoffset] duration-150 ease-out'}
            />
          </svg>

          {/* Inner subtle ambient halo */}
          <div
            aria-hidden="true"
            className={`absolute inset-3 rounded-full border border-cyan-400/15 bg-slate-900/50 backdrop-blur-sm ${
              reducedMotion ? '' : 'np-preloader-halo'
            }`}
          />

          <BrandMark size={54} tone="dark" className="relative z-10 drop-shadow-[0_0_18px_rgba(6,182,212,0.28)]" />
        </div>

        {/* Brand Title Lockup */}
        <div className="mt-6 flex flex-col items-center">
          <div className="flex items-baseline gap-1.5 text-lg font-extrabold tracking-[0.14em] uppercase sm:text-xl">
            <span className="text-white">NETPROTOCOL</span>
            <span className="text-cyan-400">EXPLORER</span>
          </div>
          <span className="mt-1 text-[11px] font-semibold tracking-[0.26em] text-slate-400 uppercase">
            Pro Security &amp; Protocol Lab
          </span>
        </div>

        {/* Horizontal Progress Bar */}
        <div className="mt-7 w-full max-w-xs sm:max-w-sm">
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={displayProgress}
            aria-label="Application loading progress"
            className="relative h-2 w-full overflow-hidden rounded-full border border-slate-800 bg-slate-900/95 shadow-inner"
          >
            <div
              className={`h-full rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-emerald-400 ${
                reducedMotion ? '' : 'transition-[width] duration-150 ease-out'
              }`}
              style={{ width: `${displayProgress}%` }}
            />
            {!reducedMotion && displayProgress < 100 && (
              <div
                aria-hidden="true"
                className="np-preloader-beam pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/30 to-transparent"
              />
            )}
          </div>

          {/* Animated Status Text + Numeric Percentage */}
          <div className="mt-3 flex items-center justify-between gap-3 text-xs">
            <div className="flex min-w-0 items-center gap-2">
              <span
                aria-hidden="true"
                className={`h-2 w-2 shrink-0 rounded-full ${
                  displayProgress >= 100
                    ? 'bg-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.75)]'
                    : `bg-cyan-400 ${reducedMotion ? '' : 'animate-pulse'}`
                }`}
              />
              <span className="truncate font-mono text-[11px] font-semibold tracking-[0.16em] text-slate-200 uppercase sm:text-xs">
                {statusText}
              </span>
            </div>
            <span className="shrink-0 font-mono text-xs font-bold tabular-nums text-cyan-300 sm:text-sm">
              {displayProgress}%
            </span>
          </div>
        </div>

        {/* Graceful Slow-Network / Offline / Error Notices */}
        {(isOffline || bootErrorNotice) && (
          <div className="mt-5 inline-flex max-w-full items-center gap-2 rounded-full border border-amber-500/35 bg-amber-500/10 px-3.5 py-1.5 text-[11px] font-medium text-amber-200">
            {isOffline ? (
              <>
                <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
                <span>Offline network detected — entering limited workspace</span>
              </>
            ) : (
              <>
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
                <span>{bootErrorNotice}</span>
              </>
            )}
          </div>
        )}

        {isSlow && !isExiting && displayProgress < 100 && (
          <div className="mt-4 flex flex-col items-center gap-2">
            <p className="text-xs text-slate-400">
              Connection is taking longer than expected. Finalizing startup safely...
            </p>
            <button
              type="button"
              onClick={() => setDismissed(true)}
              className="rounded-lg border border-slate-700 bg-slate-900/90 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-cyan-500/50 hover:text-cyan-300 focus:outline-none focus:ring-2 focus:ring-cyan-500/60"
            >
              Continue to Workspace
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
