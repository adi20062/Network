import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Mail, MailCheck, RefreshCw } from 'lucide-react';
import { authApi } from '../../services/authApi';
import { useAuth, useToast } from '../../context/hooks';
import AuthLayout from '../../components/auth/AuthLayout';
import AuthFeedback from '../../components/auth/AuthFeedback';
import OTPInput from '../../components/auth/OTPInput';

function maskEmailAddress(raw) {
  const s = String(raw || '').trim();
  const at = s.indexOf('@');
  if (at <= 1) return s;
  const local = s.slice(0, at);
  const domain = s.slice(at + 1);
  return `${local.slice(0, 2)}${'*'.repeat(Math.max(2, local.length - 2))}@${domain}`;
}

function formatCountdown(secs) {
  const s = Math.max(0, Math.floor(Number(secs) || 0));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { refreshUser } = useAuth();
  const toast = useToast();

  const initialEmail = searchParams.get('email') || location.state?.email || '';
  const queryToken = searchParams.get('token') || '';
  const mailSentFromReg = location.state?.mailSent;

  const [email, setEmail] = useState(initialEmail);
  const [editingEmail, setEditingEmail] = useState(!initialEmail);
  const [otp, setOtp] = useState('');
  const [verified, setVerified] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [cooldown, setCooldown] = useState(location.state?.autoSent ? 60 : 0);

  useEffect(() => {
    if (!initialEmail) return undefined;
    let active = true;
    authApi
      .verificationStatus(initialEmail)
      .then((res) => {
        if (!active) return;
        if (res.data?.verified) {
          setVerified(true);
        } else if (typeof res.data?.cooldown_seconds === 'number' && res.data.cooldown_seconds > 0) {
          setCooldown(res.data.cooldown_seconds);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [initialEmail]);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  useEffect(() => {
    if (!queryToken) return undefined;
    let active = true;
    authApi
      .verifyEmail(queryToken.trim())
      .then(async (res) => {
        if (!active) return;
        await refreshUser();
        setVerified(true);
        toast.success(res.message || 'Email verified successfully.');
      })
      .catch((err) => {
        if (active) {
          setErrorMessage(err.message || 'Verification link failed or expired.');
          toast.error(err.message || 'Verification failed.');
        }
      });
    return () => {
      active = false;
    };
  }, [queryToken, refreshUser, toast]);

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMessage('');

    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }
    if (!/^\d{6}$/.test(otp)) {
      setErrorMessage('Enter the 6-digit numeric verification code sent to your email.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authApi.verifyEmailOtp({ email: trimmedEmail, otp });
      const activeUser = await refreshUser();
      setVerified(true);
      toast.success(res.message || 'Email verified successfully!');
      if (activeUser) {
        window.setTimeout(() => {
          navigate('/dashboard', { replace: true });
        }, 700);
      }
    } catch (err) {
      const waitSecs = Number(err.retryAfter || err.data?.retry_after || err.errors?.retry_after || 0);
      if (err.status === 429 && waitSecs > 0) {
        setErrorMessage(`${err.message} Retry in ${formatCountdown(waitSecs)}.`);
        setCooldown((prev) => Math.max(prev, waitSecs));
      } else {
        setErrorMessage(err.message || 'Incorrect verification code. Please try again.');
      }
      toast.error(err.message || 'Verification failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    setErrorMessage('');
    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMessage('Enter your registered email address first.');
      setEditingEmail(true);
      return;
    }

    setResending(true);
    try {
      const res = await authApi.resendVerificationOtp(trimmedEmail);
      setCooldown(Number(res.data?.cooldown_seconds || 60));
      setOtp('');
      toast.success(res.message || 'A fresh 6-digit verification code has been dispatched.');
    } catch (err) {
      setErrorMessage(err.message || 'Unable to resend verification code.');
      const waitSecs = Number(
        err.retryAfter ||
          err.data?.retry_after ||
          err.data?.retry_after_seconds ||
          err.errors?.retry_after ||
          err.errors?.retry_after_seconds ||
          0
      );
      if (waitSecs > 0) {
        setCooldown(waitSecs);
      }
      toast.error(err.message || 'Resend failed.');
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthLayout
      badgeText="EMAIL OTP VERIFICATION"
      panelTitle={verified ? 'Account Activated!' : 'Verify Your Email'}
      panelDescription={
        verified
          ? 'Your email address is confirmed and your learner profile is ready.'
          : 'Enter the 6-digit security code sent to your inbox to create and activate your NETPROTOCOL EXPLORER PRO account.'
      }
    >
      <div className="space-y-5">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#4EA685]/15 text-[#2d8a68]">
            {verified ? <CheckCircle2 className="h-6 w-6 text-emerald-600" /> : <MailCheck className="h-6 w-6" />}
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Verify Your Email Address
            </h1>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-500 sm:text-sm">
              Enter the 6-digit verification code sent to your inbox. Expires in 10 minutes.
            </p>
          </div>
        </div>

        {mailSentFromReg === false && !verified && (
          <AuthFeedback tone="warning">
            <span>
              SMTP delivery did not confirm dispatch for this environment. Ensure valid SMTP credentials are configured in{' '}
              <code className="font-mono font-semibold">backend/.env</code> before verifying.
            </span>
          </AuthFeedback>
        )}

        {verified ? (
          <div className="space-y-4">
            <AuthFeedback
              tone="success"
              title="Email Verified"
              message="Your email address has been verified and your account is now active."
            />
            <Link
              to="/dashboard"
              className="np-auth-btn-primary inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white"
            >
              <span>Continue to Dashboard</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            {!editingEmail && email ? (
              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
                <span className="font-mono font-semibold text-slate-800">
                  {maskEmailAddress(email)}
                </span>
                <button
                  type="button"
                  onClick={() => setEditingEmail(true)}
                  className="font-semibold text-[#2d8a68] hover:text-[#4EA685] hover:underline"
                >
                  Change Email
                </button>
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="otp-email" className="block text-xs font-medium text-slate-700 sm:text-sm">
                    Email Address
                  </label>
                  {initialEmail && (
                    <button
                      type="button"
                      onClick={() => setEditingEmail(false)}
                      className="text-xs font-semibold text-[#2d8a68] hover:underline"
                    >
                      Use {maskEmailAddress(email)}
                    </button>
                  )}
                </div>
                <div className="relative mt-1">
                  <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                    <Mail className="h-4 w-4" />
                  </span>
                  <input
                    id="otp-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setErrorMessage('');
                    }}
                    placeholder="alex@example.com"
                    className="w-full rounded-xl border border-slate-200 bg-slate-100/90 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#4EA685] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4EA685]/25"
                  />
                </div>
              </div>
            )}

            <div className="space-y-2 pt-1">
              <span className="block text-center text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                6-Digit Verification Code
              </span>
              <OTPInput
                variant="auth"
                value={otp}
                onChange={(val) => {
                  setOtp(val);
                  if (errorMessage) setErrorMessage('');
                }}
                disabled={submitting}
                error={Boolean(errorMessage)}
              />
            </div>

            {errorMessage && <AuthFeedback tone="error" message={errorMessage} />}

            <button
              type="submit"
              disabled={submitting || otp.length !== 6}
              className="np-auth-btn-primary w-full rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Verifying code...' : 'Verify Email'}
            </button>

            <div className="flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs">
              <button
                type="button"
                disabled={resending || cooldown > 0}
                onClick={handleResendOtp}
                className="inline-flex items-center gap-1.5 font-semibold text-[#2d8a68] hover:text-[#4EA685] hover:underline disabled:cursor-not-allowed disabled:text-slate-400 disabled:no-underline"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${resending ? 'animate-spin' : ''}`} />
                {cooldown > 0 ? `Resend code in ${formatCountdown(cooldown)}` : resending ? 'Sending...' : 'Resend OTP'}
              </button>
              <Link to="/login" className="font-medium text-slate-500 hover:text-[#2d8a68] hover:underline">
                Back to Login
              </Link>
            </div>
          </form>
        )}
      </div>
    </AuthLayout>
  );
}
