import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Bookmark,
  CheckCircle2,
  Flame,
  FolderGit2,
  Network,
  RefreshCw,
  Settings,
  Sparkles,
} from 'lucide-react';
import { useAuth, useToast } from '../context/hooks';
import { platformApi, protocolsApi } from '../services/platformApi';
import { usersApi } from '../services/authApi';
import DashboardCard from '../components/ui/DashboardCard';
import ChartCard from '../components/ui/ChartCard';
import ProtocolCard from '../components/ui/ProtocolCard';
import DataTable from '../components/ui/DataTable';
import Badge from '../components/ui/Badge';
import { SkeletonDashboard } from '../components/ui/Skeleton';

export default function DashboardPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [summary, setSummary] = useState(null);
  const [protocols, setProtocols] = useState([]);
  const [activity, setActivity] = useState([]);

  const loadDashboardPayload = useCallback(() => {
    return Promise.all([
      platformApi.learningSummary(),
      protocolsApi.list({ limit: 4, page: 1 }),
      usersApi.getActivity(),
    ]).then(([sumRes, protRes, actRes]) => {
      setSummary(sumRes.data);
      setProtocols(protRes.data?.items || []);
      setActivity(actRes.data?.items || []);
    });
  }, []);

  const fetchDashboard = () => {
    setLoading(true);
    setLoadError(null);
    loadDashboardPayload()
      .catch((err) => {
        const msg = err.message || 'Failed to load dashboard data.';
        setLoadError(msg);
        toast.error(msg);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    let active = true;
    loadDashboardPayload()
      .catch((err) => {
        if (active) {
          const msg = err.message || 'Failed to load dashboard data.';
          setLoadError(msg);
          toast.error(msg);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [loadDashboardPayload, toast]);

  const handleBookmark = async (id) => {
    try {
      const res = await protocolsApi.toggleBookmark(id);
      const bookmarked = Boolean(res.data?.bookmarked);
      setProtocols((prev) => prev.map((p) => (p.id === id ? { ...p, is_bookmarked: bookmarked } : p)));
      setSummary((prev) =>
        prev
          ? {
              ...prev,
              recommended_protocols: (prev.recommended_protocols || []).map((p) =>
                p.id === id ? { ...p, is_bookmarked: bookmarked } : p
              ),
              bookmarks_count: Math.max(0, (prev.bookmarks_count || 0) + (bookmarked ? 1 : -1)),
            }
          : prev
      );
      toast.success(bookmarked ? 'Protocol bookmarked.' : 'Bookmark removed.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (loading) {
    return <SkeletonDashboard />;
  }

  const totalProtoCount = summary?.total_protocols ?? 40;

  const chartItems = (summary?.osi_breakdown || []).map((item) => ({
    label: item.label,
    value: Number(item.count) || 0,
  }));

  const activityColumns = [
    { key: 'action', label: 'Event', render: (row) => <Badge tone="cyan">{row.action}</Badge> },
    { key: 'description', label: 'Details', cellClassName: 'whitespace-normal max-w-md' },
    {
      key: 'created_at',
      label: 'Timestamp',
      render: (row) => new Date(row.created_at).toLocaleString(),
    },
  ];

  const cardActionLink = (to, label) => (
    <Link to={to} className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-600 hover:underline dark:text-cyan-400">
      <span>{label}</span>
      <ArrowRight className="h-3 w-3" />
    </Link>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Welcome back, {user?.full_name}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Track protocol mastery, active streak, guided projects, and certification exam scores.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/netpro-ai"
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3.5 py-2 text-xs font-semibold text-cyan-600 hover:bg-cyan-500/20 dark:text-cyan-400"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Ask NETPRO AI
          </Link>
          <Link
            to="/settings"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Settings className="h-3.5 w-3.5" />
            Preferences
          </Link>
          <Link
            to="/protocols"
            className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
          >
            <Network className="h-4 w-4" />
            Explore {totalProtoCount} Protocols
          </Link>
        </div>
      </div>

      {loadError && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-xs text-rose-500">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={fetchDashboard}
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white hover:bg-rose-500"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Retry
          </button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <DashboardCard
          title="Protocol Progress"
          value={`${summary?.completed_protocols ?? 0}/${totalProtoCount}`}
          subtitle={`${summary?.completion_rate ?? 0}% complete`}
          icon={CheckCircle2}
          tone="emerald"
          action={cardActionLink('/protocols', 'Continue curriculum')}
        />
        <DashboardCard
          title="Learning Streak"
          value={`${summary?.learning_streak_days ?? 0} day(s)`}
          subtitle={`${summary?.study_minutes ?? 0} study min logged`}
          icon={Flame}
          tone="amber"
          action={cardActionLink('/simulators/protocols', 'Run simulator')}
        />
        <DashboardCard
          title="Bookmarks"
          value={summary?.bookmarks_count ?? 0}
          subtitle="Saved protocols"
          icon={Bookmark}
          tone="cyan"
          action={cardActionLink('/bookmarks', 'Open bookmarks')}
        />
        <DashboardCard
          title="Projects Done"
          value={`${summary?.completed_projects ?? 0}/${summary?.total_projects ?? 0}`}
          subtitle="Guided builds"
          icon={FolderGit2}
          tone="indigo"
          action={cardActionLink('/projects', 'View projects')}
        />
        <DashboardCard
          title="Avg Exam Score"
          value={`${summary?.average_exam_score ?? 0}%`}
          subtitle={`${summary?.exam_attempts_count ?? 0} attempt(s)`}
          icon={Award}
          tone="cyan"
          action={cardActionLink('/exams', 'Take exam')}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Recommended Next Topics
            </h2>
            <Link
              to="/protocols"
              className="inline-flex items-center gap-1 text-xs font-medium text-cyan-600 hover:underline dark:text-cyan-400"
            >
              All Protocols <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {(summary?.recommended_protocols?.length ? summary.recommended_protocols : protocols).map((p) => (
              <ProtocolCard key={p.id} protocol={p} onToggleBookmark={handleBookmark} />
            ))}
          </div>
        </div>

        <ChartCard
          title="Curriculum by OSI Layer"
          subtitle="Protocol distribution across layers"
          items={chartItems}
        />
      </div>

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Recent Activities</h2>
        <DataTable
          columns={activityColumns}
          data={activity.slice(0, 6)}
          emptyTitle="No activity recorded yet"
          emptyDescription="Explore protocols or complete a quiz to see your activity log."
        />
      </section>
    </div>
  );
}
