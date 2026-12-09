import { Link, NavLink } from 'react-router-dom';
import {
  Activity,
  Binary,
  Bitcoin,
  Bookmark,
  Code2,
  Cpu,
  FlaskConical,
  FolderGit2,
  GraduationCap,
  KeyRound,
  Layers,
  LayoutDashboard,
  Network,
  Settings,
  ShieldAlert,
  ShieldCheck,
  TerminalSquare,
  UserCog,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/hooks';
import BrandLogo from '../brand/BrandLogo';

const NAV_GROUPS = [
  {
    title: 'Core Learning',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/netpro-ai', label: 'NETPRO AI Tutor', icon: ShieldCheck },
      { to: '/protocols', label: '40 Protocols', icon: Network },
      { to: '/bookmarks', label: 'Bookmarks', icon: Bookmark },
      { to: '/exams', label: '204 Exam Scenarios', icon: GraduationCap },
    ],
  },
  {
    title: 'Simulators & Labs',
    items: [
      { to: '/simulators/topology', label: 'Topology Simulator', icon: Layers },
      { to: '/simulators/protocols', label: '34 Protocol Simulators', icon: Activity },
      { to: '/bitcoin', label: 'Bitcoin Learning Center', icon: Bitcoin },
      { to: '/packet-inspector', label: 'Packet Inspector', icon: Binary },
      { to: '/web-dev-lab', label: 'Web Dev Lab', icon: FlaskConical },
    ],
  },
  {
    title: 'Code, APIs & Tools',
    items: [
      { to: '/languages', label: '30 Languages', icon: Code2 },
      { to: '/technologies', label: '10 API Technologies', icon: Cpu },
      { to: '/api-playground', label: 'API Playground', icon: TerminalSquare },
      { to: '/tools', label: '20 Network Tools', icon: Wrench },
      { to: '/projects', label: 'Guided Projects', icon: FolderGit2 },
    ],
  },
  {
    title: 'Identity & Security',
    items: [
      { to: '/profile', label: 'Profile Settings', icon: UserCog },
      { to: '/security-settings', label: 'Security & 2FA', icon: KeyRound },
      { to: '/settings', label: 'Preferences', icon: Settings },
    ],
  },
];

export default function Sidebar({ isOpen, onClose }) {
  const { isAdmin, hasPermission } = useAuth();
  const canAccessAdmin =
    isAdmin ||
    hasPermission(['admin.dashboard.view', 'users.view', 'roles.view', 'audit.view']);

  const renderLink = ({ to, label, icon: Icon }) => (
    <NavLink
      key={to}
      to={to}
      onClick={onClose}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
          isActive
            ? 'bg-cyan-600 text-white shadow-xs'
            : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/70'
        }`
      }
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span>{label}</span>
    </NavLink>
  );

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-xs lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:static lg:translate-x-0 dark:border-slate-800 dark:bg-slate-950 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
          <Link to="/dashboard" onClick={onClose} className="focus:outline-none">
            <BrandLogo variant="horizontal" size="sm" showSubtitle subtitle="Protocol & Security Lab" />
          </Link>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close sidebar"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-4 overflow-y-auto p-3" aria-label="Main navigation">
          {NAV_GROUPS.map((group) => (
            <div key={group.title} className="space-y-1">
              <p className="px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {group.title}
              </p>
              {group.items.map(renderLink)}
            </div>
          ))}

          {canAccessAdmin && (
            <div className="space-y-1 border-t border-slate-200 pt-3 dark:border-slate-800">
              <p className="px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Administration
              </p>
              {renderLink({ to: '/admin', label: 'Admin Identity Console', icon: ShieldAlert })}
            </div>
          )}
        </nav>
      </aside>
    </>
  );
}
