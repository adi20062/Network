import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, MailPlus } from 'lucide-react';
import { authApi } from '../../services/authApi';
import { useToast } from '../../context/hooks';
import BrandLogo from '../../components/brand/BrandLogo';

export default function ResendVerificationPage() {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await authApi.resendVerification(email.trim());
      setResult(res.data || {});
      toast.success(res.message || 'Verification request processed.');
    } catch (err) {
      toast.error(err.message || 'Unable to resend verification token.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-primary)] px-4 py-12">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col items-center text-center">
          <BrandLogo variant="compact" size="md" />
          <div className="mt-4 flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-600/15 text-cyan-500">
            <MailPlus className="h-5 w-5" />
          </div>
          <h1 className="mt-3 text-xl font-bold text-slate-900 dark:text-slate-100">
            Resend Email Verification
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Request a fresh single-use verification link for your account
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="rv-email" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Account Email Address
            </label>
            <input
              id="rv-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-cyan-500 disabled:opacity-60"
          >
            {submitting ? 'Generating token...' : 'Send Verification Link'}
          </button>
        </form>

        {result && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-800 dark:text-emerald-200">
            {result.dev_verification_token ? (
              <div className="space-y-2">
                <p className="font-semibold">
                  SMTP mail delivery is not configured in local mode. Use your generated verification token:
                </p>
                <code className="block break-all rounded bg-slate-950 p-2 text-emerald-300">
                  {result.dev_verification_token}
                </code>
                <Link
                  to={`/verify-email?token=${encodeURIComponent(result.dev_verification_token)}`}
                  className="inline-block font-semibold text-cyan-600 underline dark:text-cyan-400"
                >
                  Verify Email Now &rarr;
                </Link>
              </div>
            ) : (
              <p>If an unverified account matches that address, a verification email has been queued.</p>
            )}
          </div>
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
