import { useEffect, useState } from 'react';
import { authApi } from '../../services/authApi';
import { SkeletonButton } from '../ui/Skeleton';

export default function GoogleLoginButton({
  label = 'Continue with Google',
  disabled = false,
  variant = 'default',
  compact = false,
}) {
  const [statusLoading, setStatusLoading] = useState(true);
  const [configured, setConfigured] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    authApi
      .googleStatus()
      .then((res) => {
        if (!active) return;
        setConfigured(Boolean(res.data?.google_enabled ?? res.data?.configured));
      })
      .catch(() => {
        if (!active) return;
        setConfigured(false);
      })
      .finally(() => {
        if (active) setStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleClick = () => {
    if (!configured) {
      setNotice(
        'Google OAuth is not configured on the server yet. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in backend/.env.'
      );
      return;
    }
    setRedirecting(true);
    window.location.assign(authApi.googleAuthUrl());
  };

  const isAuth = variant === 'auth';

  if (statusLoading) {
    return <SkeletonButton fullWidth className="h-[42px]" />;
  }

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        disabled={disabled || statusLoading || redirecting}
        onClick={handleClick}
        className={
          isAuth
            ? `flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 ${
                compact ? 'py-2 text-xs sm:text-sm' : 'py-2.5 text-sm'
              } font-semibold text-slate-700 shadow-xs transition-all hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60`
            : 'flex w-full items-center justify-center gap-3 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-xs transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:bg-slate-800/80'
        }
      >
        <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
          />
          <path
            fill="#FBBC05"
            d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
          />
        </svg>
        <span>{redirecting ? 'Redirecting to Google...' : label}</span>
      </button>

      {notice && (
        <p
          className={`rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800 ${
            isAuth ? '' : 'dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300'
          }`}
        >
          {notice}
        </p>
      )}
    </div>
  );
}
