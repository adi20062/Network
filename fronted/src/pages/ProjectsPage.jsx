import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, FolderGit2 } from 'lucide-react';
import { platformApi } from '../services/platformApi';
import { useToast } from '../context/hooks';
import Badge from '../components/ui/Badge';
import { CardSkeleton } from '../components/ui/Skeleton';
import EmptyState from '../components/ui/EmptyState';
import SeoHead from '../components/seo/SeoHead';
import Breadcrumbs from '../components/seo/Breadcrumbs';
import { buildCourseSchema } from '../config/seoCatalog';

export default function ProjectsPage() {
  const toast = useToast();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    let active = true;
    platformApi
      .projects()
      .then((res) => {
        if (active) setProjects(res.data?.items || []);
      })
      .catch((err) => {
        if (active) toast.error(err.message || 'Failed to load projects.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [toast]);

  const handleUpdateStatus = async (project, status) => {
    setBusyId(project.id);
    try {
      const completedSteps = status === 'completed' ? project.total_steps : status === 'in_progress' ? Math.max(1, project.completed_steps) : 0;
      const res = await platformApi.updateProjectProgress(project.id, {
        status,
        completed_steps: completedSteps,
      });
      setProjects((prev) =>
        prev.map((p) =>
          p.id === project.id
            ? {
                ...p,
                user_status: res.data.status,
                completed_steps: res.data.completed_steps,
              }
            : p
        )
      );
      toast.success(`Project marked as ${status.replace('_', ' ')}.`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <SeoHead
        canonicalPath="/projects"
        schemas={[
          buildCourseSchema({
            name: 'Hands-On Networking & Protocol Projects',
            description:
              'Milestone-driven networking projects covering wire protocols, framing, HTTP parsing, and TLS inspection.',
            canonicalPath: '/projects',
          }),
        ]}
      />
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Guided Projects', to: '/projects' }]} />
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Hands-On Networking Projects
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Apply wire protocols, framing, and TLS inspection through milestone-driven builds.
        </p>
      </div>

      {loading ? (
        <CardSkeleton count={4} />
      ) : projects.length === 0 ? (
        <EmptyState icon={FolderGit2} title="No projects available" />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {projects.map((proj) => {
            const status = proj.user_status || 'not_started';
            const pct = Math.round(((proj.completed_steps || 0) / Math.max(1, proj.total_steps || 4)) * 100);
            return (
              <article
                key={proj.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge tone={proj.difficulty === 'Beginner' ? 'emerald' : proj.difficulty === 'Intermediate' ? 'amber' : 'rose'}>
                        {proj.difficulty}
                      </Badge>
                      <Badge tone="sky">{proj.protocols_covered}</Badge>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                      <Clock className="h-3.5 w-3.5" />
                      {proj.estimated_hours}h
                    </span>
                  </div>

                  <h2 className="mt-3 text-lg font-semibold text-slate-900 dark:text-slate-100">
                    {proj.title}
                  </h2>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">{proj.summary}</p>

                  {proj.milestones && proj.milestones.length > 0 && (
                    <ul className="mt-4 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                      {proj.milestones.map((m, idx) => (
                        <li key={idx} className="flex items-center gap-2">
                          <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
                          <span>{m}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <div className="mb-3 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-600 dark:text-slate-400">
                      Status: <span className="capitalize text-slate-900 dark:text-slate-100">{status.replace('_', ' ')}</span>
                    </span>
                    <span className="tabular-nums text-slate-500">{pct}%</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busyId === proj.id}
                      onClick={() => handleUpdateStatus(proj, 'in_progress')}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      In Progress
                    </button>
                    <button
                      type="button"
                      disabled={busyId === proj.id}
                      onClick={() => handleUpdateStatus(proj, 'completed')}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Mark Completed
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
