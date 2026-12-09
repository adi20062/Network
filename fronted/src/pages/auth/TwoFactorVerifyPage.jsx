import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, KeyRound, ShieldCheck } from 'lucide-react';
import { useAuth, useToast } from '../../context/hooks';
import BrandLogo from '../../components/brand/BrandLogo';

export default function TwoFactorVerifyPage() {
  const { verifyTwoFactorLogin } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from || '/dashboard';

  const [mode, setMode] = useState('totp');
  const [code, setCode] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const payload = mode === 'totp' ? { code: code.trim() } : { recovery_code: recoveryCode.trim() };

    if (mode === 'totp' && !/^\d{6}$/.test(code.trim())) {
      toast.error('Please enter the 6-digit code from your authenticator app.');
      return;
    }
    if (mode === 'recovery' && !recoveryCode.trim()) {
      toast.error('Please enter one of your saved recovery codes.');
      return;
    }

    setSubmitting(true);
    try {
      const user = await verifyTwoFactorLogin(payload);
      toast.success(`Authenticated as ${user?.full_name || 'Learner'}.`);
      navigate(from, { replace: true });
    } catch (err) {
      toast.error(err.message || 'Verification failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-primary)] px-4 py-12">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col items-center text-center">
          <BrandLogo variant="compact" size="md" />
          <div className="mt-4 flex h-12 w-12 items-center justify-center rounded-xl bg-cyan-600/15 text-cyan-500">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="mt-3 text-xl font-bold text-slate-900 dark:text-slate-100">
            Two-Factor Authentication
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Verify your identity to unlock this session
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-100 p-1 text-xs font-medium dark:bg-slate-950">
          <button
            type="button"
            onClick={() => setMode('totp')}
            className={`rounded-md py-2 transition-colors ${
              mode === 'totp'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                : 'text-slate-500'
            }`}
          >
            Authenticator Code
          </button>
          <button
            type="button"
            onClick={() => setMode('recovery')}
            className={`rounded-md py-2 transition-colors ${
              mode === 'recovery'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                : 'text-slate-500'
            }`}
          >
            Backup Recovery Code
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'totp' ? (
            <div>
              <label htmlFor="totp-code" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                6-Digit TOTP Code
              </label>
              <input
                id="totp-code"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-center font-mono text-lg tracking-[0.35em] text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          ) : (
            <div>
              <label htmlFor="recovery-code" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Single-Use Recovery Code
              </label>
              <input
                id="recovery-code"
                type="text"
                value={recoveryCode}
                onChange={(e) => setRecoveryCode(e.target.value.toUpperCase())}
                placeholder="ABCD-EF12"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-center font-mono text-sm tracking-widest text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-cyan-500 disabled:opacity-60"
          >
            <KeyRound className="h-4 w-4" />
            {submitting ? 'Verifying...' : 'Verify & Continue'}
          </button>
        </form>

        <div className="flex items-center justify-between text-xs">
          <Link to="/login" className="inline-flex items-center gap-1 text-slate-500 hover:underline">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Sign In
          </Link>
          <Link to="/account-recovery" className="text-cyan-600 hover:underline dark:text-cyan-400">
            Lost authenticator device?
          </Link>
        </div>
      </div>
    </div>
  );
}
