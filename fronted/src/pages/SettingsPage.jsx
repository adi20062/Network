import { useEffect, useState } from 'react';
import { Save, Shield } from 'lucide-react';
import { useAuth, useTheme, useToast } from '../context/hooks';
import { authApi, usersApi } from '../services/authApi';
import { SkeletonForm } from '../components/ui/Skeleton';

export default function SettingsPage() {
  const { user, refreshUser } = useAuth();
  const { theme, setTheme } = useTheme();
  const toast = useToast();

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [preferredLang, setPreferredLang] = useState('python');
  const [dailyGoal, setDailyGoal] = useState(30);
  const [emailNotifications, setEmailNotifications] = useState(true);

  const [passwords, setPasswords] = useState({ current_password: '', new_password: '', confirm: '' });
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [savingPass, setSavingPass] = useState(false);

  useEffect(() => {
    let active = true;
    usersApi
      .getSettings()
      .then((res) => {
        if (!active) return;
        const s = res.data?.settings;
        if (!s) return;
        setPreferredLang(s.preferred_code_language || 'python');
        setDailyGoal(s.daily_goal_minutes || 30);
        setEmailNotifications(Boolean(s.email_notifications));
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingSettings(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await usersApi.updateProfile({ full_name: fullName, bio });
      await refreshUser();
      toast.success('Profile updated.');
    } catch (err) {
      toast.error(err.message || 'Unable to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSavePreferences = async (e) => {
    e.preventDefault();
    setSavingPrefs(true);
    try {
      await usersApi.updateSettings({
        theme,
        preferred_code_language: preferredLang,
        daily_goal_minutes: Number(dailyGoal),
        email_notifications: emailNotifications,
      });
      toast.success('Preferences saved.');
    } catch (err) {
      toast.error(err.message || 'Unable to save preferences.');
    } finally {
      setSavingPrefs(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (passwords.new_password.length < 8) {
      toast.error('New password must be at least 8 characters.');
      return;
    }
    if (passwords.new_password !== passwords.confirm) {
      toast.error('New passwords do not match.');
      return;
    }
    setSavingPass(true);
    try {
      await authApi.changePassword({
        current_password: passwords.current_password,
        new_password: passwords.new_password,
      });
      setPasswords({ current_password: '', new_password: '', confirm: '' });
      toast.success('Password updated.');
    } catch (err) {
      toast.error(err.message || 'Unable to update password.');
    } finally {
      setSavingPass(false);
    }
  };

  if (loadingSettings) {
    return (
      <div className="grid gap-6 lg:grid-cols-2">
        <SkeletonForm fields={3} label="Loading account settings..." />
        <SkeletonForm fields={3} label="Loading learning preferences..." />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Account & Preferences
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Manage your profile, learning preferences, and security credentials.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleSaveProfile}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Profile Details</h2>
          <div>
            <label htmlFor="set-name" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Full Name
            </label>
            <input
              id="set-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label htmlFor="set-bio" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Bio
            </label>
            <textarea
              id="set-bio"
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {savingProfile ? 'Saving...' : 'Save Profile'}
          </button>
        </form>

        <form
          onSubmit={handleSavePreferences}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Learning & Appearance</h2>
          <div>
            <label htmlFor="set-theme" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Theme
            </label>
            <select
              id="set-theme"
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="dark">Dark</option>
              <option value="light">Light</option>
            </select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="set-lang" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Preferred Code Language
              </label>
              <select
                id="set-lang"
                value={preferredLang}
                onChange={(e) => setPreferredLang(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="python">Python</option>
                <option value="javascript">JavaScript</option>
                <option value="go">Go</option>
                <option value="php">PHP</option>
                <option value="c">C</option>
              </select>
            </div>
            <div>
              <label htmlFor="set-goal" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Daily Goal (minutes)
              </label>
              <input
                id="set-goal"
                type="number"
                min={5}
                max={480}
                value={dailyGoal}
                onChange={(e) => setDailyGoal(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={emailNotifications}
              onChange={(e) => setEmailNotifications(e.target.checked)}
              className="accent-sky-600"
            />
            Receive curriculum and assessment notifications
          </label>
          <button
            type="submit"
            disabled={savingPrefs}
            className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {savingPrefs ? 'Saving...' : 'Save Preferences'}
          </button>
        </form>
      </div>

      <form
        onSubmit={handlePasswordChange}
        className="max-w-xl space-y-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-sky-500" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Change Password</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <input
            type="password"
            placeholder="Current password"
            value={passwords.current_password}
            onChange={(e) => setPasswords((p) => ({ ...p, current_password: e.target.value }))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          <input
            type="password"
            placeholder="New password"
            value={passwords.new_password}
            onChange={(e) => setPasswords((p) => ({ ...p, new_password: e.target.value }))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          <input
            type="password"
            placeholder="Confirm new"
            value={passwords.confirm}
            onChange={(e) => setPasswords((p) => ({ ...p, confirm: e.target.value }))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <button
          type="submit"
          disabled={savingPass}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-sky-600 dark:hover:bg-sky-500"
        >
          {savingPass ? 'Updating...' : 'Update Password'}
        </button>
      </form>
    </div>
  );
}
