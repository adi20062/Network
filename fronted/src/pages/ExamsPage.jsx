import { useEffect, useState } from 'react';
import { Award, CheckCircle2, Clock, Flag, Play, XCircle } from 'lucide-react';
import { platformApi } from '../services/platformApi';
import { useToast } from '../context/hooks';
import Badge from '../components/ui/Badge';
import DataTable from '../components/ui/DataTable';
import Modal from '../components/ui/Modal';
import { CardSkeleton } from '../components/ui/Skeleton';

const nowMs = () => Date.now();

export default function ExamsPage() {
  const toast = useToast();
  const [categories, setCategories] = useState([]);
  const [attempts, setAttempts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [questionLimit, setQuestionLimit] = useState(20);
  const [activeExam, setActiveExam] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [flagged, setFlagged] = useState({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [result, setResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [reviewModal, setReviewModal] = useState(null);

  const refreshAttempts = () => {
    platformApi
      .examAttempts()
      .then((attRes) => setAttempts(attRes.data?.items || []))
      .catch(() => {});
  };

  useEffect(() => {
    let active = true;
    Promise.all([platformApi.examCategories(), platformApi.examAttempts()])
      .then(([catRes, attRes]) => {
        if (!active) return;
        setCategories(catRes.data?.items || []);
        setAttempts(attRes.data?.items || []);
      })
      .catch((err) => {
        if (active) toast.error(err.message || 'Failed to load exams.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [toast]);

  const submitExamInternal = async () => {
    if (!activeExam || submitting || result) return;
    setSubmitting(true);
    const timeSpentSeconds = Math.max(1, Math.round((nowMs() - activeExam.startedAt) / 1000));
    try {
      const res = await platformApi.submitExamAttempt({
        exam_category_id: activeExam.category.id,
        question_ids: activeExam.questions.map((q) => q.id),
        answers,
        time_spent_seconds: timeSpentSeconds,
      });
      setResult(res.data);
      toast.success(`Exam graded: ${res.data.score_percent}%`);
      refreshAttempts();
    } catch (err) {
      toast.error(err.message || 'Failed to submit exam.');
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    if (!activeExam || result || secondsLeft <= 0) return undefined;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [activeExam, result, secondsLeft]);

  const startExam = async (categoryId) => {
    try {
      const res = await platformApi.examQuestions({
        category_id: categoryId,
        limit: questionLimit,
        randomize: 1,
      });
      const qs = res.data.questions || [];
      setActiveExam({
        category: res.data.category,
        questions: qs,
        startedAt: nowMs(),
      });
      setCurrentIndex(0);
      setAnswers({});
      setFlagged({});
      setResult(null);
      setSecondsLeft(Math.max(300, Math.round((res.data.category.duration_minutes || 20) * 60 * (qs.length / 72 || 1))));
    } catch (err) {
      toast.error(err.message || 'Unable to start exam.');
    }
  };

  const openAttemptReview = async (attemptId) => {
    try {
      const res = await platformApi.examAttemptDetail(attemptId);
      setReviewModal(res.data);
    } catch (err) {
      toast.error(err.message || 'Unable to load attempt review.');
    }
  };

  const formatTimer = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const attemptColumns = [
    { key: 'category_name', label: 'Assessment' },
    {
      key: 'score_percent',
      label: 'Score',
      render: (row) => `${row.score_percent}% (${row.correct_answers}/${row.total_questions})`,
    },
    {
      key: 'passed',
      label: 'Result',
      render: (row) => (
        <Badge tone={row.passed ? 'emerald' : 'rose'}>{row.passed ? 'Passed' : 'Needs Review'}</Badge>
      ),
    },
    {
      key: 'actions',
      label: 'Review',
      render: (row) => (
        <button
          type="button"
          onClick={() => openAttemptReview(row.id)}
          className="text-xs font-semibold text-sky-600 hover:underline dark:text-sky-400"
        >
          Inspect Answers
        </button>
      ),
    },
  ];

  if (activeExam) {
    const q = activeExam.questions[currentIndex];
    const answeredCount = Object.keys(answers).length;
    const flaggedCount = Object.values(flagged).filter(Boolean).length;

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">{activeExam.category.name}</h1>
            <p className="text-xs text-slate-500">
              Answered {answeredCount}/{activeExam.questions.length} &bull; Flagged: {flaggedCount} &bull; Pass: {activeExam.category.passing_percent}%
            </p>
          </div>
          <div className="flex items-center gap-3">
            {!result && (
              <Badge tone={secondsLeft < 60 ? 'rose' : 'sky'}>
                <Clock className="h-3.5 w-3.5" />
                {formatTimer(secondsLeft)}
              </Badge>
            )}
            <button
              type="button"
              onClick={() => setActiveExam(null)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium dark:border-slate-700"
            >
              Exit
            </button>
          </div>
        </div>

        {result ? (
          <div className="space-y-4">
            <div
              className={`rounded-xl border p-5 ${
                result.passed
                  ? 'border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/30'
                  : 'border-rose-500/40 bg-rose-50 dark:bg-rose-950/30'
              }`}
            >
              <div className="flex items-center gap-3">
                {result.passed ? (
                  <CheckCircle2 className="h-6 w-6 text-emerald-500" />
                ) : (
                  <XCircle className="h-6 w-6 text-rose-500" />
                )}
                <div>
                  <h2 className="text-lg font-bold">
                    Final Score: {result.score_percent}% ({result.correct_answers} / {result.total_questions} correct)
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {result.passed ? 'Passed! Attempt persisted to MySQL.' : 'Review the explanations below and try another randomized set.'}
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              {result.results.map((r, i) => (
                <div key={r.question_id} className="rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone={r.is_correct ? 'emerald' : 'rose'}>
                      Q{i + 1}: {r.is_correct ? 'Correct' : 'Incorrect'}
                    </Badge>
                    <span className="text-slate-400">{r.topic}</span>
                  </div>
                  <p className="mt-2 text-sm font-semibold">{r.question_text}</p>
                  <p className="mt-1 text-emerald-600 dark:text-emerald-400">
                    <strong>Correct Answer:</strong> {r.correct_option_text}
                  </p>
                  <p className="mt-1 text-slate-600 dark:text-slate-300">
                    <strong>Explanation:</strong> {r.explanation}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-4">
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-3 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge tone="sky">Question {currentIndex + 1} of {activeExam.questions.length}</Badge>
                  <Badge tone="neutral">{q.difficulty}</Badge>
                  {q.topic && <span className="text-xs text-slate-400">{q.topic}</span>}
                </div>
                <button
                  type="button"
                  onClick={() => setFlagged((prev) => ({ ...prev, [q.id]: !prev[q.id] }))}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium ${
                    flagged[q.id]
                      ? 'border-amber-500 bg-amber-500/15 text-amber-500'
                      : 'border-slate-200 text-slate-500 dark:border-slate-700'
                  }`}
                >
                  <Flag className="h-3.5 w-3.5" />
                  {flagged[q.id] ? 'Marked for Review' : 'Mark for Review'}
                </button>
              </div>

              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">{q.question_text}</h2>

              <div className="space-y-2">
                {q.options.map((opt) => {
                  const selected = answers[q.id] === opt.id;
                  return (
                    <label
                      key={opt.id}
                      className={`flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 text-sm transition-colors ${
                        selected
                          ? 'border-sky-500 bg-sky-500/10'
                          : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <input
                        type="radio"
                        name={`q-${q.id}`}
                        checked={selected}
                        onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: opt.id }))}
                        className="accent-sky-600"
                      />
                      <span>{opt.option_text}</span>
                    </label>
                  );
                })}
              </div>

              <div className="flex items-center justify-between pt-3">
                <button
                  type="button"
                  disabled={currentIndex === 0}
                  onClick={() => setCurrentIndex((i) => i - 1)}
                  className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold disabled:opacity-40 dark:border-slate-700"
                >
                  Previous
                </button>
                <div className="flex gap-2">
                  {currentIndex < activeExam.questions.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => setCurrentIndex((i) => i + 1)}
                      className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500"
                    >
                      Next Question
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={submitExamInternal}
                      className="rounded-lg bg-emerald-600 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                    >
                      {submitting ? 'Grading...' : 'Submit Assessment'}
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Question Navigation Palette */}
            <aside className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Question Navigator</p>
              <div className="grid grid-cols-5 gap-1.5">
                {activeExam.questions.map((item, idx) => {
                  const isAns = Boolean(answers[item.id]);
                  const isFlag = Boolean(flagged[item.id]);
                  const isCurr = idx === currentIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setCurrentIndex(idx)}
                      className={`rounded-md py-1.5 text-xs font-semibold ${
                        isCurr
                          ? 'ring-2 ring-sky-500 bg-sky-600 text-white'
                          : isFlag
                          ? 'bg-amber-500/20 text-amber-500 border border-amber-500/40'
                          : isAns
                          ? 'bg-emerald-600/20 text-emerald-500'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={submitExamInternal}
                className="w-full rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                {submitting ? 'Grading...' : 'Finish & Grade Now'}
              </button>
            </aside>
          </div>
        )}
      </div>
    );
  }

  const totalScenarios = categories.reduce((acc, c) => acc + (c.question_count || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Certification Exam & Practice System ({totalScenarios} Scenarios)
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Randomized, server-graded exams with timer, review flagging, and MySQL progress tracking.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-500">Practice Set Size:</span>
          <select
            value={questionLimit}
            onChange={(e) => setQuestionLimit(Number(e.target.value))}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950"
          >
            <option value={10}>10 Questions (Quick)</option>
            <option value={20}>20 Questions (Standard)</option>
            <option value={72}>Full Track (Up to 72)</option>
          </select>
        </div>
      </div>

      {loading ? (
        <CardSkeleton count={3} />
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <Badge tone="sky">{cat.difficulty}</Badge>
                  <span className="text-xs font-semibold text-slate-500">
                    {cat.question_count} Scenarios
                  </span>
                </div>
                <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">{cat.name}</h2>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">{cat.description}</p>
              </div>
              <button
                type="button"
                onClick={() => startExam(cat.id)}
                className="mt-5 inline-flex items-center justify-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500"
              >
                <Play className="h-3.5 w-3.5" />
                Start Randomized Test
              </button>
            </div>
          ))}
        </div>
      )}

      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Award className="h-4 w-4 text-sky-500" />
          <h2 className="text-base font-semibold">Attempt History</h2>
        </div>
        <DataTable
          columns={attemptColumns}
          data={attempts}
          loading={loading}
          emptyTitle="No exam attempts yet"
          emptyDescription="Choose any exam category above to start practicing."
        />
      </section>

      <Modal
        isOpen={Boolean(reviewModal)}
        onClose={() => setReviewModal(null)}
        title={reviewModal?.attempt?.category_name || 'Attempt Review'}
        subtitle={
          reviewModal
            ? `Score: ${reviewModal.attempt.score_percent}% (${reviewModal.attempt.correct_answers}/${reviewModal.attempt.total_questions})`
            : ''
        }
        maxWidth="max-w-3xl"
      >
        {reviewModal && (
          <div className="space-y-3 text-xs">
            {reviewModal.answers.map((a, idx) => (
              <div key={idx} className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                <Badge tone={a.is_correct ? 'emerald' : 'rose'}>
                  Q{idx + 1}: {a.is_correct ? 'Correct' : 'Incorrect'}
                </Badge>
                <p className="mt-1.5 text-sm font-semibold">{a.question_text}</p>
                <p className="mt-1 text-slate-500">Your Answer: {a.selected_option_text || 'Unanswered'}</p>
                <p className="text-emerald-600 dark:text-emerald-400">Correct Answer: {a.correct_option_text}</p>
                <p className="mt-1 text-slate-600 dark:text-slate-300">{a.explanation}</p>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
