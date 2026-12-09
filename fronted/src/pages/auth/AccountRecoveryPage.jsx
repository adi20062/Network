import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, LifeBuoy, ShieldCheck } from 'lucide-react';
import { authApi } from '../../services/authApi';
import { useToast } from '../../context/hooks';
import BrandLogo from '../../components/brand/BrandLogo';

export default function AccountRecoveryPage() {
  const toast = useToast();
  const navigate = useNavigate();

  const [step, setStep] = useState('request');
  const [identifier, setIdentifier] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [devToken, setDevToken] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleRequest = async (e) => {
    e.preventDefault();
    if (!identifier.trim()) {
      toast.error('Enter your email or username.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await authApi.requestAccountRecovery(identifier.trim());
      toast.success(res.message);
      if (res.data?.dev_recovery_token) {
        setDevToken(res.data.dev_recovery_token);
        setToken(res.data.dev_recovery_token);
      }
      setStep('confirm');
    } catch (err) {
      toast.error(err.message || 'Recovery request failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirm = async (e) => {
    e.preventDefault();
    if (!token.trim()) {
      toast.error('Recovery token is required.');
      return;
    }
    if (newPassword.length < 8) {
      toast.error('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authApi.confirmAccountRecovery({
        token: token.trim(),
        new_password: newPassword,
      });
      toast.success(res.message);
      navigate('/login');
    } catch (err) {
      toast.error(err.message || 'Unable to confirm recovery.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-primary)] px-4 py-12">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col items-center text-center">
          <BrandLogo variant="compact" size="md" />
          <div className="mt-4 flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/15 text-amber-500">
            <LifeBuoy className="h-5 w-5" />
          </div>
          <h1 className="mt-3 text-xl font-bold text-slate-900 dark:text-slate-100">
            Account Recovery
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Recover locked accounts, clear 2FA lockouts, and set a fresh password
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-100 p-1 text-xs font-medium dark:bg-slate-950">
          <button
            type="button"
            onClick={() => setStep('request')}
            className={`rounded-md py-2 ${
              step === 'request' ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white' : 'text-slate-500'
            }`}
          >
            1. Request Token
          </button>
          <button
            type="button"
            onClick={() => setStep('confirm')}
            className={`rounded-md py-2 ${
              step === 'confirm' ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white' : 'text-slate-500'
            }`}
          >
            2. Confirm &amp; Unlock
          </button>
        </div>

        {step === 'request' ? (
          <form onSubmit={handleRequest} className="space-y-4">
            <div>
              <label htmlFor="rec-id" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Email or Username
              </label>
              <input
                id="rec-id"
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="you@example.com or username"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-cyan-500 disabled:opacity-60"
            >
              {submitting ? 'Processing...' : 'Start Account Recovery'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleConfirm} className="space-y-4">
            {devToken && (
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
                <p className="font-semibold">Local Dev Recovery Token (SMTP disabled):</p>
                <code className="mt-1 block break-all rounded bg-slate-950 p-2 text-emerald-300">{devToken}</code>
              </div>
            )}

            <div>
              <label htmlFor="rec-token" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Recovery Token
              </label>
              <input
                id="rec-token"
                type="text"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste recovery token"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label htmlFor="rec-pass" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                New Password
              </label>
              <input
                id="rec-pass"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label htmlFor="rec-confirm" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Confirm New Password
              </label>
              <input
                id="rec-confirm"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
            >
              <ShieldCheck className="h-4 w-4" />
              {submitting ? 'Recovering...' : 'Complete Recovery & Unlock Account'}
            </button>
          </form>
        )}

        <Link
          to="/login"
          className="flex items-center justify-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Sign In
        </Link>
      </div>
    </div>
  );
}
