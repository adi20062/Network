import { Link, NavLink } from 'react-router-dom';
import {
  Activity,
  Bitcoin,
  BookOpen,
  Boxes,
  Coins,
  Cpu,
  FileCode2,
  Flag,
  Hash,
  Layers,
  ShieldCheck,
} from 'lucide-react';
import Breadcrumbs from '../../components/seo/Breadcrumbs';

const BTC_SUBNAV = [
  { to: '/bitcoin', label: 'Bitcoin Explorer', icon: Bitcoin, end: true },
  { to: '/bitcoin/lessons', label: '18 Lessons', icon: BookOpen },
  { to: '/bitcoin/algorithms/sha256', label: 'SHA-256 3D', icon: Hash },
  { to: '/bitcoin/algorithms/merkle-tree', label: 'Merkle Tree 3D', icon: Boxes },
  { to: '/bitcoin/algorithms/signature', label: 'BIP340 Schnorr 3D', icon: ShieldCheck },
  { to: '/bitcoin/algorithms/utxo', label: 'UTXO 3D', icon: Coins },
  { to: '/bitcoin/algorithms/transaction', label: 'Tx Builder 3D', icon: FileCode2 },
  { to: '/bitcoin/mempool', label: 'Mempool & Fees', icon: Layers },
  { to: '/bitcoin/algorithms/mining', label: 'Mining PoW 3D', icon: Cpu },
  { to: '/bitcoin/algorithms/blockchain', label: 'Blockchain 3D', icon: Boxes },
  { to: '/bitcoin/simulator', label: 'P2P Network 3D', icon: Activity },
  { to: '/bitcoin/final-lab', label: 'Final Lab', icon: Flag },
];

/**
 * Integrates seamlessly inside HybridShell (same Header, Sidebar & Footer as Simulators).
 */
export default function BitcoinShell({ children, title = 'BITCOIN EXPLORER', breadcrumbs = null }) {
  return (
    <div className="space-y-5">
      {Array.isArray(breadcrumbs) && breadcrumbs.length > 0 && <Breadcrumbs items={breadcrumbs} />}
      <div className="rounded-2xl border border-amber-500/25 bg-[var(--bg-card)] p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-500">
              <Bitcoin className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-extrabold tracking-wide text-slate-900 dark:text-white">{title}</p>
              <p className="text-[11px] text-amber-600 dark:text-amber-400">
                Real Cryptographic &amp; Consensus Engine &bull; Interactive 3D Visualization Lab
              </p>
            </div>
          </div>
          <Link
            to="/bitcoin/algorithms/sha256"
            className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
          >
            Open 3D Algorithm Lab &rarr;
          </Link>
        </div>

        <nav className="mt-3 flex flex-wrap gap-1.5" aria-label="Bitcoin workspace navigation">
          {BTC_SUBNAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={Boolean(item.end)}
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    isActive
                      ? 'bg-amber-500 text-slate-950 shadow-xs'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
                  }`
                }
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="space-y-6">{children}</div>
    </div>
  );
}
