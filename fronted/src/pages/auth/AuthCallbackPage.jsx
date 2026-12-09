import { useEffect, useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft } from 'lucide-react';
import AuthLayout from '../../components/auth/AuthLayout';
import { SkeletonAvatar, SkeletonText, SkeletonTitle } from '../../components/ui/Skeleton';
import { useAuth, useToast } from '../../context/hooks';

const ERROR_MESSAGES = {
  access_denied: 'Google sign-in was cancelled before granting permission.',
  oauth_not_configured: 'Google OAuth is not configured on the server yet.',
  invalid_state: 'Security state validation failed or expired. Please try signing in again.',
  missing_code: 'Google did not return an authorization code.',
  email_unverified: 'Your Google account email address is not verified.',
  account_conflict:
    'This email is already linked to another Google identity. Please sign in with your password or contact support.',
  account_disabled: 'Your account is currently suspended or locked. Contact an administrator.',
  google_auth_failed: 'Unable to complete Google sign-in right now. Please try again.',
};

export default function AuthCallbackPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { refreshUser } = useAuth();
  const toast = useToast();

  const status = searchParams.get('status');
  const errorCode = searchParams.get('error');

  const errorMessage = useMemo(() => {
    if (!errorCode) return '';
    return ERROR_MESSAGES[errorCode] || errorCode;
  }, [errorCode]);

  useEffect(() => {
    if (status !== 'success') return;
    let active = true;
    refreshUser()
      .then((user) => {
        if (!active) return;
        if (user) {
          toast.success(`Signed in as ${user.full_name || user.email}`);
          navigate('/dashboard', { replace: true });
        } else {
          navigate('/login', { replace: true });
        }
      })
      .catch(() => {
        if (active) navigate('/login', { replace: true });
      });
    return () => {
      active = false;
    };
  }, [status, refreshUser, toast, navigate]);

  return (
    <AuthLayout
      badgeText="GOOGLE OAUTH 2.0"
      panelTitle={status === 'success' && !errorCode ? 'Completing Sign-In' : 'Google Sign-In'}
      panelDescription="Verifying your Google identity token and establishing a secure encrypted session."
    >
      {status === 'success' && !errorCode ? (
        <div role="status" aria-busy="true" className="space-y-4 py-2">
          <div className="flex items-center gap-3">
            <SkeletonAvatar size="lg" />
            <div className="flex-1 space-y-2">
              <SkeletonTitle className="h-5 w-44" />
              <SkeletonText lines={2} />
            </div>
          </div>
          <p className="text-xs font-medium text-slate-600">
            Establishing your secure session and loading your profile...
          </p>
        </div>
      ) : (
        <div className="space-y-4 text-center sm:text-left">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-500 sm:mx-0">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">Google Sign-In Issue</h1>
          <p className="text-sm text-slate-600">
            {errorMessage || 'Authentication callback did not receive a valid completion status.'}
          </p>
          <div className="flex flex-col gap-2.5 pt-2 sm:flex-row">
            <Link
              to="/login"
              className="np-auth-btn-primary inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Sign In
            </Link>
            <Link
              to="/register"
              className="inline-flex flex-1 items-center justify-center rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Create Account
            </Link>
          </div>
        </div>
      )}
    </AuthLayout>
  );
}
