import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Key, ShieldCheck } from 'lucide-react';
import { authApi } from '../../services/authApi';
import { useToast } from '../../context/hooks';
import AuthLayout from '../../components/auth/AuthLayout';
import AuthFeedback from '../../components/auth/AuthFeedback';
import PasswordInput from '../../components/auth/PasswordInput';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [token, setToken] = useState(searchParams.get('token') || '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    if (!token.trim()) {
      setErrorMessage('Reset token is required.');
      return;
    }
    if (password.length < 8) {
      setErrorMessage('New password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authApi.resetPassword({ token: token.trim(), password });
      toast.success(res.message);
      navigate('/login');
    } catch (err) {
      setErrorMessage(err.message || 'Password reset failed.');
      toast.error(err.message || 'Password reset failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      badgeText="PASSWORD RESET"
      panelTitle="Reset Password"
      panelDescription="Create a strong new password to protect your NETPROTOCOL EXPLORER PRO learning account."
    >
      <div className="space-y-5">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#4EA685]/15 text-[#2d8a68]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Set New Password
            </h1>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-500 sm:text-sm">
              Enter your reset token and choose a new password
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="rp-token" className="block text-sm font-medium text-slate-700">
              Reset Token
            </label>
            <div className="relative mt-1">
              <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                <Key className="h-4 w-4" />
              </span>
              <input
                id="rp-token"
                type="text"
                value={token}
                onChange={(e) => {
                  setToken(e.target.value);
                  if (errorMessage) setErrorMessage('');
                }}
                placeholder="Paste reset token"
                className="w-full rounded-xl border border-slate-200 bg-slate-100/90 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#4EA685] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4EA685]/25"
              />
            </div>
          </div>

          <PasswordInput
            id="rp-pass"
            label="New Password"
            variant="auth"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (errorMessage) setErrorMessage('');
            }}
            placeholder="Minimum 8 characters"
            autoComplete="new-password"
          />

          <PasswordInput
            id="rp-confirm"
            label="Confirm New Password"
            variant="auth"
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              if (errorMessage) setErrorMessage('');
            }}
            placeholder="Confirm new password"
            autoComplete="new-password"
          />

          {errorMessage && <AuthFeedback tone="error" message={errorMessage} />}

          <button
            type="submit"
            disabled={submitting}
            className="np-auth-btn-primary w-full rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Updating password...' : 'Update Password'}
          </button>
        </form>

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
