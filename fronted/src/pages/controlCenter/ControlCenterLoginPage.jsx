import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LockKeyhole, LogIn, ShieldAlert } from 'lucide-react';
import { useAdminAuth } from '../../context/adminAuthHook';
import { useToast } from '../../context/hooks';
import { controlCenterApi } from '../../services/controlCenterApi';
import PasswordInput from '../../components/auth/PasswordInput';
import BrandLogo from '../../components/brand/BrandLogo';

export default function ControlCenterLoginPage({ basePath = '/control-center' }) {
  const { login } = useAdminAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!identifier.trim() || !password) {
      setErrorMsg('Administrator email/username and password are required.');
      return;
    }
    setSubmitting(true);
    try {
      const admin = await login({ identifier: identifier.trim(), password });
      toast.success(`Authenticated as ${admin?.full_name || 'Administrator'}`);
      navigate(`${basePath}/dashboard`, { replace: true });
    } catch (err) {
      setErrorMsg(err.message || 'Invalid administrator credentials.');
      toast.error(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgot = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = await controlCenterApi.forgotPassword(forgotEmail.trim());
      toast.success(res.message);
      setForgotMode(false);
    } catch (err) {
      setErrorMsg(err.message || 'Unable to process request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-12 text-slate-100 np-bg-grid">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-slate-800 bg-slate-900/95 p-8 shadow-2xl">
        <div className="flex flex-col items-center text-center">
          <BrandLogo variant="compact" size="md" />
          <span className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-indigo-300">
            <LockKeyhole className="h-3.5 w-3.5" />
            Isolated Control Center
          </span>
          <h1 className="mt-3 text-xl font-bold text-white">
            {forgotMode ? 'Administrator Password Reset' : 'Administrator Sign In'}
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Authorized platform administrators only. All access attempts are audited.
          </p>
        </div>

        {errorMsg && (
          <div className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {forgotMode ? (
          <form onSubmit={handleForgot} className="space-y-4">
            <div>
              <label htmlFor="cc-forgot-email" className="block text-xs font-medium text-slate-300">
                Administrator Email
              </label>
              <input
                id="cc-forgot-email"
                type="email"
                required
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
                placeholder="admin@domain.com"
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
            >
              {submitting ? 'Sending...' : 'Request Reset Link'}
            </button>
            <button
              type="button"
              onClick={() => setForgotMode(false)}
              className="w-full text-center text-xs text-slate-400 hover:text-white"
            >
              Back to Administrator Sign In
            </button>
          </form>
        ) : (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="cc-ident" className="block text-sm font-medium text-slate-300">
                Email or Username
              </label>
              <input
                id="cc-ident"
                type="text"
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="superadmin"
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <PasswordInput
              id="cc-pass"
              label="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Administrator password"
              disabled={submitting}
            />

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setForgotMode(true)}
                className="text-xs font-medium text-indigo-400 hover:underline"
              >
                Forgot password?
              </button>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" />
              {submitting ? 'Authenticating...' : 'Sign In to Control Center'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
