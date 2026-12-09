import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  KeyRound,
  LogOut,
  Menu,
  Moon,
  Settings,
  Shield,
  Sun,
  User,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth, useTheme, useToast } from '../../context/hooks';
import { usersApi } from '../../services/authApi';
import BrandLogo from '../brand/BrandLogo';

export default function Navbar({ onOpenSidebar }) {
  const { user, isAdmin, isSuperAdmin, userRoles, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const toast = useToast();
  const navigate = useNavigate();

  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!user) return undefined;
    let active = true;
    usersApi
      .getNotifications()
      .then((res) => {
        if (!active) return;
        setNotifications(res.data?.items || []);
        setUnreadCount(res.data?.unread_count || 0);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user]);

  const handleMarkAllRead = async () => {
    try {
      await usersApi.markNotificationRead('all');
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch {
      toast.error('Failed to mark notifications as read.');
    }
  };

  const handleLogout = async () => {
    await logout();
    toast.info('Signed out successfully.');
    navigate('/login');
  };

  const primaryRoleLabel = isSuperAdmin
    ? 'Super Admin'
    : isAdmin
      ? 'Administrator'
      : (userRoles[0] || 'Student').replace(/_/g, ' ');

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-950/95 sm:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenSidebar}
          aria-label="Open navigation menu"
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <Menu className="h-5 w-5" />
        </button>

        <Link to="/dashboard" className="lg:hidden" aria-label="NETPROTOCOL EXPLORER Home">
          <BrandLogo variant="compact" size="sm" />
        </Link>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          className="rounded-lg border border-slate-200 p-2 text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        <Link
          to="/security-settings"
          title="Security, 2FA & Sessions"
          aria-label="Security Settings"
          className="hidden rounded-lg border border-slate-200 p-2 text-slate-600 transition-colors hover:bg-slate-100 sm:inline-flex dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <KeyRound className="h-4 w-4" />
        </Link>

        <div className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            aria-label="Notifications"
            className="relative rounded-lg border border-slate-200 p-2 text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-cyan-600 px-1 text-[10px] font-bold text-white">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Notifications
                </span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="text-xs font-medium text-cyan-600 hover:underline dark:text-cyan-400"
                  >
                    Mark all read
                  </button>
                )}
              </div>
              <div className="mt-2 max-h-64 space-y-2 overflow-y-auto">
                {notifications.length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-500 dark:text-slate-400">
                    No notifications yet.
                  </p>
                ) : (
                  notifications.slice(0, 6).map((n) => (
                    <div
                      key={n.id}
                      className={`rounded-lg border p-2.5 text-xs ${
                        n.is_read
                          ? 'border-slate-100 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-950/40'
                          : 'border-cyan-500/30 bg-cyan-50/70 dark:bg-cyan-950/30'
                      }`}
                    >
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{n.title}</p>
                      <p className="mt-0.5 text-slate-600 dark:text-slate-400">{n.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <div className="hidden h-6 w-px bg-slate-200 sm:block dark:bg-slate-800" />

        <Link
          to="/profile"
          className="hidden items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm hover:bg-slate-100 sm:flex dark:hover:bg-slate-800"
        >
          {user?.avatar_url ? (
            <img
              src={user.avatar_url}
              alt={user.full_name || 'Profile avatar'}
              className="h-7 w-7 rounded-full border border-slate-200 object-cover dark:border-slate-700"
            />
          ) : (
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {isAdmin ? <Shield className="h-3.5 w-3.5 text-cyan-500" /> : <User className="h-3.5 w-3.5" />}
            </div>
          )}
          <div className="text-left leading-tight">
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              {user?.full_name || 'Learner'}
            </p>
            <p className="text-[11px] capitalize text-slate-500 dark:text-slate-400">
              {primaryRoleLabel}
            </p>
          </div>
        </Link>

        <Link
          to="/profile"
          aria-label="Profile Settings"
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 sm:hidden dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <Settings className="h-4 w-4" />
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          aria-label="Sign out"
          title="Sign out"
          className="rounded-lg border border-slate-200 p-2 text-slate-600 transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-800 dark:text-slate-300 dark:hover:border-rose-800 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
