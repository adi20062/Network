import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, LogIn, Mail } from 'lucide-react';
import { useAuth, useToast } from '../../context/hooks';
import { useRetryCooldown } from '../../hooks/useRetryCooldown';
import BrandLogo from '../brand/BrandLogo';
import GoogleLoginButton from './GoogleLoginButton';
import PasswordInput from './PasswordInput';
import AuthFeedback from './AuthFeedback';

export default function LoginForm({ onSwitchMode, isActive = true }) {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/dashboard';

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [errors, setErrors] = useState({});
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState('');
  const [rateLimitError, setRateLimitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { secondsLeft, triggerCooldown, formatCooldown, isLimited } = useRetryCooldown(0);

  const validate = () => {
    const next = {};
    if (!identifier.trim()) next.identifier = 'Email address or username is required.';
    if (!password) next.password = 'Password is required.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting || isLimited || !validate()) return;

    setRateLimitError('');
    setSubmitting(true);
    try {
      const result = await login({
        identifier: identifier.trim(),
        password,
        remember_me: rememberMe,
      });

      if (result?.requires_2fa) {
        toast.info('Two-factor authentication code required.');
        navigate('/2fa-verify', { state: { from }, replace: true });
        return;
      }

      toast.success(`Welcome back, ${result?.user?.full_name || 'Learner'}!`);
      navigate(from, { replace: true });
    } catch (err) {
      if (err.status === 429) {
        triggerCooldown(err.retryAfter || 60);
        setRateLimitError(err.message || 'Too many login attempts. Please wait before trying again.');
      }
      toast.error(err.message || 'Sign in failed.');
      const meta = err.errors || err.data;
      if (meta?.verification_required) {
        setPendingVerificationEmail(meta.email || identifier.trim());
      } else {
        setPendingVerificationEmail('');
        if (err.errors) setErrors(err.errors);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      aria-hidden={!isActive}
      className="w-full max-w-[430px] rounded-3xl border border-slate-100 bg-white p-6 text-slate-900 shadow-[0_20px_50px_-14px_rgba(15,23,42,0.16)] sm:p-8"
    >
      <div className="mb-5 flex flex-col items-center text-center sm:items-start sm:text-left">
        <div className="rounded-xl bg-slate-900 px-3 py-1.5 shadow-xs">
          <BrandLogo variant="compact" size="sm" />
        </div>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
          Sign In
        </h1>
        <p className="mt-1 text-xs leading-relaxed text-slate-500 sm:text-sm">
          Access interactive networking labs, protocol simulators, and assessments
        </p>
      </div>

      {isLimited && (
        <div className="mb-4">
          <AuthFeedback
            tone="error"
            title="Too many login attempts"
            message={`${rateLimitError} Retry available in ${formatCooldown(secondsLeft)}.`}
          />
        </div>
      )}

      {pendingVerificationEmail && (
        <div className="mb-4">
          <AuthFeedback
            tone="warning"
            title="Email verification required"
            message={`Complete 6-digit OTP verification for ${pendingVerificationEmail} before signing in.`}
          >
            <button
              type="button"
              onClick={() =>
                navigate('/verify-email', { state: { email: pendingVerificationEmail } })
              }
              className="mt-1 inline-flex items-center gap-1 font-semibold text-amber-900 underline hover:text-amber-700"
            >
              Verify Email Now <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </AuthFeedback>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label htmlFor="login-email" className="block text-sm font-medium text-slate-700">
            Email Address
          </label>
          <div className="relative mt-1">
            <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
              <Mail className="h-4 w-4" />
            </span>
            <input
              id="login-email"
              type="email"
              autoComplete="username"
              value={identifier}
              disabled={!isActive || submitting}
              onChange={(e) => {
                setIdentifier(e.target.value);
                setErrors((prev) => ({ ...prev, identifier: undefined }));
              }}
              placeholder="you@example.com"
              className={`w-full rounded-xl border bg-slate-100/90 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-all focus:bg-white focus:outline-none focus:ring-2 ${
                errors.identifier
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                  : 'border-slate-200 focus:border-[#4EA685] focus:ring-[#4EA685]/25'
              } disabled:cursor-not-allowed disabled:opacity-60`}
            />
          </div>
          {errors.identifier && <p className="mt-1 text-xs text-rose-500">{errors.identifier}</p>}
        </div>

        <PasswordInput
          id="login-password"
          label="Password"
          variant="auth"
          value={password}
          disabled={!isActive || submitting}
          onChange={(e) => {
            setPassword(e.target.value);
            setErrors((prev) => ({ ...prev, password: undefined }));
          }}
          placeholder="Enter your password"
          autoComplete="current-password"
          error={errors.password || ''}
        />

        <div className="flex items-center justify-between text-xs sm:text-sm">
          <label className="inline-flex cursor-pointer items-center gap-2 text-slate-600">
            <input
              type="checkbox"
              checked={rememberMe}
              disabled={!isActive || submitting}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-[#4EA685] focus:ring-[#4EA685]"
            />
            <span>Remember me</span>
          </label>
          <Link
            to="/forgot-password"
            tabIndex={isActive ? 0 : -1}
            className="font-semibold text-[#2d8a68] hover:text-[#4EA685] hover:underline"
          >
            Forgot password?
          </Link>
        </div>

        <button
          type="submit"
          disabled={!isActive || submitting || isLimited}
          className="np-auth-btn-primary flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          <LogIn className="h-4 w-4" />
          <span>
            {isLimited
              ? `Try again in ${formatCooldown(secondsLeft)}`
              : submitting
                ? 'Signing in...'
                : 'Sign In'}
          </span>
        </button>
      </form>

      <div className="relative my-4 flex items-center">
        <div className="flex-grow border-t border-slate-200" />
        <span className="mx-3 shrink-0 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          or
        </span>
        <div className="flex-grow border-t border-slate-200" />
      </div>

      <GoogleLoginButton variant="auth" label="Continue with Google" disabled={!isActive || submitting} />

      <p className="mt-5 text-center text-xs text-slate-600 sm:text-sm">
        Don&apos;t have an account?{' '}
        <button
          type="button"
          tabIndex={isActive ? 0 : -1}
          onClick={() => onSwitchMode('register')}
          className="font-bold text-[#2d8a68] hover:text-[#4EA685] hover:underline"
        >
          Sign up here
        </button>
      </p>
    </div>
  );
}
