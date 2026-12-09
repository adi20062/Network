import { useState } from 'react';
import { BookOpen, CheckCircle2, Sliders, Trophy, XCircle } from 'lucide-react';
import { useAuth, useToast } from '../../context/hooks';
import { platformApi } from '../../services/platformApi';

export default function SimulatorModesPanel({
  simData,
  currentStep,
  activeMode,
  onChangeMode,
  selectedScenarioId,
  onSelectScenario,
  interactiveParams,
  onApplyInteractive,
  onChallengeCompleted,
}) {
  const { isAuthenticated } = useAuth();
  const toast = useToast();

  const [draftParams, setDraftParams] = useState(interactiveParams);
  const [selectedAnswer, setSelectedAnswer] = useState('');
  const [challengeResult, setChallengeResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmitChallenge = async (e) => {
    e.preventDefault();
    if (!selectedAnswer || !simData.challenge) return;
    const isCorrect = selectedAnswer === simData.challenge.correctId;
    setChallengeResult({
      isCorrect,
      explanation: simData.challenge.explanation,
    });

    if (isAuthenticated) {
      setSubmitting(true);
      try {
        await platformApi.submitSimulatorChallenge(simData.id, {
          selected_option: selectedAnswer,
          is_correct: isCorrect,
        });
        onChallengeCompleted?.(simData.id, isCorrect);
      } catch {
        // local grade already visible
      } finally {
        setSubmitting(false);
      }
    } else {
      toast.info('Graded locally. Sign in to save challenge scores to MySQL.');
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      {/* Mode Switcher */}
      <div className="grid grid-cols-3 border-b border-slate-200 p-1.5 text-xs font-semibold dark:border-slate-800">
        {[
          { id: 'learning', label: 'Learning Mode', icon: BookOpen },
          { id: 'interactive', label: 'Interactive Mode', icon: Sliders },
          { id: 'challenge', label: 'Challenge Mode', icon: Trophy },
        ].map((m) => {
          const Icon = m.icon;
          const active = activeMode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => onChangeMode(m.id)}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 transition-colors ${
                active
                  ? 'bg-cyan-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span className="truncate">{m.label}</span>
            </button>
          );
        })}
      </div>

      <div className="p-4 text-xs">
        {activeMode === 'learning' && (
          <div className="space-y-3">
            <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {currentStep?.title || simData.name}
            </p>
            <p className="leading-relaxed text-slate-600 dark:text-slate-300">
              {currentStep?.explanation || simData.summary}
            </p>
            {currentStep?.terminology && (
              <div className="rounded-lg border border-cyan-500/30 bg-cyan-500/5 p-3 text-cyan-700 dark:text-cyan-300">
                <strong>Concept Focus:</strong> {currentStep.terminology}
              </div>
            )}
            {simData.educationalNote && (
              <p className="text-[11px] italic text-slate-500">{simData.educationalNote}</p>
            )}
          </div>
        )}

        {activeMode === 'interactive' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onApplyInteractive(draftParams);
              toast.success('Interactive parameters applied and simulation reset.');
            }}
            className="space-y-3"
          >
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300">
                Protocol Scenario / Failure Injection
              </label>
              <select
                value={selectedScenarioId}
                onChange={(e) => onSelectScenario(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                {simData.scenarios.map((sc) => (
                  <option key={sc.id} value={sc.id}>
                    {sc.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              {simData.supportsInteractive?.srcIp && (
                <div>
                  <label className="block text-[11px] text-slate-500">Source IP Override</label>
                  <input
                    type="text"
                    placeholder={simData.devices[0]?.ip}
                    value={draftParams.srcIp || ''}
                    onChange={(e) => setDraftParams((p) => ({ ...p, srcIp: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              )}
              {simData.supportsInteractive?.dstIp && (
                <div>
                  <label className="block text-[11px] text-slate-500">Destination IP Override</label>
                  <input
                    type="text"
                    placeholder={simData.devices[simData.devices.length - 1]?.ip}
                    value={draftParams.dstIp || ''}
                    onChange={(e) => setDraftParams((p) => ({ ...p, dstIp: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              )}
              {simData.supportsInteractive?.srcPort && (
                <div>
                  <label className="block text-[11px] text-slate-500">Source Port</label>
                  <input
                    type="text"
                    placeholder="52410"
                    value={draftParams.srcPort || ''}
                    onChange={(e) => setDraftParams((p) => ({ ...p, srcPort: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              )}
              {simData.supportsInteractive?.dstPort && (
                <div>
                  <label className="block text-[11px] text-slate-500">Destination Port</label>
                  <input
                    type="text"
                    placeholder="443"
                    value={draftParams.dstPort || ''}
                    onChange={(e) => setDraftParams((p) => ({ ...p, dstPort: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              )}
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                className="rounded-lg bg-cyan-600 px-3.5 py-1.5 font-semibold text-white hover:bg-cyan-500"
              >
                Apply &amp; Run Scenario
              </button>
              <button
                type="button"
                onClick={() => {
                  const empty = { srcIp: '', dstIp: '', srcPort: '', dstPort: '' };
                  setDraftParams(empty);
                  onApplyInteractive(empty);
                }}
                className="rounded-lg border border-slate-300 px-3 py-1.5 dark:border-slate-700"
              >
                Reset Defaults
              </button>
            </div>
          </form>
        )}

        {activeMode === 'challenge' && simData.challenge && (
          <form onSubmit={handleSubmitChallenge} className="space-y-3">
            <p className="font-bold text-slate-900 dark:text-slate-100">
              Diagnostic Challenge:
            </p>
            <p className="leading-relaxed text-slate-700 dark:text-slate-300">
              {simData.challenge.question}
            </p>
            <div className="space-y-1.5">
              {simData.challenge.options.map((opt) => (
                <label
                  key={opt.id}
                  className={`flex cursor-pointer items-start gap-2 rounded-lg border p-2.5 ${
                    selectedAnswer === opt.id
                      ? 'border-cyan-500 bg-cyan-500/10'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <input
                    type="radio"
                    name={`chal-${simData.id}`}
                    checked={selectedAnswer === opt.id}
                    onChange={() => setSelectedAnswer(opt.id)}
                    className="mt-0.5"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
            <button
              type="submit"
              disabled={!selectedAnswer || submitting}
              className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Check Answer'}
            </button>

            {challengeResult && (
              <div
                className={`rounded-lg border p-3 ${
                  challengeResult.isCorrect
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                }`}
              >
                <p className="flex items-center gap-1.5 font-bold">
                  {challengeResult.isCorrect ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <XCircle className="h-4 w-4" />
                  )}
                  <span>{challengeResult.isCorrect ? 'Correct! (+100%)' : 'Not quite right'}</span>
                </p>
                <p className="mt-1">{challengeResult.explanation}</p>
              </div>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
