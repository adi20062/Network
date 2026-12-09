import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Mail,
  Save,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useAuth, useTheme, useToast } from '../context/hooks';
import { profileApi, usersApi } from '../services/authApi';
import Modal from '../components/ui/Modal';
import { SkeletonProfile } from '../components/ui/Skeleton';

export default function ProfileSettingsPage() {
  const { user, refreshUser, logout, userRoles, accountStatus } = useAuth();
  const { theme, setTheme } = useTheme();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    full_name: user?.full_name || '',
    username: user?.username || '',
    bio: user?.bio || '',
  });
  const [prefs, setPrefs] = useState({
    preferred_code_language: 'python',
    daily_goal_minutes: 30,
    email_notifications: true,
  });
  const [emailForm, setEmailForm] = useState({ new_email: '', current_password: '' });
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');

  const [loadingProfile, setLoadingProfile] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [changingEmail, setChangingEmail] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [devEmailToken, setDevEmailToken] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([profileApi.get(), usersApi.getSettings()])
      .then(([pRes, sRes]) => {
        if (!active) return;
        const u = pRes.data?.user;
        if (u) {
          setForm({
            full_name: u.full_name || '',
            username: u.username || '',
            bio: u.bio || '',
          });
        }
        const s = sRes.data?.settings;
        if (s) {
          setPrefs({
            preferred_code_language: s.preferred_code_language || 'python',
            daily_goal_minutes: s.daily_goal_minutes || 30,
            email_notifications: Boolean(s.email_notifications),
          });
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingProfile(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await profileApi.update(form);
      await refreshUser();
      toast.success('Profile updated.');
    } catch (err) {
      toast.error(err.message || 'Unable to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!allowed.includes(file.type)) {
      toast.error('Please upload a JPEG, PNG, WEBP, or GIF image.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Avatar image must be smaller than 2 MB.');
      return;
    }

    setUploadingAvatar(true);
    try {
      await profileApi.uploadAvatar(file);
      await refreshUser();
      toast.success('Profile avatar updated.');
    } catch (err) {
      toast.error(err.message || 'Avatar upload failed.');
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const handleEmailChange = async (e) => {
    e.preventDefault();
    setChangingEmail(true);
    try {
      const res = await profileApi.requestEmailChange(emailForm);
      setEmailForm({ new_email: '', current_password: '' });
      setDevEmailToken(res.data?.dev_verification_token || '');
      toast.success(res.message);
      await refreshUser();
    } catch (err) {
      toast.error(err.message || 'Email change request failed.');
    } finally {
      setChangingEmail(false);
    }
  };

  const handleSavePrefs = async (e) => {
    e.preventDefault();
    setSavingPrefs(true);
    try {
      await usersApi.updateSettings({
        theme,
        preferred_code_language: prefs.preferred_code_language,
        daily_goal_minutes: Number(prefs.daily_goal_minutes),
        email_notifications: prefs.email_notifications,
      });
      toast.success('Preferences updated.');
    } catch (err) {
      toast.error(err.message || 'Failed to save preferences.');
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleDeleteAccount = async (e) => {
    e.preventDefault();
    if (!deletePassword) {
      toast.error('Enter your current password to confirm.');
      return;
    }
    setDeleting(true);
    try {
      await profileApi.deleteAccount(deletePassword);
      toast.info('Account deactivated and scheduled for deletion.');
      await logout();
      navigate('/login', { replace: true });
    } catch (err) {
      toast.error(err.message || 'Unable to delete account.');
    } finally {
      setDeleting(false);
    }
  };

  if (loadingProfile) {
    return <SkeletonProfile />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Profile &amp; Identity Settings
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Manage your public profile, verified email address, avatar, and learning preferences.
        </p>
      </div>

      {/* Identity Overview Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-4">
          <div className="relative">
            {user?.avatar_url ? (
              <img
                src={user.avatar_url}
                alt={user.full_name ? `${user.full_name} profile avatar` : 'User profile avatar'}
                width={64}
                height={64}
                loading="lazy"
                decoding="async"
                className="h-16 w-16 rounded-2xl border border-slate-200 object-cover dark:border-slate-700"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-cyan-600/15 text-xl font-bold text-cyan-500">
                {(user?.full_name || 'N')[0].toUpperCase()}
              </div>
            )}
            <label
              htmlFor="avatar-upload"
              title="Upload avatar"
              className="absolute -bottom-1.5 -right-1.5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-cyan-600 text-white shadow-sm hover:bg-cyan-500"
            >
              <Camera className="h-3.5 w-3.5" />
            </label>
            <input
              id="avatar-upload"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              disabled={uploadingAvatar}
              onChange={handleAvatarChange}
              className="hidden"
            />
          </div>
          <div>
            <p className="text-base font-bold text-slate-900 dark:text-slate-100">{user?.full_name}</p>
            <p className="text-xs text-slate-500">@{user?.username} &bull; {user?.email}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 font-semibold capitalize text-emerald-500">
                <UserCheck className="h-3 w-3" /> {accountStatus}
              </span>
              {userRoles.map((role) => (
                <span
                  key={role}
                  className="rounded-full bg-cyan-500/10 px-2.5 py-0.5 font-semibold text-cyan-500"
                >
                  {role}
                </span>
              ))}
              {user?.email_verified && (
                <span className="inline-flex items-center gap-1 text-emerald-500">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Email Verified
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="text-xs text-slate-500">
          {uploadingAvatar ? 'Uploading avatar...' : 'JPEG/PNG/WEBP/GIF up to 2 MB'}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Profile Form */}
        <form
          onSubmit={handleSaveProfile}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Basic Profile</h2>
          <div>
            <label htmlFor="prof-name" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Full Name
            </label>
            <input
              id="prof-name"
              type="text"
              required
              value={form.full_name}
              onChange={(e) => setForm((p) => ({ ...p, full_name: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label htmlFor="prof-user" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Username
            </label>
            <input
              id="prof-user"
              type="text"
              required
              value={form.username}
              onChange={(e) => setForm((p) => ({ ...p, username: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label htmlFor="prof-bio" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Engineering Bio
            </label>
            <textarea
              id="prof-bio"
              rows={3}
              value={form.bio}
              onChange={(e) => setForm((p) => ({ ...p, bio: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-500 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {savingProfile ? 'Saving...' : 'Save Profile'}
          </button>
        </form>

        {/* Change Email */}
        <form
          onSubmit={handleEmailChange}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-cyan-500" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Change Email Address</h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Current email: <strong>{user?.email}</strong>
            {user?.pending_email ? ` (Pending verification: ${user.pending_email})` : ''}
          </p>
          <div>
            <label htmlFor="ce-email" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              New Email Address
            </label>
            <input
              id="ce-email"
              type="email"
              required
              value={emailForm.new_email}
              onChange={(e) => setEmailForm((p) => ({ ...p, new_email: e.target.value }))}
              placeholder="new-email@domain.com"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label htmlFor="ce-pass" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Current Password (Required)
            </label>
            <input
              id="ce-pass"
              type="password"
              required
              value={emailForm.current_password}
              onChange={(e) => setEmailForm((p) => ({ ...p, current_password: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <button
            type="submit"
            disabled={changingEmail}
            className="rounded-lg border border-cyan-600 px-4 py-2 text-sm font-semibold text-cyan-600 hover:bg-cyan-50 dark:text-cyan-400 dark:hover:bg-cyan-950/40 disabled:opacity-60"
          >
            {changingEmail ? 'Sending verification...' : 'Request Email Update'}
          </button>

          {devEmailToken && (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
              <p className="font-semibold">Local Dev Verification Token (SMTP disabled):</p>
              <code className="mt-1 block break-all rounded bg-slate-950 p-2 text-emerald-300">{devEmailToken}</code>
            </div>
          )}
        </form>

        {/* Preferences */}
        <form
          onSubmit={handleSavePrefs}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Learning &amp; Theme Preferences</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="prof-theme" className="block text-xs font-medium text-slate-500">Theme</label>
              <select
                id="prof-theme"
                value={theme}
                onChange={(e) => setTheme(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="dark">Dark Mode</option>
                <option value="light">Light Mode</option>
              </select>
            </div>
            <div>
              <label htmlFor="prof-goal" className="block text-xs font-medium text-slate-500">Daily Goal (mins)</label>
              <input
                id="prof-goal"
                type="number"
                min={10}
                max={240}
                value={prefs.daily_goal_minutes}
                onChange={(e) => setPrefs((p) => ({ ...p, daily_goal_minutes: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={prefs.email_notifications}
              onChange={(e) => setPrefs((p) => ({ ...p, email_notifications: e.target.checked }))}
              className="rounded border-slate-300"
            />
            <span>Receive security alerts and milestone digests</span>
          </label>
          <button
            type="submit"
            disabled={savingPrefs}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white dark:bg-cyan-600"
          >
            <Save className="h-4 w-4" />
            {savingPrefs ? 'Saving...' : 'Save Preferences'}
          </button>
        </form>

        {/* Danger Zone */}
        <div className="space-y-4 rounded-xl border border-rose-500/30 bg-rose-500/5 p-6">
          <div className="flex items-center gap-2 text-rose-500">
            <AlertTriangle className="h-5 w-5" />
            <h2 className="text-base font-semibold">Danger Zone — Account Deactivation</h2>
          </div>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Soft-deleting your account revokes all sessions, removes persistent login tokens, and anonymizes
            credentials while preserving immutable audit history. Password re-authentication is required.
          </p>
          <button
            type="button"
            onClick={() => setDeleteModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-500"
          >
            <Trash2 className="h-4 w-4" />
            Delete My Account
          </button>
        </div>
      </div>

      <Modal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        title="Confirm Account Deletion"
      >
        <form onSubmit={handleDeleteAccount} className="space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-400">
            This immediately logs you out across every device and marks your account as deleted.
            Enter your password to proceed.
          </p>
          <input
            type="password"
            required
            placeholder="Current password"
            value={deletePassword}
            onChange={(e) => setDeletePassword(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteModalOpen(false)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={deleting}
              className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-60"
            >
              {deleting ? 'Deactivating...' : 'Confirm Deletion'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
