import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Bitcoin,
  Bookmark,
  BookOpen,
  CheckCircle2,
  Clock,
  Cpu,
  Flag,
  Hash,
} from 'lucide-react';
import { bitcoinApi } from '../../services/bitcoinApi';
import { useAuth, useToast } from '../../context/hooks';
import BitcoinShell from './BitcoinShell';
import DashboardCard from '../../components/ui/DashboardCard';
import { SkeletonBitcoinOverview } from '../../components/ui/Skeleton';
import SeoHead from '../../components/seo/SeoHead';
import { buildCourseSchema } from '../../config/seoCatalog';

export default function BitcoinOverviewPage() {
  const { isAuthenticated } = useAuth();
  const toast = useToast();
  const [lessons, setLessons] = useState([]);
  const [stats, setStats] = useState({ total_lessons: 18, completed_lessons: 0, overall_percent: 0, next_lesson_number: 1 });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let active = true;
    bitcoinApi
      .overview()
      .then((res) => {
        if (!active) return;
        setLessons(res.data?.lessons || []);
        if (res.data?.stats) setStats(res.data.stats);
        setLoadError(false);
      })
      .catch(() => {
        if (active) {
          setLoadError(true);
          toast.error('Unable to load Bitcoin curriculum from MySQL.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [toast]);

  const handleBookmark = async (lessonId) => {
    if (!isAuthenticated) {
      toast.info('Sign in to bookmark lessons and save progress to your account.');
      return;
    }
    try {
      const res = await bitcoinApi.toggleBookmark(lessonId);
      const bm = Boolean(res.data?.bookmarked);
      setLessons((prev) => prev.map((l) => (l.id === lessonId ? { ...l, is_bookmarked: bm } : l)));
      toast.success(bm ? 'Lesson bookmarked.' : 'Bookmark removed.');
    } catch (err) {
      toast.error(err.message || 'Bookmark failed.');
    }
  };

  const overviewBreadcrumbs = [
    { label: 'Home', to: '/' },
    { label: 'Bitcoin Explorer', to: '/bitcoin' },
  ];

  return (
    <BitcoinShell title="Bitcoin Learning Center" breadcrumbs={overviewBreadcrumbs}>
      <SeoHead
        canonicalPath="/bitcoin"
        breadcrumbs={overviewBreadcrumbs}
        schemas={[
          buildCourseSchema({
            name: 'Bitcoin Learning Center — Cryptography, Consensus & 3D Labs',
            description:
              '18 interactive Bitcoin lessons covering SHA-256, Merkle trees, Schnorr signatures, UTXOs, transactions, mining, and P2P consensus.',
            canonicalPath: '/bitcoin',
          }),
        ]}
      />
      {loading ? (
        <SkeletonBitcoinOverview />
      ) : (
        <>
          <section className="np-ambient-glow rounded-2xl border border-amber-500/25 bg-[var(--bg-card)] p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="space-y-3 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              <Bitcoin className="h-3.5 w-3.5" />
              18 Interactive Lessons &bull; Real Crypto Engine
            </span>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              BITCOIN EXPLORER
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Understand Bitcoin from the inside. Explore cryptography, transactions, mining, blocks and consensus through interactive simulations and realistic 3D algorithm visualizations.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                to={`/bitcoin/lessons/${stats.next_lesson_number || 1}`}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400"
              >
                <span>{stats.completed_lessons > 0 ? `Continue Lesson ${stats.next_lesson_number}` : 'Start Lesson 01'}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/bitcoin/algorithms/sha256"
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-4 py-2.5 text-sm font-semibold hover:bg-[var(--bg-elevated)]"
              >
                <Hash className="h-4 w-4 text-amber-500" />
                <span>3D Algorithm Laboratory</span>
              </Link>
              <Link
                to="/bitcoin/final-lab"
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-4 py-2.5 text-sm font-semibold hover:bg-[var(--bg-elevated)]"
              >
                <Flag className="h-4 w-4 text-emerald-500" />
                <span>Final Payment Lab</span>
              </Link>
            </div>
          </div>

          <div className="w-full max-w-sm rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-5">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span>Your Bitcoin Curriculum Progress</span>
              <span className="font-mono text-amber-500">{stats.overall_percent}%</span>
            </div>
            <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-amber-500 transition-all duration-300"
                style={{ width: `${stats.overall_percent}%` }}
              />
            </div>
            <p className="mt-2.5 text-xs text-[var(--text-muted)]">
              {isAuthenticated
                ? `${stats.completed_lessons} of ${stats.total_lessons} lessons completed (saved in MySQL).`
                : 'Exploring as guest. Sign in to save lesson progress & bookmarks.'}
            </p>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <DashboardCard title="Curriculum" value={stats.total_lessons} subtitle="All 18 lessons unlocked" icon={BookOpen} tone="amber" />
        <DashboardCard title="Algorithms Lab" value={9} subtitle="SHA-256, Schnorr, Merkle, PoW" icon={Hash} tone="cyan" />
        <DashboardCard title="Network Simulator" value="8 Nodes" subtitle="Synchronized relay & mempools" icon={Activity} tone="indigo" />
        <DashboardCard title="Mining Lab" value="Real PoW" subtitle="80-byte double-SHA256 headers" icon={Cpu} tone="emerald" />
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold">All 18 Interactive Bitcoin Lessons</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Every lesson is freely accessible and connects directly to interactive cryptographic labs.
            </p>
          </div>
        </div>

        {loadError && lessons.length === 0 ? (
          <div className="np-card p-6 text-sm text-[var(--text-secondary)]">
            Unable to load Bitcoin lessons right now. Please check your backend connection and refresh the page.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {lessons.map((lesson) => (
              <div key={lesson.id} className="np-card-interactive flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-amber-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-600 dark:text-amber-400">
                        {String(lesson.lesson_number).padStart(2, '0')}
                      </span>
                      <span className="rounded bg-[var(--bg-elevated)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                        {lesson.badge_label}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleBookmark(lesson.id)}
                      aria-label={lesson.is_bookmarked ? 'Remove bookmark' : 'Bookmark lesson'}
                      className={`rounded-lg p-1 ${lesson.is_bookmarked ? 'text-amber-500' : 'text-slate-400 hover:text-amber-500'}`}
                    >
                      <Bookmark className={`h-4 w-4 ${lesson.is_bookmarked ? 'fill-current' : ''}`} />
                    </button>
                  </div>

                  <Link to={`/bitcoin/lessons/${lesson.lesson_number}`} className="mt-3 block group">
                    <h3 className="text-sm font-bold group-hover:text-amber-500">{lesson.title}</h3>
                  </Link>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">{lesson.summary}</p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-xs">
                  <div className="flex items-center gap-3 text-[var(--text-muted)]">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {lesson.estimated_minutes}m
                    </span>
                    {lesson.is_completed && (
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-500">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Done
                      </span>
                    )}
                  </div>
                  <Link
                    to={`/bitcoin/lessons/${lesson.lesson_number}`}
                    className="font-semibold text-amber-600 hover:underline dark:text-amber-400"
                  >
                    Open Lesson &rarr;
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
        </>
      )}
    </BitcoinShell>
  );
}
