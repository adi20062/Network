import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, ExternalLink, Play } from 'lucide-react';
import { bitcoinApi } from '../../services/bitcoinApi';
import { useAuth, useToast } from '../../context/hooks';
import { BITCOIN_LESSON_DETAILS } from '../../features/bitcoin/bitcoinLessonsContent';
import { SkeletonProtocolDetail } from '../../components/ui/Skeleton';
import BitcoinShell from './BitcoinShell';
import SeoHead from '../../components/seo/SeoHead';
import { SITE_NAME, buildArticleSchema, buildCourseSchema } from '../../config/seoCatalog';

export default function BitcoinLessonDetailPage() {
  const { lessonId } = useParams();
  const targetNum = Math.max(1, Math.min(18, Number(lessonId) || 1));
  const { isAuthenticated } = useAuth();
  const toast = useToast();

  const [lessons, setLessons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [checkedSteps, setCheckedSteps] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    bitcoinApi
      .overview()
      .then((res) => {
        if (!active) return;
        const list = res.data?.lessons || [];
        setLessons(list);
        const match = list.find((l) => l.lesson_number === targetNum);
        setCheckedSteps(match?.progress?.completed_steps || []);
      })
      .catch(() => {
        if (active) toast.error('Unable to load lesson from MySQL.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [targetNum, toast]);

  const lesson = lessons.find((l) => l.lesson_number === targetNum);
  const details = BITCOIN_LESSON_DETAILS[targetNum] || { steps: [], keyConcepts: [], reference: null };

  const persistSteps = async (nextSteps) => {
    setCheckedSteps(nextSteps);
    if (!isAuthenticated || !lesson) return;
    const total = Math.max(1, details.steps.length);
    const pct = Math.min(100, Math.round((nextSteps.length / total) * 100));
    setSaving(true);
    try {
      await bitcoinApi.saveProgress({
        lesson_id: lesson.id,
        lesson_number: lesson.lesson_number,
        completed_steps: nextSteps,
        completion_percent: pct,
      });
      setLessons((prev) =>
        prev.map((l) =>
          l.lesson_number === targetNum ? { ...l, is_completed: pct >= 100, progress: { ...l.progress, completion_percent: pct } } : l
        )
      );
      if (pct >= 100) {
        toast.success(`Lesson ${targetNum} marked complete in MySQL!`);
      }
    } catch (err) {
      toast.error(err.message || 'Could not save progress.');
    } finally {
      setSaving(false);
    }
  };

  const toggleStep = (idx) => {
    const exists = checkedSteps.includes(idx);
    const next = exists ? checkedSteps.filter((i) => i !== idx) : [...checkedSteps, idx];
    persistSteps(next);
  };

  const lessonBreadcrumbs = [
    { label: 'Home', to: '/' },
    { label: 'Bitcoin Explorer', to: '/bitcoin' },
    { label: lesson ? `Lesson ${String(targetNum).padStart(2, '0')}: ${lesson.title}` : `Lesson ${targetNum}`, to: `/bitcoin/lessons/${targetNum}` },
  ];
  const lessonTitle = lesson
    ? `Bitcoin Lesson ${String(targetNum).padStart(2, '0')}: ${lesson.title} | ${SITE_NAME}`
    : `Bitcoin Lesson ${targetNum} | ${SITE_NAME}`;
  const lessonDesc =
    lesson?.summary ||
    `Interactive Bitcoin Lesson ${targetNum} covering protocol cryptography, transactions, and consensus steps.`;

  return (
    <BitcoinShell
      title={lesson ? `Lesson ${String(targetNum).padStart(2, '0')} — ${lesson.title}` : 'Bitcoin Lesson'}
      breadcrumbs={lessonBreadcrumbs}
    >
      <SeoHead
        title={lessonTitle}
        description={lessonDesc}
        canonicalPath={`/bitcoin/lessons/${targetNum}`}
        ogType="article"
        breadcrumbs={lessonBreadcrumbs}
        schemas={[
          buildArticleSchema({
            headline: lessonTitle,
            description: lessonDesc,
            canonicalPath: `/bitcoin/lessons/${targetNum}`,
            section: 'Bitcoin Learning Center',
          }),
          buildCourseSchema({
            name: 'Bitcoin Learning Center',
            description: lessonDesc,
            canonicalPath: '/bitcoin',
          }),
        ]}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/bitcoin/lessons" className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-600 hover:underline dark:text-amber-400">
          <ArrowLeft className="h-3.5 w-3.5" />
          All 18 Lessons
        </Link>
        <div className="flex items-center gap-2">
          {targetNum > 1 && (
            <Link to={`/bitcoin/lessons/${targetNum - 1}`} className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--bg-elevated)]">
              &larr; Prev
            </Link>
          )}
          {targetNum < 18 && (
            <Link to={`/bitcoin/lessons/${targetNum + 1}`} className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--bg-elevated)]">
              Next &rarr;
            </Link>
          )}
        </div>
      </div>

      {loading ? (
        <SkeletonProtocolDetail label={`Loading Bitcoin Lesson ${targetNum}...`} />
      ) : !lesson ? (
        <div className="np-card p-6 text-sm text-[var(--text-secondary)]">
          Lesson {targetNum} could not be loaded. Please try again or return to{' '}
          <Link to="/bitcoin/lessons" className="font-semibold text-amber-600 hover:underline dark:text-amber-400">
            All 18 Lessons
          </Link>
          .
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="np-card p-6 space-y-5 lg:col-span-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-amber-500/15 px-2.5 py-1 font-mono text-xs font-bold text-amber-600 dark:text-amber-400">
                LESSON {String(lesson.lesson_number).padStart(2, '0')}
              </span>
              <span className="rounded bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-bold uppercase tracking-wider">
                {lesson.badge_label}
              </span>
            </div>

            <div>
              <h1 className="text-2xl font-extrabold">{lesson.title}</h1>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">{lesson.summary}</p>
            </div>

            <div className="space-y-2.5">
              <h2 className="text-sm font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                Core Technical Architecture
              </h2>
              <ul className="space-y-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                {details.keyConcepts.map((c, idx) => (
                  <li key={idx} className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-3">
                    {c}
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
              <Link
                to={lesson.interactive_route || '/bitcoin/simulator'}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
              >
                <Play className="h-4 w-4" />
                <span>Launch Interactive Lab for Lesson {String(targetNum).padStart(2, '0')}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>

              {details.reference && (
                <a
                  href={details.reference.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-600 hover:underline dark:text-cyan-400"
                >
                  <span>{details.reference.title}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </div>

          <div className="np-card p-6 space-y-4">
            <h2 className="text-sm font-bold">Interactive Step Checklist</h2>
            <p className="text-xs text-[var(--text-muted)]">
              {isAuthenticated
                ? 'Check off each milestone to persist progress to MySQL.'
                : 'Sign in to save step completion to your account.'}
            </p>
            <div className="space-y-2.5">
              {details.steps.map((st, idx) => {
                const done = checkedSteps.includes(idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={saving}
                    onClick={() => toggleStep(idx)}
                    className={`flex w-full items-start gap-2.5 rounded-xl border p-3 text-left text-xs transition-colors ${
                      done
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-primary)] hover:border-amber-500/40'
                    }`}
                  >
                    <CheckCircle2 className={`mt-0.5 h-4 w-4 shrink-0 ${done ? 'text-emerald-500' : 'text-slate-400'}`} />
                    <span>{st}</span>
                  </button>
                );
              })}
            </div>

            {isAuthenticated && checkedSteps.length < details.steps.length && (
              <button
                type="button"
                disabled={saving}
                onClick={() => persistSteps(details.steps.map((_, i) => i))}
                className="w-full rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Mark Lesson Complete'}
              </button>
            )}
          </div>
        </div>
      )}
    </BitcoinShell>
  );
}
