import { useCallback, useEffect, useState } from 'react';
import {
  Copy,
  KeyRound,
  Laptop,
  LogOut,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Smartphone,
} from 'lucide-react';
import { useAuth, useToast } from '../context/hooks';
import { authApi, profileApi } from '../services/authApi';
import Badge from '../components/ui/Badge';
import { SkeletonList, SkeletonTable } from '../components/ui/Skeleton';

export default function SecuritySettingsPage() {
  const { user, refreshUser } = useAuth();
  const toast = useToast();

  const [passwords, setPasswords] = useState({ current_password: '', new_password: '', confirm: '' });
  const [savingPass, setSavingPass] = useState(false);

  const [sessions, setSessions] = useState([]);
  const [securityEvents, setSecurityEvents] = useState([]);
  const [loadingData, setLoadingData] = useState(true);

  // 2FA state
  const [twoFaSetupData, setTwoFaSetupData] = useState(null);
  const [verifyCode, setVerifyCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState([]);
  const [disableForm, setDisableForm] = useState({ password: '', code: '' });
  const [regenPassword, setRegenPassword] = useState('');
  const [twoFaBusy, setTwoFaBusy] = useState(false);

  const loadSecurityData = useCallback(async () => {
    try {
      const [sessRes, profRes] = await Promise.all([authApi.getSessions(), profileApi.get()]);
      setSessions(sessRes.data?.sessions || sessRes.data?.items || []);
      setSecurityEvents(profRes.data?.security_events || []);
    } catch {
      // handled silently if unauthenticated
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([authApi.getSessions(), profileApi.get()])
      .then(([sessRes, profRes]) => {
        if (!active) return;
        setSessions(sessRes.data?.sessions || sessRes.data?.items || []);
        setSecurityEvents(profRes.data?.security_events || []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingData(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (passwords.new_password.length < 8) {
      toast.error('New password must be at least 8 characters.');
      return;
    }
    if (passwords.new_password !== passwords.confirm) {
      toast.error('Passwords do not match.');
      return;
    }
    setSavingPass(true);
    try {
      const res = await authApi.changePassword({
        current_password: passwords.current_password,
        new_password: passwords.new_password,
      });
      setPasswords({ current_password: '', new_password: '', confirm: '' });
      toast.success(res.message || 'Password updated and other sessions revoked.');
      loadSecurityData();
    } catch (err) {
      toast.error(err.message || 'Failed to update password.');
    } finally {
      setSavingPass(false);
    }
  };

  const handleStart2FA = async () => {
    setTwoFaBusy(true);
    try {
      const res = await authApi.setupTwoFactor();
      setTwoFaSetupData(res.data);
      setRecoveryCodes([]);
      toast.info('Scan or copy the TOTP secret into your authenticator app, then verify.');
    } catch (err) {
      toast.error(err.message || 'Unable to initialize 2FA setup.');
    } finally {
      setTwoFaBusy(false);
    }
  };

  const handleVerify2FASetup = async (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(verifyCode.trim())) {
      toast.error('Enter the 6-digit code from your authenticator app.');
      return;
    }
    setTwoFaBusy(true);
    try {
      const res = await authApi.verifyTwoFactorSetup(verifyCode.trim());
      setRecoveryCodes(res.data?.recovery_codes || []);
      setTwoFaSetupData(null);
      setVerifyCode('');
      await refreshUser();
      await loadSecurityData();
      toast.success('Two-factor authentication enabled! Save your backup recovery codes.');
    } catch (err) {
      toast.error(err.message || 'Verification failed.');
    } finally {
      setTwoFaBusy(false);
    }
  };

  const handleDisable2FA = async (e) => {
    e.preventDefault();
    setTwoFaBusy(true);
    try {
      await authApi.disableTwoFactor(disableForm);
      setDisableForm({ password: '', code: '' });
      setRecoveryCodes([]);
      await refreshUser();
      await loadSecurityData();
      toast.info('Two-factor authentication disabled.');
    } catch (err) {
      toast.error(err.message || 'Could not disable 2FA.');
    } finally {
      setTwoFaBusy(false);
    }
  };

  const handleRegenerateCodes = async (e) => {
    e.preventDefault();
    if (!regenPassword) {
      toast.error('Enter your current password.');
      return;
    }
    setTwoFaBusy(true);
    try {
      const res = await authApi.regenerateRecoveryCodes(regenPassword);
      setRecoveryCodes(res.data?.recovery_codes || []);
      setRegenPassword('');
      toast.success('Generated 8 fresh recovery codes (previous codes invalidated).');
    } catch (err) {
      toast.error(err.message || 'Failed to regenerate codes.');
    } finally {
      setTwoFaBusy(false);
    }
  };

  const handleRevokeSession = async (id) => {
    try {
      await authApi.revokeSession(id);
      setSessions((prev) => prev.filter((s) => s.id !== id));
      toast.info('Session revoked.');
    } catch (err) {
      toast.error(err.message || 'Unable to revoke session.');
    }
  };

  const handleLogoutAllOthers = async () => {
    try {
      const res = await authApi.logoutAll();
      toast.success(res.message || 'Signed out from all other devices.');
      loadSecurityData();
    } catch (err) {
      toast.error(err.message || 'Failed to revoke other sessions.');
    }
  };

  const copyText = (text) => {
    navigator.clipboard?.writeText(text);
    toast.success('Copied to clipboard.');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Security, Two-Factor Authentication &amp; Sessions
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Manage your password, TOTP authenticator, backup recovery codes, and active devices.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Change Password */}
        <form
          onSubmit={handlePasswordChange}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-cyan-500" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Change Password</h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Updating your password automatically revokes other active sessions and persistent tokens.
          </p>
          <input
            type="password"
            required
            placeholder="Current Password"
            value={passwords.current_password}
            onChange={(e) => setPasswords((p) => ({ ...p, current_password: e.target.value }))}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          <input
            type="password"
            required
            placeholder="New Password (min 8 chars, mixed case + number)"
            value={passwords.new_password}
            onChange={(e) => setPasswords((p) => ({ ...p, new_password: e.target.value }))}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          <input
            type="password"
            required
            placeholder="Confirm New Password"
            value={passwords.confirm}
            onChange={(e) => setPasswords((p) => ({ ...p, confirm: e.target.value }))}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          <button
            type="submit"
            disabled={savingPass}
            className="rounded-lg bg-cyan-600 px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-500 disabled:opacity-60"
          >
            {savingPass ? 'Updating...' : 'Update Password'}
          </button>
        </form>

        {/* TOTP Two-Factor Authentication */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Smartphone className="h-4 w-4 text-cyan-500" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Two-Factor Authentication (TOTP)
              </h2>
            </div>
            <Badge tone={user?.two_factor_enabled ? 'emerald' : 'amber'}>
              {user?.two_factor_enabled ? 'Enabled' : 'Disabled'}
            </Badge>
          </div>

          {!user?.two_factor_enabled ? (
            !twoFaSetupData ? (
              <div className="space-y-3">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Protect your account using RFC 6238 time-based one-time passwords (Google Authenticator,
                  Authy, 1Password, or Bitwarden).
                </p>
                <button
                  type="button"
                  disabled={twoFaBusy}
                  onClick={handleStart2FA}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
                >
                  <ShieldCheck className="h-4 w-4" />
                  {twoFaBusy ? 'Generating Secret...' : 'Enable Two-Factor Auth'}
                </button>
              </div>
            ) : (
              <form onSubmit={handleVerify2FASetup} className="space-y-3">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950">
                  <p className="font-semibold text-slate-700 dark:text-slate-300">1. Add Secret to Authenticator App:</p>
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <code className="break-all font-mono text-cyan-500">{twoFaSetupData.secret}</code>
                    <button
                      type="button"
                      onClick={() => copyText(twoFaSetupData.secret)}
                      className="rounded border border-slate-300 px-2 py-1 text-[11px] dark:border-slate-700"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="mt-2 break-all text-[11px] text-slate-500">URI: {twoFaSetupData.otpauth_uri}</p>
                </div>

                <div>
                  <label htmlFor="verify-2fa-setup" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    2. Enter 6-Digit Verification Code
                  </label>
                  <input
                    id="verify-2fa-setup"
                    type="text"
                    maxLength={6}
                    value={verifyCode}
                    onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="123456"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-center font-mono text-base tracking-widest dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={twoFaBusy}
                    className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    Verify &amp; Activate 2FA
                  </button>
                  <button
                    type="button"
                    onClick={() => setTwoFaSetupData(null)}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )
          ) : (
            <div className="space-y-4">
              <form onSubmit={handleRegenerateCodes} className="flex flex-wrap gap-2">
                <input
                  type="password"
                  required
                  placeholder="Password to regenerate recovery codes"
                  value={regenPassword}
                  onChange={(e) => setRegenPassword(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <button
                  type="submit"
                  disabled={twoFaBusy}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-600 px-3 py-1.5 text-xs font-semibold text-cyan-500 hover:bg-cyan-500/10"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> New Recovery Codes
                </button>
              </form>

              <form onSubmit={handleDisable2FA} className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                <p className="text-xs font-semibold text-rose-500">Disable Two-Factor Authentication</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    type="password"
                    required
                    placeholder="Current password"
                    value={disableForm.password}
                    onChange={(e) => setDisableForm((p) => ({ ...p, password: e.target.value }))}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Current TOTP code"
                    value={disableForm.code}
                    onChange={(e) => setDisableForm((p) => ({ ...p, code: e.target.value }))}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <button
                  type="submit"
                  disabled={twoFaBusy}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
                >
                  <ShieldOff className="h-3.5 w-3.5" /> Disable 2FA
                </button>
              </form>
            </div>
          )}

          {recoveryCodes.length > 0 && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs">
              <div className="flex items-center justify-between">
                <p className="font-bold text-amber-500">Save Your Single-Use Backup Recovery Codes</p>
                <button
                  type="button"
                  onClick={() => copyText(recoveryCodes.join('\n'))}
                  className="inline-flex items-center gap-1 text-amber-500 underline"
                >
                  <Copy className="h-3 w-3" /> Copy All
                </button>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-1.5 font-mono">
                {recoveryCodes.map((rc) => (
                  <code key={rc} className="rounded bg-slate-950 px-2 py-1 text-center text-amber-300">
                    {rc}
                  </code>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Active Sessions & Devices */}
      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Laptop className="h-4 w-4 text-cyan-500" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Active Sessions &amp; Signed-In Devices
            </h2>
          </div>
          <button
            type="button"
            onClick={handleLogoutAllOthers}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 px-3 py-1.5 text-xs font-semibold text-rose-500 hover:bg-rose-500/10"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out All Other Devices
          </button>
        </div>

        {loadingData ? (
          <SkeletonList rows={3} label="Loading active sessions..." />
        ) : sessions.length === 0 ? (
          <p className="text-xs text-slate-500">No active session records found.</p>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {sessions.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {s.device_label || `${s.browser_name || 'Browser'} on ${s.os_name || 'OS'}`}
                    </span>
                    {s.is_current && <Badge tone="emerald">Current Session</Badge>}
                  </div>
                  <p className="mt-0.5 text-slate-500">
                    IP: {s.ip_address} &bull; Last active: {s.last_activity_at} &bull; Expires: {s.expires_at}
                  </p>
                </div>
                {!s.is_current && (
                  <button
                    type="button"
                    onClick={() => handleRevokeSession(s.id)}
                    className="rounded-lg border border-slate-300 px-3 py-1 text-rose-500 hover:bg-rose-50 dark:border-slate-700 dark:hover:bg-rose-950/30"
                  >
                    Revoke
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Personal Security Event History */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-cyan-500" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Recent Account Security Events</h2>
        </div>
        {loadingData ? (
          <SkeletonTable rows={3} cols={4} label="Loading security event history..." />
        ) : securityEvents.length === 0 ? (
          <p className="text-xs text-slate-500">No security events recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                  <th className="py-2 pr-4">Event</th>
                  <th className="py-2 pr-4">Severity</th>
                  <th className="py-2 pr-4">IP</th>
                  <th className="py-2">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {securityEvents.map((ev, idx) => (
                  <tr key={`${ev.created_at}-${idx}`}>
                    <td className="py-2 pr-4 font-mono">{ev.event_type}</td>
                    <td className="py-2 pr-4">
                      <Badge tone={ev.severity === 'critical' || ev.severity === 'high' ? 'rose' : 'sky'}>
                        {ev.severity}
                      </Badge>
                    </td>
                    <td className="py-2 pr-4 font-mono text-slate-500">{ev.ip_address}</td>
                    <td className="py-2 text-slate-500">{ev.created_at}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
