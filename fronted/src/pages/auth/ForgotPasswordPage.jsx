import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, KeyRound, Mail } from 'lucide-react';
import { authApi } from '../../services/authApi';
import { useToast } from '../../context/hooks';
import { useRetryCooldown } from '../../hooks/useRetryCooldown';
import AuthLayout from '../../components/auth/AuthLayout';
import AuthFeedback from '../../components/auth/AuthFeedback';

export default function ForgotPasswordPage() {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [result, setResult] = useState(null);
  const { secondsLeft, triggerCooldown, formatCooldown, isLimited } = useRetryCooldown(0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting || isLimited) return;
    setErrorMessage('');
    if (!email.trim()) {
      setErrorMessage('Please enter your email address.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authApi.forgotPassword(email.trim());
      setResult(res.data || {});
      toast.success(res.message);
    } catch (err) {
      if (err.status === 429) {
        triggerCooldown(err.retryAfter || 60);
      }
      setErrorMessage(err.message || 'Unable to process reset request.');
      toast.error(err.message || 'Unable to process reset request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      badgeText="PASSWORD RECOVERY"
      panelTitle="Forgot Password?"
      panelDescription="Enter your registered account email to securely issue a single-use password reset token."
    >
      <div className="space-y-5">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#4EA685]/15 text-[#2d8a68]">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Forgot Password
            </h1>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-500 sm:text-sm">
              Enter your email address to receive password reset instructions
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="fp-email" className="block text-sm font-medium text-slate-700">
              Email Address
            </label>
            <div className="relative mt-1">
              <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                <Mail className="h-4 w-4" />
              </span>
              <input
                id="fp-email"
                type="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errorMessage) setErrorMessage('');
                }}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-slate-200 bg-slate-100/90 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#4EA685] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4EA685]/25"
              />
            </div>
          </div>

          {errorMessage && (
            <AuthFeedback
              tone="error"
              message={isLimited ? `${errorMessage} Retry in ${formatCooldown(secondsLeft)}.` : errorMessage}
            />
          )}

          <button
            type="submit"
            disabled={submitting || isLimited}
            className="np-auth-btn-primary w-full rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLimited
              ? `Try again in ${formatCooldown(secondsLeft)}`
              : submitting
                ? 'Generating reset token...'
                : 'Send Reset Instructions'}
          </button>
        </form>

        {result && (
          <AuthFeedback tone="success" title="Reset request processed">
            {result.dev_reset_token ? (
              <div className="mt-1 space-y-2">
                <p>Local dev reset token (SMTP disabled):</p>
                <code className="block break-all rounded-lg bg-slate-900 p-2 text-emerald-300">
                  {result.dev_reset_token}
                </code>
                <Link
                  to={`/reset-password?token=${encodeURIComponent(result.dev_reset_token)}`}
                  className="inline-block font-semibold text-[#2d8a68] underline"
                >
                  Continue to Reset Password &rarr;
                </Link>
              </div>
            ) : (
              <p>Check your inbox for password reset instructions.</p>
            )}
          </AuthFeedback>
        )}

        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#2d8a68] sm:text-sm"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Sign In
        </Link>
      </div>
    </AuthLayout>
  );
}
