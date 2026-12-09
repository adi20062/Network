import { useCallback, useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  FileText,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Network,
  Settings,
  Shield,
  Sun,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAdminAuth } from '../../context/adminAuthHook';
import { useTheme, useToast } from '../../context/hooks';
import { controlCenterApi } from '../../services/controlCenterApi';
import BrandLogo from '../../components/brand/BrandLogo';
import DashboardCard from '../../components/ui/DashboardCard';
import LoadingScreen from '../../components/brand/LoadingScreen';
import { SkeletonDashboard, SkeletonForm, SkeletonTable } from '../../components/ui/Skeleton';

const NAV_ITEMS = [
  { key: 'dashboard', label: 'Overview', icon: LayoutDashboard, perm: 'analytics.view' },
  { key: 'users', label: 'Users', icon: Users, perm: 'users.view' },
  { key: 'admins', label: 'Admin Accounts', icon: UserCheck, perm: 'admins.manage' },
  { key: 'roles', label: 'Roles & Permissions', icon: KeyRound, perm: 'admins.manage' },
  { key: 'protocols', label: 'Protocols', icon: Network, perm: 'protocols.manage' },
  { key: 'security', label: 'Security Monitor', icon: Shield, perm: 'audit_logs.view' },
  { key: 'audit-logs', label: 'Audit Logs', icon: FileText, perm: 'audit_logs.view' },
  { key: 'settings', label: 'Security Settings', icon: Settings, perm: 'settings.manage' },
];

export default function ControlCenterPortal({ basePath = '/control-center' }) {
  const { admin, isAuthenticated, loading, logout, hasPermission } = useAdminAuth();
  const { theme, toggleTheme } = useTheme();
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const subPath = location.pathname.replace(basePath, '').replace(/^\/+/, '') || 'dashboard';
  const activeTab = NAV_ITEMS.some((i) => i.key === subPath) ? subPath : 'dashboard';

  const [busy, setBusy] = useState(false);
  const [dashData, setDashData] = useState(null);
  const [usersList, setUsersList] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState('');
  const [adminsList, setAdminsList] = useState([]);
  const [rolesData, setRolesData] = useState({ roles: [], permissions: [] });
  const [protocolsList, setProtocolsList] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [secTelemetry, setSecTelemetry] = useState(null);
  const [secSettings, setSecSettings] = useState({});

  const [newAdmin, setNewAdmin] = useState({
    full_name: '',
    username: '',
    email: '',
    password: '',
    role_id: '',
  });

  const loadTab = useCallback(async () => {
    if (!isAuthenticated) return;
    setBusy(true);
    try {
      if (activeTab === 'dashboard' && hasPermission('analytics.view')) {
        const res = await controlCenterApi.dashboard();
        setDashData(res.data);
      } else if (activeTab === 'users' && hasPermission('users.view')) {
        const res = await controlCenterApi.users({ search: userSearch, status: userStatusFilter });
        setUsersList(res.data?.items || []);
      } else if (activeTab === 'admins' && hasPermission('admins.manage')) {
        const [aRes, rRes] = await Promise.all([controlCenterApi.admins(), controlCenterApi.roles()]);
        setAdminsList(aRes.data?.items || []);
        setRolesData({ roles: rRes.data?.roles || [], permissions: rRes.data?.permissions || [] });
      } else if (activeTab === 'roles' && hasPermission('admins.manage')) {
        const rRes = await controlCenterApi.roles();
        setRolesData({ roles: rRes.data?.roles || [], permissions: rRes.data?.permissions || [] });
      } else if (activeTab === 'protocols' && hasPermission('protocols.manage')) {
        const pRes = await controlCenterApi.protocols();
        setProtocolsList(pRes.data?.items || []);
      } else if (activeTab === 'security' && hasPermission('audit_logs.view')) {
        const secRes = await controlCenterApi.security({ limit: 25 });
        setSecTelemetry(secRes.data || null);
      } else if (activeTab === 'audit-logs' && hasPermission('audit_logs.view')) {
        const lRes = await controlCenterApi.auditLogs({ limit: 40 });
        setAuditLogs(lRes.data?.items || []);
      } else if (activeTab === 'settings' && hasPermission('settings.manage')) {
        const sRes = await controlCenterApi.settings();
        setSecSettings(sRes.data?.settings || {});
      }
    } catch (err) {
      toast.error(err.message || 'Failed to load Control Center module.');
    } finally {
      setBusy(false);
    }
  }, [activeTab, isAuthenticated, hasPermission, userSearch, userStatusFilter, toast]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let active = true;
    const run = async () => {
      if (activeTab === 'dashboard' && hasPermission('analytics.view')) {
        const res = await controlCenterApi.dashboard();
        if (active) setDashData(res.data);
      } else if (activeTab === 'users' && hasPermission('users.view')) {
        const res = await controlCenterApi.users({ search: userSearch, status: userStatusFilter });
        if (active) setUsersList(res.data?.items || []);
      } else if (activeTab === 'admins' && hasPermission('admins.manage')) {
        const [aRes, rRes] = await Promise.all([controlCenterApi.admins(), controlCenterApi.roles()]);
        if (active) {
          setAdminsList(aRes.data?.items || []);
          setRolesData({ roles: rRes.data?.roles || [], permissions: rRes.data?.permissions || [] });
        }
      } else if (activeTab === 'roles' && hasPermission('admins.manage')) {
        const rRes = await controlCenterApi.roles();
        if (active) setRolesData({ roles: rRes.data?.roles || [], permissions: rRes.data?.permissions || [] });
      } else if (activeTab === 'protocols' && hasPermission('protocols.manage')) {
        const pRes = await controlCenterApi.protocols();
        if (active) setProtocolsList(pRes.data?.items || []);
      } else if (activeTab === 'security' && hasPermission('audit_logs.view')) {
        const secRes = await controlCenterApi.security({ limit: 25 });
        if (active) setSecTelemetry(secRes.data || null);
      } else if (activeTab === 'audit-logs' && hasPermission('audit_logs.view')) {
        const lRes = await controlCenterApi.auditLogs({ limit: 40 });
        if (active) setAuditLogs(lRes.data?.items || []);
      } else if (activeTab === 'settings' && hasPermission('settings.manage')) {
        const sRes = await controlCenterApi.settings();
        if (active) setSecSettings(sRes.data?.settings || {});
      }
    };
    run()
      .catch((err) => {
        if (active) toast.error(err.message || 'Failed to load Control Center module.');
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [activeTab, isAuthenticated, hasPermission, userSearch, userStatusFilter, toast]);

  if (loading) {
    return <LoadingScreen message="Verifying Control Center session..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to={`${basePath}/login`} replace />;
  }

  const handleLogout = async () => {
    await logout();
    toast.info('Signed out of Control Center.');
    navigate(`${basePath}/login`, { replace: true });
  };

  const handleUserStatus = async (uid, nextStatus) => {
    try {
      const res = await controlCenterApi.updateUserStatus(uid, nextStatus);
      toast.success(res.message);
      loadTab();
    } catch (err) {
      toast.error(err.message || 'Failed to update user status.');
    }
  };

  const handleCreateAdmin = async (e) => {
    e.preventDefault();
    try {
      const res = await controlCenterApi.createAdmin({
        ...newAdmin,
        role_id: Number(newAdmin.role_id || rolesData.roles[1]?.id || 2),
      });
      toast.success(res.message);
      setNewAdmin({ full_name: '', username: '', email: '', password: '', role_id: '' });
      loadTab();
    } catch (err) {
      toast.error(err.message || 'Failed to create administrator.');
    }
  };

  const handleToggleProtocol = async (pid) => {
    try {
      const res = await controlCenterApi.toggleProtocol(pid);
      toast.success(res.message);
      loadTab();
    } catch (err) {
      toast.error(err.message || 'Failed to update protocol.');
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      const res = await controlCenterApi.updateSettings(secSettings);
      toast.success(res.message);
      loadTab();
    } catch (err) {
      toast.error(err.message || 'Failed to save security settings.');
    }
  };

  return (
    <div className="flex min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)]">
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/70 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-slate-800 bg-slate-950 text-slate-100 transition-transform lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-800 px-4">
          <div className="flex items-center gap-2">
            <BrandLogo variant="compact" size="xs" />
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-400">Control Center</span>
          </div>
          <button type="button" onClick={() => setMobileOpen(false)} className="lg:hidden text-slate-400">
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.filter((item) => hasPermission(item.perm)).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  navigate(`${basePath}/${item.key}`);
                }}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors ${
                  active
                    ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/30'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 p-4 text-xs">
          <p className="font-semibold text-white">{admin?.full_name}</p>
          <p className="text-[11px] text-indigo-400">{admin?.role_display_name}</p>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-900"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setMobileOpen(true)} className="lg:hidden">
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-indigo-500" />
              <span className="text-sm font-bold">NETPROTOCOL Control Center</span>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="rounded-lg border border-[var(--border-subtle)] p-2 hover:bg-[var(--bg-elevated)]"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 p-4 sm:p-6">
          {busy && (
            activeTab === 'dashboard' ? (
              <SkeletonDashboard label="Loading Control Center overview..." />
            ) : activeTab === 'settings' ? (
              <SkeletonForm fields={5} label="Loading security settings..." className="max-w-xl" />
            ) : (
              <SkeletonTable rows={6} cols={5} label="Synchronizing live MySQL records..." />
            )
          )}

          {!busy && activeTab === 'dashboard' && dashData && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <DashboardCard title="Registered Users" value={dashData.metrics.total_users} subtitle={`${dashData.metrics.active_users} active / ${dashData.metrics.suspended_users} suspended`} icon={Users} tone="indigo" />
                <DashboardCard title="New Users (7d)" value={dashData.metrics.new_users_7d} subtitle="Real MySQL registrations" icon={Activity} tone="cyan" />
                <DashboardCard title="Protocols" value={dashData.metrics.protocols_published} subtitle={`${dashData.metrics.protocols_total} total seeded`} icon={Network} tone="emerald" />
                <DashboardCard title="Failed Logins (24h)" value={dashData.metrics.failed_logins_24h} subtitle={`Active Admins: ${dashData.metrics.active_admins}`} icon={Shield} tone="amber" />
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <div className="np-card p-5">
                  <h2 className="text-sm font-bold">System Health</h2>
                  <dl className="mt-3 space-y-2 text-xs">
                    <div className="flex justify-between">
                      <dt className="text-slate-500">Database Connectivity</dt>
                      <dd className="font-semibold text-emerald-500">{dashData.system_health.db_connected ? 'Connected (PDO)' : 'Unavailable'}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-500">PHP Runtime</dt>
                      <dd className="font-mono">{dashData.system_health.php_version}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-500">Simulator Attempts</dt>
                      <dd className="font-mono">{dashData.metrics.simulator_attempts}</dd>
                    </div>
                  </dl>
                </div>

                <div className="np-card p-5">
                  <h2 className="text-sm font-bold">Recent Admin Audit Events</h2>
                  <div className="mt-3 space-y-2 text-xs">
                    {(dashData.recent_audit_logs || []).slice(0, 6).map((log) => (
                      <div key={log.id} className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-1.5">
                        <div>
                          <span className="font-mono font-semibold text-indigo-500">{log.action}</span>
                          <p className="text-[11px] text-slate-500">{log.details}</p>
                        </div>
                        <span className="text-[11px] text-slate-400">{log.created_at}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'users' && (
            <div className="np-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="text-base font-bold">User Management</h1>
                <div className="flex gap-2">
                  <input
                    type="search"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search name or email..."
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-1.5 text-xs"
                  />
                  <select
                    value={userStatusFilter}
                    onChange={(e) => setUserStatusFilter(e.target.value)}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-1.5 text-xs"
                  >
                    <option value="">All Statuses</option>
                    <option value="active">Active</option>
                    <option value="suspended">Suspended</option>
                    <option value="pending_verification">Pending Verification</option>
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] text-slate-500">
                      <th className="py-2 pr-3">Name</th>
                      <th className="py-2 pr-3">Email</th>
                      <th className="py-2 pr-3">Provider</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {usersList.map((u) => (
                      <tr key={u.id} className="border-b border-[var(--border-subtle)]">
                        <td className="py-2.5 pr-3 font-medium">{u.full_name}</td>
                        <td className="py-2.5 pr-3 font-mono">{u.email}</td>
                        <td className="py-2.5 pr-3">{u.auth_provider || 'local'}</td>
                        <td className="py-2.5 pr-3">{u.account_status}</td>
                        <td className="py-2.5">
                          {hasPermission('users.suspend') && (
                            u.account_status === 'suspended' ? (
                              <button type="button" onClick={() => handleUserStatus(u.id, 'active')} className="text-emerald-500 hover:underline">
                                Reactivate
                              </button>
                            ) : (
                              <button type="button" onClick={() => handleUserStatus(u.id, 'suspended')} className="text-amber-500 hover:underline">
                                Suspend
                              </button>
                            )
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'admins' && (
            <div className="grid gap-6 lg:grid-cols-3">
              <div className="np-card p-5 lg:col-span-2">
                <h1 className="text-base font-bold">Administrator Accounts</h1>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--border-subtle)] text-slate-500">
                        <th className="py-2">Name</th>
                        <th className="py-2">Email</th>
                        <th className="py-2">Role</th>
                        <th className="py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {adminsList.map((a) => (
                        <tr key={a.id} className="border-b border-[var(--border-subtle)]">
                          <td className="py-2.5 font-medium">{a.full_name}</td>
                          <td className="py-2.5 font-mono">{a.email}</td>
                          <td className="py-2.5 text-indigo-500 font-semibold">{a.role_name}</td>
                          <td className="py-2.5">{a.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <form onSubmit={handleCreateAdmin} className="np-card p-5 space-y-3">
                <h2 className="text-sm font-bold">Provision New Admin</h2>
                <input required placeholder="Full name" value={newAdmin.full_name} onChange={(e) => setNewAdmin({ ...newAdmin, full_name: e.target.value })} className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 text-xs" />
                <input required placeholder="Username" value={newAdmin.username} onChange={(e) => setNewAdmin({ ...newAdmin, username: e.target.value })} className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 text-xs" />
                <input required type="email" placeholder="Email" value={newAdmin.email} onChange={(e) => setNewAdmin({ ...newAdmin, email: e.target.value })} className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 text-xs" />
                <input required type="password" placeholder="Strong password (12+ chars)" value={newAdmin.password} onChange={(e) => setNewAdmin({ ...newAdmin, password: e.target.value })} className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 text-xs" />
                <select value={newAdmin.role_id} onChange={(e) => setNewAdmin({ ...newAdmin, role_id: e.target.value })} className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 text-xs">
                  {rolesData.roles.map((r) => (
                    <option key={r.id} value={r.id}>{r.display_name} ({r.name})</option>
                  ))}
                </select>
                <button type="submit" className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500">
                  Create Administrator
                </button>
              </form>
            </div>
          )}

          {activeTab === 'roles' && (
            <div className="np-card p-5 space-y-4">
              <h1 className="text-base font-bold">Admin Roles &amp; Permission Matrix</h1>
              <div className="grid gap-4 md:grid-cols-2">
                {rolesData.roles.map((r) => (
                  <div key={r.id} className="rounded-xl border border-[var(--border-subtle)] p-4 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-indigo-500">{r.name}</span>
                      <span className="text-slate-400">Level {r.hierarchy_level}</span>
                    </div>
                    <p className="mt-1 text-slate-500">{r.description}</p>
                    <p className="mt-2 font-mono text-[11px] text-slate-400">
                      Permissions: {r.permission_ids?.length || 0} assigned
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'protocols' && (
            <div className="np-card p-5 space-y-4">
              <h1 className="text-base font-bold">Protocol Catalog Visibility</h1>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] text-slate-500">
                      <th className="py-2">Protocol</th>
                      <th className="py-2">OSI Layer</th>
                      <th className="py-2">Port</th>
                      <th className="py-2">Learners</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {protocolsList.map((p) => (
                      <tr key={p.id} className="border-b border-[var(--border-subtle)]">
                        <td className="py-2 font-semibold">{p.name}</td>
                        <td className="py-2">{p.osi_layer}</td>
                        <td className="py-2 font-mono">{p.default_port || 'N/A'}</td>
                        <td className="py-2 font-mono">{p.learners_count}</td>
                        <td className="py-2">
                          <button type="button" onClick={() => handleToggleProtocol(p.id)} className={`font-semibold ${p.is_published ? 'text-emerald-500' : 'text-slate-400'}`}>
                            {p.is_published ? 'Published' : 'Hidden'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'security' && (
            <div className="space-y-6">
              {secTelemetry?.summary && (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <DashboardCard title="Violations (24h)" value={secTelemetry.summary.violations_24h} icon={Shield} tone="rose" />
                  <DashboardCard title="Active Lockouts" value={secTelemetry.summary.active_blocks} icon={Activity} tone="amber" />
                  <DashboardCard title="OTP Abuse (24h)" value={secTelemetry.summary.otp_abuse_24h} icon={KeyRound} tone="sky" />
                  <DashboardCard title="Login Failures (24h)" value={secTelemetry.summary.login_failures_24h} icon={Users} tone="purple" />
                </div>
              )}

              <div className="grid gap-6 lg:grid-cols-2">
                <div className="np-card p-5 space-y-3">
                  <h2 className="text-sm font-bold">Most Restricted Endpoints (7d)</h2>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[var(--border-subtle)] text-slate-500">
                          <th className="py-2">Endpoint</th>
                          <th className="py-2">Violations</th>
                          <th className="py-2">Unique IPs</th>
                          <th className="py-2">Last Violation</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(secTelemetry?.top_restricted_endpoints || []).map((ep) => (
                          <tr key={ep.endpoint} className="border-b border-[var(--border-subtle)]">
                            <td className="py-2 font-mono">{ep.endpoint}</td>
                            <td className="py-2 font-mono font-semibold text-rose-500">{ep.violations_count}</td>
                            <td className="py-2 font-mono">{ep.unique_ips}</td>
                            <td className="py-2 font-mono text-[11px]">{ep.last_violation_at}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="np-card p-5 space-y-3">
                  <h2 className="text-sm font-bold">Recent Rate-Limit Violations</h2>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[var(--border-subtle)] text-slate-500">
                          <th className="py-2">Timestamp</th>
                          <th className="py-2">Endpoint</th>
                          <th className="py-2">Scope</th>
                          <th className="py-2">IP</th>
                          <th className="py-2">Retry</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(secTelemetry?.recent_violations || []).map((v) => (
                          <tr key={v.id} className="border-b border-[var(--border-subtle)]">
                            <td className="py-2 font-mono text-[11px]">{v.created_at}</td>
                            <td className="py-2 font-mono">{v.endpoint}</td>
                            <td className="py-2">{v.scope}</td>
                            <td className="py-2 font-mono">{v.ip_address}</td>
                            <td className="py-2 font-mono">{v.retry_after}s</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <div className="np-card p-5 space-y-3">
                <h2 className="text-sm font-bold">Recent Suspicious Security Activity</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--border-subtle)] text-slate-500">
                        <th className="py-2">Timestamp</th>
                        <th className="py-2">Event</th>
                        <th className="py-2">Severity</th>
                        <th className="py-2">Description</th>
                        <th className="py-2">IP</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(secTelemetry?.suspicious_activity || []).map((s) => (
                        <tr key={s.id} className="border-b border-[var(--border-subtle)]">
                          <td className="py-2 font-mono text-[11px]">{s.created_at}</td>
                          <td className="py-2 font-mono text-indigo-500">{s.event_type}</td>
                          <td className="py-2">{s.severity}</td>
                          <td className="py-2">{s.description}</td>
                          <td className="py-2 font-mono">{s.ip_address}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'audit-logs' && (
            <div className="np-card p-5 space-y-4">
              <h1 className="text-base font-bold">Immutable Admin Audit Logs</h1>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] text-slate-500">
                      <th className="py-2">Timestamp</th>
                      <th className="py-2">Admin</th>
                      <th className="py-2">Action</th>
                      <th className="py-2">Details</th>
                      <th className="py-2">IP</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditLogs.map((l) => (
                      <tr key={l.id} className="border-b border-[var(--border-subtle)]">
                        <td className="py-2 font-mono text-[11px]">{l.created_at}</td>
                        <td className="py-2">{l.admin_email || 'System'}</td>
                        <td className="py-2 font-mono text-indigo-500">{l.action}</td>
                        <td className="py-2">{l.details}</td>
                        <td className="py-2 font-mono">{l.ip_address}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'settings' && (
            <form onSubmit={handleSaveSettings} className="np-card max-w-xl p-5 space-y-4">
              <h1 className="text-base font-bold">Admin Security Settings</h1>
              {Object.entries(secSettings).map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-4 text-xs">
                  <label htmlFor={`sec-${k}`} className="font-mono font-medium">{k}</label>
                  <input
                    id={`sec-${k}`}
                    type="number"
                    value={v}
                    onChange={(e) => setSecSettings({ ...secSettings, [k]: e.target.value })}
                    className="w-28 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-1.5 font-mono"
                  />
                </div>
              ))}
              <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500">
                Save Security Settings
              </button>
            </form>
          )}
        </main>
      </div>
    </div>
  );
}
