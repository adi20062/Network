import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Ban,
  CheckCircle2,
  Database,
  Eye,
  KeyRound,
  Plus,
  RotateCcw,
  Search,
  Shield,
  ShieldAlert,
  Trash2,
  Users,
} from 'lucide-react';
import { platformApi, protocolsApi } from '../services/platformApi';
import { useAuth, useToast } from '../context/hooks';
import DashboardCard from '../components/ui/DashboardCard';
import ChartCard from '../components/ui/ChartCard';
import DataTable from '../components/ui/DataTable';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';
import { SkeletonDashboard } from '../components/ui/Skeleton';
import AdminAiSection from '../components/admin/AdminAiSection';

const ADMIN_TABS = [
  { id: 'analytics', label: 'Analytics & Activity' },
  { id: 'users', label: 'Users Management' },
  { id: 'roles', label: 'Roles & Permissions' },
  { id: 'security', label: 'Audit Logs & Security' },
  { id: 'ai', label: 'NETPRO AI' },
  { id: 'protocols', label: 'Protocols & Categories' },
  { id: 'catalogs', label: 'Languages, APIs & Projects' },
  { id: 'questions', label: 'Exam Questions' },
  { id: 'settings', label: 'Settings' },
];

export default function AdminPage() {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState('analytics');
  const [loading, setLoading] = useState(true);

  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [selectedRoleId, setSelectedRoleId] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [securityEvents, setSecurityEvents] = useState([]);
  const [securityAnalytics, setSecurityAnalytics] = useState(null);
  const [protocols, setProtocols] = useState([]);
  const [categories, setCategories] = useState([]);
  const [languages, setLanguages] = useState([]);
  const [technologies, setTechnologies] = useState([]);
  const [projects, setProjects] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [examCategories, setExamCategories] = useState([]);
  const [settings, setSettings] = useState([]);

  // Filters & details
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState('');
  const [userDetail, setUserDetail] = useState(null);

  const [modalMode, setModalMode] = useState(null); // 'protocol' | 'question' | 'category' | 'role'
  const [newProtocol, setNewProtocol] = useState({
    category_id: 1,
    name: '',
    slug: '',
    acronym: '',
    osi_layer: 'Application',
    tcp_ip_layer: 'Application',
    default_port: '',
    difficulty: 'Intermediate',
    summary: '',
  });
  const [newQuestion, setNewQuestion] = useState({
    exam_category_id: 1,
    topic: '',
    difficulty: 'Intermediate',
    question_text: '',
    explanation: '',
    options: ['', '', '', ''],
    correct_index: 0,
  });
  const [newCategory, setNewCategory] = useState({ name: '', slug: '', description: '' });
  const [newRole, setNewRole] = useState({ name: '', display_name: '', description: '', hierarchy_level: 30 });

  const loadFilteredUsers = useCallback(async (search = '', role = '', status = '') => {
    try {
      const res = await platformApi.adminUsers({ search, role, status, limit: 50 });
      setUsers(res.data?.items || []);
    } catch (err) {
      toast.error(err.message || 'Unable to filter users.');
    }
  }, [toast]);

  useEffect(() => {
    let active = true;
    Promise.all([
      platformApi.adminOverview(),
      platformApi.adminUsers({ limit: 50 }),
      platformApi.adminRoles().catch(() => ({ data: { items: [] } })),
      platformApi.adminPermissions().catch(() => ({ data: { items: [] } })),
      platformApi.adminAuditLogs({ limit: 40 }).catch(() => ({ data: { items: [] } })),
      platformApi.adminSecurityEvents({ limit: 40 }).catch(() => ({ data: { items: [] } })),
      platformApi.adminSecurityAnalytics({ limit: 25 }).catch(() => ({ data: null })),
      protocolsApi.list({ all: true, limit: 60 }),
      protocolsApi.categories(),
      platformApi.languages({ limit: 50 }),
      platformApi.technologies({ limit: 30 }),
      platformApi.projects(),
      platformApi.adminQuestions({ limit: 30 }),
      platformApi.examCategories(),
      platformApi.adminSettings().catch(() => ({ data: { items: [] } })),
    ])
      .then(([ovRes, usrRes, roleRes, permRes, auditRes, secRes, secAnalyticsRes, protRes, catRes, langRes, techRes, projRes, qRes, ecRes, setRes]) => {
        if (!active) return;
        setOverview(ovRes.data);
        setUsers(usrRes.data?.items || []);
        const roleList = roleRes.data?.items || roleRes.data?.roles || [];
        setRoles(roleList);
        if (roleList.length > 0) setSelectedRoleId(roleList[0].id);
        setPermissions(permRes.data?.items || permRes.data?.permissions || []);
        setAuditLogs(auditRes.data?.items || []);
        setSecurityEvents(secRes.data?.items || []);
        setSecurityAnalytics(secAnalyticsRes?.data || null);
        setProtocols(protRes.data?.items || []);
        setCategories(catRes.data?.items || []);
        setLanguages(langRes.data?.items || []);
        setTechnologies(techRes.data?.items || []);
        setProjects(projRes.data?.items || []);
        setQuestions(qRes.data?.items || []);
        setExamCategories(ecRes.data?.items || []);
        setSettings(setRes.data?.items || []);
      })
      .catch((err) => {
        if (active) toast.error(err.message || 'Failed to load admin console.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [toast]);

  const handleRoleChange = async (userId, role) => {
    try {
      await platformApi.adminUpdateUserRole(userId, role);
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, roles: [role] } : u)));
      toast.success('Role updated.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleStatusChange = async (userId, status) => {
    try {
      await platformApi.adminUpdateUserStatus(userId, status);
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, status, account_status: status } : u)));
      toast.success('Status updated.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleSuspendUser = async (userId) => {
    try {
      await platformApi.adminSuspendUser(userId, 'Suspended by administrator');
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, status: 'suspended', account_status: 'suspended' } : u)));
      toast.info('User suspended and active sessions revoked.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleRestoreUser = async (userId) => {
    try {
      await platformApi.adminRestoreUser(userId);
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, status: 'active', account_status: 'active' } : u)));
      toast.success('User restored to active status.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleInspectUser = async (userId) => {
    try {
      const res = await platformApi.adminUserDetail(userId);
      setUserDetail(res.data);
    } catch (err) {
      toast.error(err.message || 'Failed to inspect user.');
    }
  };

  const handleCreateRole = async (e) => {
    e.preventDefault();
    try {
      await platformApi.adminCreateRole(newRole);
      const roleRes = await platformApi.adminRoles();
      const list = roleRes.data?.items || roleRes.data?.roles || [];
      setRoles(list);
      setNewRole({ name: '', display_name: '', description: '', hierarchy_level: 30 });
      setModalMode(null);
      toast.success('Role created.');
    } catch (err) {
      toast.error(err.message || 'Unable to create role.');
    }
  };

  const handleDeleteRole = async (roleId) => {
    try {
      await platformApi.adminDeleteRole(roleId);
      const next = roles.filter((r) => r.id !== roleId);
      setRoles(next);
      if (selectedRoleId === roleId && next.length > 0) {
        setSelectedRoleId(next[0].id);
      }
      toast.info('Role deleted.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleToggleRolePermission = async (roleObj, perm) => {
    const currentlyHas = (roleObj.permissions || []).some((p) => p.id === perm.id);
    try {
      if (currentlyHas) {
        await platformApi.adminRevokeRolePermission(roleObj.id, perm.id);
      } else {
        await platformApi.adminAssignRolePermission(roleObj.id, perm.id);
      }
      const roleRes = await platformApi.adminRoles();
      setRoles(roleRes.data?.items || roleRes.data?.roles || []);
      toast.success(currentlyHas ? `Revoked ${perm.name}` : `Assigned ${perm.name}`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleCreateProtocol = async (e) => {
    e.preventDefault();
    try {
      const res = await protocolsApi.create(newProtocol);
      setProtocols((prev) => [res.data.protocol, ...prev]);
      setModalMode(null);
      toast.success('Protocol created.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleCreateQuestion = async (e) => {
    e.preventDefault();
    try {
      await platformApi.adminCreateQuestion(newQuestion);
      const qRes = await platformApi.adminQuestions({ limit: 30 });
      setQuestions(qRes.data?.items || []);
      setModalMode(null);
      toast.success('Exam question added.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    try {
      await platformApi.adminCreateCategory(newCategory);
      const catRes = await protocolsApi.categories();
      setCategories(catRes.data?.items || []);
      setModalMode(null);
      toast.success('Category added.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleToggleSetting = async (key, val) => {
    try {
      const res = await platformApi.adminUpdateSettings({ [key]: val === 'true' ? 'false' : 'true' });
      setSettings(res.data?.items || []);
      toast.success('Platform setting saved.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (loading) return <SkeletonDashboard label="Loading administration console..." />;

  const selectedRole = roles.find((r) => r.id === selectedRoleId) || roles[0] || null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Admin Identity &amp; Platform Console
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Permission-enforced control over users, RBAC roles, audit logs, security events, and learning content.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setModalMode('protocol')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
          >
            <Plus className="h-3.5 w-3.5" /> Add Protocol
          </button>
          <button
            type="button"
            onClick={() => setModalMode('question')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            <Plus className="h-3.5 w-3.5" /> Add Question
          </button>
          <button
            type="button"
            onClick={() => setModalMode('category')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold dark:border-slate-700"
          >
            <Plus className="h-3.5 w-3.5" /> Add Category
          </button>
          {hasPermission('roles.manage') && (
            <button
              type="button"
              onClick={() => setModalMode('role')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 px-3 py-2 text-xs font-semibold text-emerald-500 hover:bg-emerald-500/10"
            >
              <Shield className="h-3.5 w-3.5" /> New Role
            </button>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <DashboardCard title="Users" value={overview?.counts?.users ?? 0} subtitle={`${overview?.counts?.active_users ?? 0} active`} icon={Users} tone="sky" />
        <DashboardCard title="Protocols" value={overview?.counts?.protocols ?? 0} subtitle={`${overview?.counts?.categories ?? 0} categories`} icon={Database} tone="emerald" />
        <DashboardCard title="RBAC Roles & Perms" value={`${roles.length} / ${permissions.length}`} subtitle="Permission guarded" icon={KeyRound} tone="indigo" />
        <DashboardCard title="Exam Bank" value={overview?.counts?.exam_questions ?? 0} subtitle={`${overview?.counts?.exam_attempts ?? 0} attempts`} icon={Activity} tone="amber" />
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2 dark:border-slate-800">
        {ADMIN_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold ${
              tab === t.id ? 'bg-cyan-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'analytics' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <ChartCard
            title="Protocols per Category"
            items={(overview?.category_breakdown || []).map((c) => ({ label: c.label, value: Number(c.value) || 0 }))}
          />
          <DataTable
            columns={[
              { key: 'action', label: 'Action', render: (r) => <Badge tone="sky">{r.action}</Badge> },
              { key: 'description', label: 'Details' },
              { key: 'username', label: 'Actor' },
            ]}
            data={overview?.recent_activity || []}
          />
        </div>
      )}

      {tab === 'users' && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadFilteredUsers(userSearch, userRoleFilter, userStatusFilter);
            }}
            className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="relative flex-1 min-w-52">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search name, username, or email..."
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <select
              value={userRoleFilter}
              onChange={(e) => setUserRoleFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="">All Roles</option>
              {roles.map((r) => (
                <option key={r.name} value={r.name}>{r.display_name || r.name} ({r.name})</option>
              ))}
            </select>
            <select
              value={userStatusFilter}
              onChange={(e) => setUserStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="">All Statuses</option>
              <option value="active">Active</option>
              <option value="pending_verification">Pending Verification</option>
              <option value="suspended">Suspended</option>
              <option value="locked">Locked</option>
              <option value="disabled">Disabled</option>
            </select>
            <button
              type="submit"
              className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
            >
              Filter
            </button>
          </form>

          <DataTable
            columns={[
              {
                key: 'full_name',
                label: 'User',
                render: (row) => (
                  <div>
                    <p className="font-semibold">{row.full_name}</p>
                    <p className="text-[11px] text-slate-500">@{row.username}</p>
                  </div>
                ),
              },
              { key: 'email', label: 'Email' },
              {
                key: 'roles',
                label: 'Role',
                render: (row) => (
                  <select
                    value={row.roles?.[0] || 'student'}
                    onChange={(e) => handleRoleChange(row.id, e.target.value)}
                    className="rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    {(roles.length > 0
                      ? roles
                      : [
                          { name: 'student', display_name: 'Student' },
                          { name: 'premium_student', display_name: 'Premium Student' },
                          { name: 'admin', display_name: 'Admin' },
                        ]
                    ).map((r) => (
                      <option key={r.name} value={r.name}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                ),
              },
              {
                key: 'status',
                label: 'Status',
                render: (row) => (
                  <select
                    value={row.account_status || row.status || 'active'}
                    onChange={(e) => handleStatusChange(row.id, e.target.value)}
                    className="rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="active">active</option>
                    <option value="pending_verification">pending_verification</option>
                    <option value="suspended">suspended</option>
                    <option value="locked">locked</option>
                    <option value="disabled">disabled</option>
                    <option value="inactive">inactive</option>
                  </select>
                ),
              },
              {
                key: 'two_factor_enabled',
                label: '2FA',
                render: (row) => (
                  <Badge tone={row.two_factor_enabled ? 'emerald' : 'slate'}>
                    {row.two_factor_enabled ? 'On' : 'Off'}
                  </Badge>
                ),
              },
              {
                key: 'actions',
                label: 'Controls',
                render: (row) => (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleInspectUser(row.id)}
                      className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-[11px] hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                    >
                      <Eye className="h-3 w-3" /> Details
                    </button>
                    {(row.account_status || row.status) === 'suspended' ? (
                      <button
                        type="button"
                        onClick={() => handleRestoreUser(row.id)}
                        className="inline-flex items-center gap-1 rounded border border-emerald-500/40 px-2 py-1 text-[11px] text-emerald-500 hover:bg-emerald-500/10"
                      >
                        <RotateCcw className="h-3 w-3" /> Restore
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSuspendUser(row.id)}
                        className="inline-flex items-center gap-1 rounded border border-rose-500/40 px-2 py-1 text-[11px] text-rose-500 hover:bg-rose-500/10"
                      >
                        <Ban className="h-3 w-3" /> Suspend
                      </button>
                    )}
                  </div>
                ),
              },
            ]}
            data={users}
          />
        </div>
      )}

      {tab === 'roles' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between pb-2">
              <h2 className="text-sm font-bold">System &amp; Custom Roles</h2>
              {hasPermission('roles.manage') && (
                <button
                  type="button"
                  onClick={() => setModalMode('role')}
                  className="text-xs font-semibold text-cyan-500 hover:underline"
                >
                  + Add Role
                </button>
              )}
            </div>
            <div className="space-y-1.5">
              {roles.map((r) => (
                <div
                  key={r.id}
                  className={`flex items-center justify-between rounded-lg border p-2.5 text-xs ${
                    selectedRole?.id === r.id
                      ? 'border-cyan-500 bg-cyan-500/10'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedRoleId(r.id)}
                    className="flex-1 text-left"
                  >
                    <p className="font-semibold text-slate-900 dark:text-slate-100">{r.display_name || r.name}</p>
                    <p className="text-[11px] text-slate-500">
                      {r.name} &bull; Lvl {r.hierarchy_level ?? 0} &bull; {(r.permissions || []).length} perms
                    </p>
                  </button>
                  {!r.is_system && (
                    <button
                      type="button"
                      onClick={() => handleDeleteRole(r.id)}
                      className="rounded p-1 text-rose-500 hover:bg-rose-500/10"
                      title="Delete custom role"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
            {selectedRole ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      Permissions for &ldquo;{selectedRole.display_name || selectedRole.name}&rdquo; ({selectedRole.name})
                    </h2>
                    <p className="text-xs text-slate-500">{selectedRole.description}</p>
                  </div>
                  {selectedRole.name === 'super_admin' && (
                    <Badge tone="emerald">Protected Full Access</Badge>
                  )}
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {permissions.map((perm) => {
                    const checked =
                      selectedRole.name === 'super_admin' ||
                      (selectedRole.permissions || []).some((p) => p.id === perm.id);
                    return (
                      <label
                        key={perm.id}
                        className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 p-2.5 text-xs hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-950"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={selectedRole.name === 'super_admin'}
                          onChange={() => handleToggleRolePermission(selectedRole, perm)}
                          className="mt-0.5 rounded border-slate-300"
                        />
                        <div>
                          <p className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                            {perm.name}
                          </p>
                          <p className="text-[11px] text-slate-500">{perm.description || perm.module}</p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </>
            ) : (
              <p className="text-xs text-slate-500">Select a role to view or manage permissions.</p>
            )}
          </div>
        </div>
      )}

      {tab === 'security' && (
        <div className="space-y-6">
          {securityAnalytics?.summary && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <DashboardCard title="Rate-Limit Violations (24h)" value={securityAnalytics.summary.violations_24h} icon={ShieldAlert} tone="rose" />
              <DashboardCard title="Active Lockouts" value={securityAnalytics.summary.active_blocks} icon={Ban} tone="amber" />
              <DashboardCard title="OTP Abuse Events (24h)" value={securityAnalytics.summary.otp_abuse_24h} icon={KeyRound} tone="sky" />
              <DashboardCard title="Login Failures (24h)" value={securityAnalytics.summary.login_failures_24h} icon={Activity} tone="purple" />
            </div>
          )}

          {securityAnalytics && (
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="space-y-3">
                <h2 className="flex items-center gap-2 text-sm font-bold">
                  <Activity className="h-4 w-4 text-amber-500" /> Most Restricted Endpoints (7d)
                </h2>
                <DataTable
                  columns={[
                    { key: 'endpoint', label: 'Endpoint', render: (r) => <span className="font-mono text-xs">{r.endpoint}</span> },
                    { key: 'violations_count', label: 'Violations' },
                    { key: 'unique_ips', label: 'Unique IPs' },
                    { key: 'last_violation_at', label: 'Last Seen' },
                  ]}
                  data={securityAnalytics.top_restricted_endpoints || []}
                />
              </div>
              <div className="space-y-3">
                <h2 className="flex items-center gap-2 text-sm font-bold">
                  <Shield className="h-4 w-4 text-emerald-500" /> Recent Rate-Limit Blocks
                </h2>
                <DataTable
                  columns={[
                    { key: 'endpoint', label: 'Endpoint', render: (r) => <span className="font-mono text-xs">{r.endpoint}</span> },
                    { key: 'scope', label: 'Scope', render: (r) => <Badge tone="amber">{r.scope}</Badge> },
                    { key: 'ip_address', label: 'IP' },
                    { key: 'retry_after', label: 'Cooldown (s)' },
                  ]}
                  data={securityAnalytics.recent_violations || []}
                />
              </div>
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-3">
              <h2 className="flex items-center gap-2 text-sm font-bold">
                <ShieldAlert className="h-4 w-4 text-rose-500" /> Security Events
              </h2>
              <DataTable
                columns={[
                  { key: 'event_type', label: 'Event', render: (r) => <span className="font-mono text-xs">{r.event_type}</span> },
                  {
                    key: 'severity',
                    label: 'Severity',
                    render: (r) => (
                      <Badge tone={r.severity === 'critical' || r.severity === 'high' ? 'rose' : 'sky'}>
                        {r.severity}
                      </Badge>
                    ),
                  },
                  { key: 'email', label: 'Account' },
                  { key: 'ip_address', label: 'IP' },
                ]}
                data={securityEvents}
              />
            </div>
            <div className="space-y-3">
              <h2 className="flex items-center gap-2 text-sm font-bold">
                <CheckCircle2 className="h-4 w-4 text-cyan-500" /> Immutable Audit Logs
              </h2>
              <DataTable
                columns={[
                  { key: 'action', label: 'Action', render: (r) => <Badge tone="sky">{r.action}</Badge> },
                  { key: 'target_type', label: 'Target' },
                  { key: 'username', label: 'Actor' },
                  { key: 'created_at', label: 'Timestamp' },
                ]}
                data={auditLogs}
              />
            </div>
          </div>
        </div>
      )}

      {tab === 'ai' && <AdminAiSection />}

      {tab === 'protocols' && (
        <div className="space-y-6">
          <DataTable
            columns={[
              { key: 'name', label: 'Protocol' },
              { key: 'osi_layer', label: 'OSI Layer', render: (r) => <Badge tone="sky">{r.osi_layer}</Badge> },
              { key: 'default_port', label: 'Port' },
              {
                key: 'actions',
                label: 'Actions',
                render: (r) => (
                  <button
                    type="button"
                    onClick={async () => {
                      await protocolsApi.remove(r.id);
                      setProtocols((prev) => prev.filter((p) => p.id !== r.id));
                      toast.info('Protocol deleted.');
                    }}
                    className="inline-flex items-center gap-1 text-xs text-rose-500 hover:underline"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                ),
              },
            ]}
            data={protocols}
          />
          <DataTable
            columns={[
              { key: 'name', label: 'Category' },
              { key: 'slug', label: 'Slug' },
              { key: 'protocol_count', label: 'Protocols' },
            ]}
            data={categories}
          />
        </div>
      )}

      {tab === 'catalogs' && (
        <div className="space-y-6">
          <DataTable
            columns={[
              { key: 'name', label: 'Language' },
              { key: 'category', label: 'Category' },
              { key: 'difficulty', label: 'Difficulty' },
            ]}
            data={languages}
          />
          <DataTable
            columns={[
              { key: 'name', label: 'API Technology' },
              { key: 'architecture_style', label: 'Style' },
              { key: 'transport_layer', label: 'Transport' },
            ]}
            data={technologies}
          />
          <DataTable
            columns={[
              { key: 'title', label: 'Project' },
              { key: 'difficulty', label: 'Difficulty' },
              { key: 'protocols_covered', label: 'Protocols' },
            ]}
            data={projects}
          />
        </div>
      )}

      {tab === 'questions' && (
        <DataTable
          columns={[
            { key: 'category_name', label: 'Track' },
            { key: 'topic', label: 'Topic' },
            { key: 'difficulty', label: 'Difficulty' },
            { key: 'question_text', label: 'Question', render: (r) => <span className="line-clamp-1 max-w-md whitespace-normal">{r.question_text}</span> },
            {
              key: 'actions',
              label: 'Delete',
              render: (r) => (
                <button
                  type="button"
                  onClick={async () => {
                    await platformApi.adminDeleteQuestion(r.id);
                    setQuestions((prev) => prev.filter((q) => q.id !== r.id));
                    toast.info('Question deleted.');
                  }}
                  className="text-xs text-rose-500 hover:underline"
                >
                  Delete
                </button>
              ),
            },
          ]}
          data={questions}
        />
      )}

      {tab === 'settings' && (
        <div className="grid gap-3 sm:grid-cols-2">
          {settings
            .filter((s) => s.value_type === 'boolean')
            .map((s) => (
              <div key={s.setting_key} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <div>
                  <p className="text-sm font-semibold">{s.setting_key}</p>
                  <p className="text-xs text-slate-500">{s.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleSetting(s.setting_key, s.setting_value)}
                  className={`rounded-md px-3 py-1 text-xs font-semibold ${
                    s.setting_value === 'true' ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {s.setting_value === 'true' ? 'Enabled' : 'Disabled'}
                </button>
              </div>
            ))}
        </div>
      )}

      {/* Inspect User Detail Modal */}
      <Modal isOpen={Boolean(userDetail)} onClose={() => setUserDetail(null)} title="User Identity Details">
        {userDetail?.user && (
          <div className="space-y-4 text-xs">
            <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
              <p className="font-bold text-slate-900 dark:text-slate-100">{userDetail.user.full_name}</p>
              <p className="text-slate-500">@{userDetail.user.username} &bull; {userDetail.user.email}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Badge tone="sky">{userDetail.user.account_status}</Badge>
                <Badge tone={userDetail.user.email_verified ? 'emerald' : 'amber'}>
                  {userDetail.user.email_verified ? 'Verified' : 'Unverified'}
                </Badge>
                <Badge tone={userDetail.user.two_factor_enabled ? 'emerald' : 'slate'}>
                  {userDetail.user.two_factor_enabled ? '2FA Enabled' : '2FA Off'}
                </Badge>
              </div>
              <p className="mt-2 text-slate-500">
                Failed logins: {userDetail.user.failed_login_attempts ?? 0} &bull; Last IP: {userDetail.user.last_login_ip || 'N/A'}
              </p>
            </div>
            <div>
              <p className="mb-1.5 font-semibold">Recent Security Events</p>
              <div className="max-h-48 space-y-1.5 overflow-y-auto">
                {(userDetail.security_events || []).map((ev, idx) => (
                  <div key={idx} className="flex items-center justify-between rounded bg-slate-100 px-2.5 py-1.5 dark:bg-slate-950">
                    <span className="font-mono">{ev.event_type}</span>
                    <span className="text-slate-500">{ev.created_at}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>

      <Modal isOpen={modalMode === 'role'} onClose={() => setModalMode(null)} title="Create RBAC Role">
        <form onSubmit={handleCreateRole} className="space-y-3 text-xs">
          <input required placeholder="Machine Name (e.g., lab_reviewer)" value={newRole.name} onChange={(e) => setNewRole((r) => ({ ...r, name: e.target.value }))} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
          <input required placeholder="Display Name (e.g., Lab Reviewer)" value={newRole.display_name} onChange={(e) => setNewRole((r) => ({ ...r, display_name: e.target.value }))} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
          <input type="number" min={1} max={90} placeholder="Hierarchy Level (1-90)" value={newRole.hierarchy_level} onChange={(e) => setNewRole((r) => ({ ...r, hierarchy_level: Number(e.target.value) }))} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
          <textarea rows={2} placeholder="Role description" value={newRole.description} onChange={(e) => setNewRole((r) => ({ ...r, description: e.target.value }))} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
          <button type="submit" className="rounded-lg bg-cyan-600 px-4 py-2 font-semibold text-white">Create Role</button>
        </form>
      </Modal>

      <Modal isOpen={modalMode === 'protocol'} onClose={() => setModalMode(null)} title="Add Protocol">
        <form onSubmit={handleCreateProtocol} className="space-y-3 text-xs">
          <select value={newProtocol.category_id} onChange={(e) => setNewProtocol((p) => ({ ...p, category_id: Number(e.target.value) }))} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950">
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <input required placeholder="Protocol Name" value={newProtocol.name} onChange={(e) => setNewProtocol((p) => ({ ...p, name: e.target.value }))} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
          <input required placeholder="Slug (lowercase-hyphen)" value={newProtocol.slug} onChange={(e) => setNewProtocol((p) => ({ ...p, slug: e.target.value }))} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
          <textarea required rows={3} placeholder="Summary" value={newProtocol.summary} onChange={(e) => setNewProtocol((p) => ({ ...p, summary: e.target.value }))} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
          <button type="submit" className="rounded-lg bg-cyan-600 px-4 py-2 font-semibold text-white">Save Protocol</button>
        </form>
      </Modal>

      <Modal isOpen={modalMode === 'question'} onClose={() => setModalMode(null)} title="Add Exam Question">
        <form onSubmit={handleCreateQuestion} className="space-y-3 text-xs">
          <select value={newQuestion.exam_category_id} onChange={(e) => setNewQuestion((q) => ({ ...q, exam_category_id: Number(e.target.value) }))} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950">
            {examCategories.map((ec) => <option key={ec.id} value={ec.id}>{ec.name}</option>)}
          </select>
          <input required placeholder="Topic" value={newQuestion.topic} onChange={(e) => setNewQuestion((q) => ({ ...q, topic: e.target.value }))} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
          <textarea required rows={2} placeholder="Question text" value={newQuestion.question_text} onChange={(e) => setNewQuestion((q) => ({ ...q, question_text: e.target.value }))} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
          {newQuestion.options.map((opt, idx) => (
            <input
              key={idx}
              required
              placeholder={`Option ${idx + 1}`}
              value={opt}
              onChange={(e) => {
                const next = [...newQuestion.options];
                next[idx] = e.target.value;
                setNewQuestion((q) => ({ ...q, options: next }));
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
            />
          ))}
          <select value={newQuestion.correct_index} onChange={(e) => setNewQuestion((q) => ({ ...q, correct_index: Number(e.target.value) }))} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950">
            <option value={0}>Correct: Option 1</option>
            <option value={1}>Correct: Option 2</option>
            <option value={2}>Correct: Option 3</option>
            <option value={3}>Correct: Option 4</option>
          </select>
          <textarea required rows={2} placeholder="Explanation" value={newQuestion.explanation} onChange={(e) => setNewQuestion((q) => ({ ...q, explanation: e.target.value }))} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
          <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white">Save Question</button>
        </form>
      </Modal>

      <Modal isOpen={modalMode === 'category'} onClose={() => setModalMode(null)} title="Add Protocol Category">
        <form onSubmit={handleCreateCategory} className="space-y-3 text-xs">
          <input required placeholder="Category Name" value={newCategory.name} onChange={(e) => setNewCategory((c) => ({ ...c, name: e.target.value }))} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
          <input required placeholder="Slug" value={newCategory.slug} onChange={(e) => setNewCategory((c) => ({ ...c, slug: e.target.value }))} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
          <textarea rows={2} placeholder="Description" value={newCategory.description} onChange={(e) => setNewCategory((c) => ({ ...c, description: e.target.value }))} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
          <button type="submit" className="rounded-lg bg-cyan-600 px-4 py-2 font-semibold text-white">Save Category</button>
        </form>
      </Modal>
    </div>
  );
}
