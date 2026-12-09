import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Mail, User, UserPlus } from 'lucide-react';
import { useAuth, useToast } from '../../context/hooks';
import { useRetryCooldown } from '../../hooks/useRetryCooldown';
import GoogleLoginButton from './GoogleLoginButton';
import PasswordInput from './PasswordInput';
import AuthFeedback from './AuthFeedback';

function evaluatePasswordStrength(password) {
  const checks = [
    { label: '8+ chars', pass: password.length >= 8 },
    { label: 'Uppercase', pass: /[A-Z]/.test(password) },
    { label: 'Lowercase', pass: /[a-z]/.test(password) },
    { label: 'Number', pass: /\d/.test(password) },
    { label: 'Symbol', pass: /[^A-Za-z0-9]/.test(password) },
  ];
  const score = checks.filter((c) => c.pass).length;
  const label = score >= 5 ? 'Strong' : score >= 3 ? 'Medium' : 'Weak';
  return { checks, score, label };
}

export default function RegisterForm({ onSwitchMode, isActive = true }) {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    confirm_password: '',
    terms_accepted: false,
  });
  const [errors, setErrors] = useState({});
  const [rateLimitError, setRateLimitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { secondsLeft, triggerCooldown, formatCooldown, isLimited } = useRetryCooldown(0);

  const strength = useMemo(() => evaluatePasswordStrength(form.password), [form.password]);

  const updateField = (key, val) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const validate = () => {
    const next = {};
    if (form.full_name.trim().length < 2) {
      next.full_name = 'Full name must be at least 2 characters.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      next.email = 'Please enter a valid email address.';
    }
    if (form.password.length < 8) {
      next.password = 'Minimum 8 characters required.';
    } else if (!/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) {
      next.password = 'Include at least one letter and one number.';
    }
    if (form.password !== form.confirm_password) {
      next.confirm_password = 'Passwords do not match.';
    }
    if (!form.terms_accepted) {
      next.terms_accepted = 'Please accept the Terms and Conditions.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting || isLimited || !validate()) return;

    setRateLimitError('');
    setSubmitting(true);
    try {
      const data = await register({
        full_name: form.full_name.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
        confirm_password: form.confirm_password,
        terms_accepted: form.terms_accepted,
      });

      if (data?.email_verification_required) {
        toast.success('Verification code issued! Verify your email OTP to activate your account.');
        navigate('/verify-email', {
          state: {
            email: data?.email || form.email.trim().toLowerCase(),
            autoSent: true,
            mailSent: Boolean(data?.mail_delivery?.sent),
          },
        });
      } else {
        toast.success('Registration complete! Welcome to NETPROTOCOL EXPLORER.');
        navigate('/dashboard', { replace: true });
      }
    } catch (err) {
      if (err.status === 429) {
        triggerCooldown(err.retryAfter || 60);
        setRateLimitError(err.message || 'Too many registration attempts. Please try again later.');
      }
      if (err.errors?.pending_verification) {
        toast.info(err.message || 'Verification is already pending for this email.');
        navigate('/verify-email', {
          state: {
            email: form.email.trim().toLowerCase(),
            autoSent: false,
            mailSent: false,
          },
        });
        return;
      }
      toast.error(err.message || 'Registration failed.');
      if (err.errors) {
        const mapped = {};
        Object.entries(err.errors).forEach(([k, v]) => {
          mapped[k] = Array.isArray(v) ? v[0] : v;
        });
        setErrors(mapped);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      aria-hidden={!isActive}
      className="w-full max-w-[460px] rounded-3xl border border-slate-100 bg-white p-5 text-slate-900 shadow-[0_20px_50px_-14px_rgba(15,23,42,0.16)] sm:p-6"
    >
      <div className="mb-3.5 text-center sm:text-left">
        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
          Create Your Account
        </h1>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          Join NETPROTOCOL EXPLORER PRO and explore networking, blockchain, programming and technology.
        </p>
      </div>

      <GoogleLoginButton
        variant="auth"
        compact
        label="Sign up with Google"
        disabled={!isActive || submitting}
      />

      <div className="relative my-3 flex items-center">
        <div className="flex-grow border-t border-slate-200" />
        <span className="mx-3 shrink-0 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          or register with email
        </span>
        <div className="flex-grow border-t border-slate-200" />
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-2.5">
        {isLimited && (
          <AuthFeedback
            tone="error"
            title="Rate limit reached"
            message={`${rateLimitError} Retry in ${formatCooldown(secondsLeft)}.`}
          />
        )}
        <div>
          <label htmlFor="reg-full_name" className="block text-xs font-medium text-slate-700">
            Full Name
          </label>
          <div className="relative mt-1">
            <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
              <User className="h-4 w-4" />
            </span>
            <input
              id="reg-full_name"
              type="text"
              autoComplete="name"
              value={form.full_name}
              disabled={!isActive || submitting}
              onChange={(e) => updateField('full_name', e.target.value)}
              placeholder="Alex Rivera"
              className={`w-full rounded-xl border bg-slate-100/90 py-2 pl-10 pr-3.5 text-xs text-slate-900 placeholder:text-slate-400 transition-all focus:bg-white focus:outline-none focus:ring-2 sm:text-sm ${
                errors.full_name
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                  : 'border-slate-200 focus:border-[#4EA685] focus:ring-[#4EA685]/25'
              } disabled:cursor-not-allowed disabled:opacity-60`}
            />
          </div>
          {errors.full_name && <p className="mt-0.5 text-[11px] text-rose-500">{errors.full_name}</p>}
        </div>

        <div>
          <label htmlFor="reg-email" className="block text-xs font-medium text-slate-700">
            Email Address
          </label>
          <div className="relative mt-1">
            <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
              <Mail className="h-4 w-4" />
            </span>
            <input
              id="reg-email"
              type="email"
              autoComplete="email"
              value={form.email}
              disabled={!isActive || submitting}
              onChange={(e) => updateField('email', e.target.value)}
              placeholder="alex@example.com"
              className={`w-full rounded-xl border bg-slate-100/90 py-2 pl-10 pr-3.5 text-xs text-slate-900 placeholder:text-slate-400 transition-all focus:bg-white focus:outline-none focus:ring-2 sm:text-sm ${
                errors.email
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                  : 'border-slate-200 focus:border-[#4EA685] focus:ring-[#4EA685]/25'
              } disabled:cursor-not-allowed disabled:opacity-60`}
            />
          </div>
          {errors.email && <p className="mt-0.5 text-[11px] text-rose-500">{errors.email}</p>}
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <PasswordInput
            id="reg-password"
            label="Password"
            variant="auth"
            compact
            value={form.password}
            disabled={!isActive || submitting}
            onChange={(e) => updateField('password', e.target.value)}
            placeholder="Min 8 chars"
            autoComplete="new-password"
            error={errors.password || ''}
          />
          <PasswordInput
            id="reg-confirm_password"
            label="Confirm Password"
            variant="auth"
            compact
            value={form.confirm_password}
            disabled={!isActive || submitting}
            onChange={(e) => updateField('confirm_password', e.target.value)}
            placeholder="Re-enter password"
            autoComplete="new-password"
            error={errors.confirm_password || ''}
          />
        </div>

        {form.password.length > 0 && (
          <div className="space-y-1 rounded-xl bg-slate-50 px-2.5 py-1.5">
            <div className="flex items-center gap-1.5">
              <div className="flex flex-1 gap-1">
                {[1, 2, 3, 4, 5].map((bar) => (
                  <span
                    key={bar}
                    className={`h-1 flex-1 rounded-full transition-colors ${
                      strength.score >= bar
                        ? strength.score >= 4
                          ? 'bg-[#4EA685]'
                          : strength.score >= 3
                            ? 'bg-amber-500'
                            : 'bg-rose-500'
                        : 'bg-slate-200'
                    }`}
                  />
                ))}
              </div>
              <span className="text-[10px] font-semibold text-slate-600">{strength.label}</span>
            </div>
            <div className="flex flex-wrap gap-x-2.5 gap-y-0.5 text-[10px] text-slate-500">
              {strength.checks.map((c) => (
                <span
                  key={c.label}
                  className={`inline-flex items-center gap-0.5 ${c.pass ? 'font-medium text-[#2d8a68]' : ''}`}
                >
                  <Check className="h-2.5 w-2.5" />
                  {c.label}
                </span>
              ))}
            </div>
          </div>
        )}

        <div>
          <label className="flex cursor-pointer items-start gap-2 text-[11px] leading-snug text-slate-600">
            <input
              type="checkbox"
              checked={form.terms_accepted}
              disabled={!isActive || submitting}
              onChange={(e) => updateField('terms_accepted', e.target.checked)}
              className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-[#4EA685] focus:ring-[#4EA685]"
            />
            <span>
              I accept the NETPROTOCOL EXPLORER PRO Terms of Service and Privacy Policy.
            </span>
          </label>
          {errors.terms_accepted && (
            <p className="mt-0.5 text-[11px] text-rose-500">{errors.terms_accepted}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={!isActive || submitting || isLimited}
          className="np-auth-btn-primary flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          <UserPlus className="h-4 w-4" />
          <span>
            {isLimited
              ? `Try again in ${formatCooldown(secondsLeft)}`
              : submitting
                ? 'Sending verification code...'
                : 'Create Account'}
          </span>
        </button>
      </form>

      <p className="mt-3.5 text-center text-xs text-slate-600">
        Already have an account?{' '}
        <button
          type="button"
          tabIndex={isActive ? 0 : -1}
          onClick={() => onSwitchMode('login')}
          className="font-bold text-[#2d8a68] hover:text-[#4EA685] hover:underline"
        >
          Sign in here
        </button>
      </p>
    </div>
  );
}
