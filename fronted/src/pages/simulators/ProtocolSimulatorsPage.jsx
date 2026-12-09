import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Box,
  CheckCircle2,
  Eye,
  EyeOff,
  Pause,
  Play,
  RotateCcw,
  Search,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Table2,
  Tag,
  Workflow,
} from 'lucide-react';
import {
  ALL_PROTOCOL_FLOWS,
  SIMULATOR_CATEGORIES,
} from '../../features/protocolSimulators/data/protocolDefinitions';
import {
  SPEED_OPTIONS,
  resolveFlowScenario,
} from '../../features/protocolSimulators/engine/simulationEngine';
import { platformApi } from '../../services/platformApi';
import { useAuth, useToast } from '../../context/hooks';
import { useFullscreenWorkspace } from '../../hooks/useFullscreenWorkspace';
import Badge from '../../components/ui/Badge';
import { Skeleton, SkeletonSimulatorCanvas, SkeletonTable } from '../../components/ui/Skeleton';
import { FullscreenToggleButton, ImmersiveHeaderBar } from '../../components/simulators/FullscreenToolbar';
import PacketInspectorPanel from '../../components/simulators/PacketInspectorPanel';
import EventTimelinePanel from '../../components/simulators/EventTimelinePanel';
import SimulatorModesPanel from '../../components/simulators/SimulatorModesPanel';
import SeoHead from '../../components/seo/SeoHead';
import Breadcrumbs from '../../components/seo/Breadcrumbs';
import { buildSoftwareAppSchema } from '../../config/seoCatalog';

const NetworkScene = lazy(() => import('../../components/visualization3d/NetworkScene'));
const NetworkTopologyCanvas = lazy(() => import('../../components/simulators/NetworkTopologyCanvas'));
const SequenceDiagram = lazy(() => import('../../components/simulators/SequenceDiagram'));
const PacketCaptureTable = lazy(() => import('../../components/simulators/PacketCaptureTable'));

const DIFFICULTY_TONES = {
  Beginner: 'emerald',
  Intermediate: 'amber',
  Advanced: 'rose',
};

export default function ProtocolSimulatorsPage() {
  const { isAuthenticated } = useAuth();
  const toast = useToast();

  // Sidebar catalog filtering + DB persistence maps
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All Categories');
  const [progressMap, setProgressMap] = useState({});
  const [bookmarks, setBookmarks] = useState([]);
  const [progressLoaded, setProgressLoaded] = useState(false);

  // Active simulation selection & options
  const [selectedId, setSelectedId] = useState(ALL_PROTOCOL_FLOWS[0].id);
  const [scenarioId, setScenarioId] = useState(ALL_PROTOCOL_FLOWS[0].defaultScenario);
  const [interactiveParams, setInteractiveParams] = useState({
    srcIp: '',
    dstIp: '',
    srcPort: '',
    dstPort: '',
  });
  const [activeMode, setActiveMode] = useState('learning');

  // Deterministic Playback Engine State
  const [stepIndex, setStepIndex] = useState(0);
  const [packetProgress, setPacketProgress] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [latencyMs, setLatencyMs] = useState(0);
  const [lossPercent, setLossPercent] = useState(0);
  const [showSettings, setShowSettings] = useState(false);
  const [viewMode, setViewMode] = useState('network');

  // Canvas Display Toggles
  const [showLabels, setShowLabels] = useState(true);
  const [showTrails, setShowTrails] = useState(true);
  const [showAllPackets, setShowAllPackets] = useState(false);
  const [showEventDetails, setShowEventDetails] = useState(true);
  const [selectedDeviceId, setSelectedDeviceId] = useState(null);

  const rafRef = useRef(null);
  const lastFrameRef = useRef(0);
  const progressRef = useRef(1);
  const stepRef = useRef(0);
  const workspaceRef = useRef(null);

  const {
    isFullscreen,
    isFallbackExpanded,
    fullscreenMode,
    fullscreenError,
    exitFullscreen,
    toggleFullscreen,
  } = useFullscreenWorkspace({ containerRef: workspaceRef });

  const baseFlow = useMemo(
    () => ALL_PROTOCOL_FLOWS.find((f) => f.id === selectedId) || ALL_PROTOCOL_FLOWS[0],
    [selectedId]
  );

  const simData = useMemo(
    () => resolveFlowScenario(baseFlow, scenarioId, {
      ...interactiveParams,
      latencyMs,
      lossPercent,
    }),
    [baseFlow, scenarioId, interactiveParams, latencyMs, lossPercent]
  );

  const totalSteps = simData.steps.length;
  const currentStep = simData.steps[stepIndex] || simData.steps[0];
  const isCompleted = stepIndex === totalSteps - 1 && packetProgress >= 0.98 && !playing;
  const pct = totalSteps > 0 ? Math.round(((stepIndex + packetProgress) / totalSteps) * 100) : 0;

  const loadingProgress = isAuthenticated && !progressLoaded;

  // Load user progress & bookmarks from MySQL
  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let active = true;
    platformApi
      .simulatorProgress()
      .then((res) => {
        if (!active) return;
        setProgressMap(res.data?.progress || {});
        setBookmarks(res.data?.bookmarks || []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setProgressLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const persistCompletion = useCallback(
    (simId, status, stepNum, totalCount, scen) => {
      if (!isAuthenticated) return;
      platformApi
        .saveSimulatorProgress({
          simulator_id: simId,
          status,
          last_completed_step: stepNum,
          total_steps: totalCount,
          scenario: scen,
        })
        .then(() => {
          setProgressMap((prev) => ({
            ...prev,
            [simId]: {
              ...(prev[simId] || {}),
              simulator_id: simId,
              status: prev[simId]?.status === 'completed' ? 'completed' : status,
              last_completed_step: Math.max(prev[simId]?.last_completed_step || 0, stepNum),
            },
          }));
        })
        .catch(() => {});
    },
    [isAuthenticated]
  );

  // Deterministic requestAnimationFrame scheduler (replaces jittery setInterval)
  useEffect(() => {
    if (!playing) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      lastFrameRef.current = 0;
      return undefined;
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    const stepDurationMs = reducedMotion
      ? 220
      : Math.max(240, (1250 / speed) + Number(latencyMs));

    const tick = (now) => {
      if (!lastFrameRef.current) {
        lastFrameRef.current = now;
      }
      const delta = Math.min(80, now - lastFrameRef.current);
      lastFrameRef.current = now;

      const nextProg = progressRef.current + delta / stepDurationMs;
      if (nextProg >= 1) {
        if (stepRef.current >= totalSteps - 1) {
          progressRef.current = 1;
          setPacketProgress(1);
          setPlaying(false);
          persistCompletion(
            simData.id,
            'completed',
            totalSteps,
            totalSteps,
            simData.activeScenarioId
          );
          return;
        }
        stepRef.current += 1;
        progressRef.current = 0;
        setStepIndex(stepRef.current);
        setPacketProgress(0);
      } else {
        progressRef.current = nextProg;
        setPacketProgress(nextProg);
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      lastFrameRef.current = 0;
    };
  }, [playing, speed, latencyMs, totalSteps, simData.id, simData.activeScenarioId, persistCompletion]);

  const stopAndJump = useCallback((targetStep, prog = 1) => {
    setPlaying(false);
    const bounded = Math.max(0, Math.min(totalSteps - 1, targetStep));
    stepRef.current = bounded;
    progressRef.current = prog;
    setStepIndex(bounded);
    setPacketProgress(prog);
  }, [totalSteps]);

  const selectSimulator = (flow) => {
    setPlaying(false);
    setSelectedId(flow.id);
    setScenarioId(flow.defaultScenario);
    setInteractiveParams({ srcIp: '', dstIp: '', srcPort: '', dstPort: '' });
    setSelectedDeviceId(null);
    stepRef.current = 0;
    progressRef.current = 1;
    setStepIndex(0);
    setPacketProgress(1);
  };

  const handlePlayResume = () => {
    if (stepIndex >= totalSteps - 1 && packetProgress >= 0.98) {
      stepRef.current = 0;
      progressRef.current = 0;
      setStepIndex(0);
      setPacketProgress(0);
    } else if (progressRef.current >= 0.99) {
      progressRef.current = 0;
      setPacketProgress(0);
    }
    setPlaying(true);
  };

  const handleRestart = () => {
    stopAndJump(0, 0);
    setPlaying(true);
  };

  const handleReset = () => {
    stopAndJump(0, 1);
    setSelectedDeviceId(null);
  };

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLSelectElement ||
        event.target instanceof HTMLTextAreaElement ||
        event.target?.isContentEditable
      ) {
        return;
      }
      if (event.code === 'Space') {
        event.preventDefault();
        setPlaying((value) => !value);
      } else if (event.key === 'ArrowRight') {
        stopAndJump(stepRef.current + 1, 1);
      } else if (event.key === 'ArrowLeft') {
        stopAndJump(stepRef.current - 1, 1);
      } else if (event.key === 'Home') {
        stopAndJump(0, 1);
      } else if (event.key === 'End') {
        stopAndJump(totalSteps - 1, 1);
      }
    };
    const handleVisibility = () => {
      if (document.hidden) setPlaying(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [totalSteps, stopAndJump]);

  const handleToggleBookmark = async (simId) => {
    if (!isAuthenticated) {
      toast.info('Sign in to bookmark simulators.');
      return;
    }
    try {
      const res = await platformApi.toggleSimulatorBookmark(simId);
      const added = Boolean(res.data?.bookmarked);
      setBookmarks((prev) => (added ? [...prev, simId] : prev.filter((id) => id !== simId)));
      toast.success(added ? 'Simulator bookmarked.' : 'Bookmark removed.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const filteredFlows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return ALL_PROTOCOL_FLOWS.filter((f) => {
      const matchCat = categoryFilter === 'All Categories' || f.category === categoryFilter;
      const matchQ =
        q === '' ||
        f.name.toLowerCase().includes(q) ||
        f.summary.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q);
      return matchCat && matchQ;
    });
  }, [searchTerm, categoryFilter]);

  const statusText = playing
    ? 'Packet Moving'
    : isCompleted
      ? simData.scenarioOutcome === 'failure'
        ? 'Scenario Failed (Educational)'
        : 'Completed'
      : 'Paused / Ready';

  return (
    <div
      ref={workspaceRef}
      className={
        isFullscreen
          ? `${isFallbackExpanded ? 'fixed inset-0 z-50' : ''} h-full w-full space-y-4 overflow-y-auto bg-[var(--bg-primary)] p-4 sm:p-6`
          : 'space-y-5'
      }
    >
      {isFullscreen && (
        <ImmersiveHeaderBar
          title={`${simData.name} (${simData.category})`}
          subtitle="Simulated Network Protocol Environment"
          fullscreenMode={fullscreenMode}
          fullscreenError={fullscreenError}
          onExit={exitFullscreen}
          actions={
            <div className="flex flex-wrap items-center gap-1.5">
              {!playing ? (
                <button
                  type="button"
                  onClick={handlePlayResume}
                  className="inline-flex items-center gap-1 rounded-lg bg-cyan-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>{stepIndex > 0 && !isCompleted ? 'Resume' : 'Play'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setPlaying(false)}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-500"
                >
                  <Pause className="h-3.5 w-3.5" />
                  <span>Pause</span>
                </button>
              )}
              <button
                type="button"
                disabled={stepIndex === 0}
                onClick={() => stopAndJump(stepIndex - 1, 1)}
                aria-label="Previous step"
                className="rounded-lg border border-slate-300 p-1.5 text-slate-600 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300"
              >
                <SkipBack className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={stepIndex >= totalSteps - 1}
                onClick={() => stopAndJump(stepIndex + 1, 1)}
                aria-label="Next step"
                className="rounded-lg border border-slate-300 p-1.5 text-slate-600 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300"
              >
                <SkipForward className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleRestart}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Restart</span>
              </button>
              <div className="hidden rounded-lg border border-slate-300 p-0.5 sm:flex dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setViewMode('3d')}
                  className={`rounded px-2 py-1 text-[11px] font-semibold ${viewMode === '3d' ? 'bg-cyan-600 text-white' : 'text-slate-500'}`}
                >
                  3D
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('network')}
                  className={`rounded px-2 py-1 text-[11px] font-semibold ${viewMode === 'network' ? 'bg-cyan-600 text-white' : 'text-slate-500'}`}
                >
                  2D
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('sequence')}
                  className={`rounded px-2 py-1 text-[11px] font-semibold ${viewMode === 'sequence' ? 'bg-cyan-600 text-white' : 'text-slate-500'}`}
                >
                  Seq
                </button>
              </div>
            </div>
          }
        />
      )}

      {/* Top Header */}
      {!isFullscreen && (
        <div className="space-y-3">
          <SeoHead
            canonicalPath="/simulators/protocols"
            schemas={[
              buildSoftwareAppSchema({
                name: 'NETPROTOCOL Interactive Protocol Simulators (2D & 3D)',
                description:
                  'Interactive 2D and 3D packet-level simulations for TCP handshakes, TLS 1.3, DNS, DHCP, BGP, HTTP/2, and cybersecurity defense flows.',
                canonicalPath: '/simulators/protocols',
              }),
            ]}
          />
          <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Protocol Simulators', to: '/simulators/protocols' }]} />
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Interactive Protocol Simulators ({ALL_PROTOCOL_FLOWS.length} Detail Flows)
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              Deterministic SVG &amp; 3D packet animations, header inspection, interactive fault injection, and diagnostic challenges.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {loadingProgress ? (
              <>
                <Skeleton className="h-6 w-32" rounded="rounded-full" />
                <Skeleton className="h-8 w-24" rounded="rounded-lg" />
              </>
            ) : (
              <>
                <Badge tone="cyan">
                  {Object.values(progressMap).filter((p) => p.status === 'completed').length} / {ALL_PROTOCOL_FLOWS.length} Completed
                </Badge>
                <button
                  type="button"
                  onClick={() => handleToggleBookmark(simData.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                    bookmarks.includes(simData.id)
                      ? 'border-amber-500/40 bg-amber-500/10 text-amber-500'
                      : 'border-slate-300 text-slate-700 dark:border-slate-700 dark:text-slate-300'
                  }`}
                >
                  <Bookmark className={`h-3.5 w-3.5 ${bookmarks.includes(simData.id) ? 'fill-current' : ''}`} />
                  <span>{bookmarks.includes(simData.id) ? 'Bookmarked' : 'Bookmark'}</span>
                </button>
              </>
            )}
            <FullscreenToggleButton isFullscreen={isFullscreen} onToggle={toggleFullscreen} />
          </div>
          </div>
        </div>
      )}

      {/* Main 3-Zone Responsive Layout */}
      <div className="grid gap-5 xl:grid-cols-12">
        {/* Left Sidebar: Complete protocol detail-flow catalog */}
        <aside className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5 xl:col-span-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={`Search ${ALL_PROTOCOL_FLOWS.length} simulator flows...`}
              aria-label="Filter simulators"
              className="w-full rounded-lg border border-slate-300 bg-slate-50 py-1.5 pl-8 pr-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by protocol category"
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
          >
            {SIMULATOR_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <div className="max-h-[300px] space-y-1 overflow-y-auto pr-1 xl:max-h-[640px]">
            {filteredFlows.map((flow) => {
              const active = flow.id === selectedId;
              const completed = progressMap[flow.id]?.status === 'completed';
              return (
                <button
                  key={flow.id}
                  type="button"
                  onClick={() => selectSimulator(flow)}
                  className={`flex w-full items-start justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                    active
                      ? 'bg-cyan-600 text-white'
                      : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold">
                      {String(flow.flowNumber).padStart(2, '0')}. {flow.name}
                    </p>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[10px] opacity-85">
                      <span>{flow.category}</span>
                      <span>&bull;</span>
                      <span>{flow.difficulty}</span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1 pt-0.5">
                    {loadingProgress ? (
                      <Skeleton className="h-3.5 w-6" rounded="rounded-full" />
                    ) : (
                      <>
                        {completed && (
                          <CheckCircle2 className={`h-3.5 w-3.5 ${active ? 'text-white' : 'text-emerald-500'}`} />
                        )}
                        {bookmarks.includes(flow.id) && (
                          <Bookmark className={`h-3 w-3 fill-current ${active ? 'text-amber-200' : 'text-amber-500'}`} />
                        )}
                      </>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Center Main Workspace */}
        <div className="space-y-4 xl:col-span-6">
          {/* Simulator Header + Scenario Switcher */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">{simData.name}</h2>
                  <Badge tone={DIFFICULTY_TONES[simData.difficulty] || 'neutral'}>
                    {simData.difficulty}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{simData.summary}</p>
              </div>

              <select
                value={simData.activeScenarioId}
                onChange={(e) => {
                  setScenarioId(e.target.value);
                  stopAndJump(0, 1);
                }}
                aria-label="Select scenario"
                className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-950"
              >
                {simData.scenarios.map((sc) => (
                  <option key={sc.id} value={sc.id}>
                    {sc.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Control Panel */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-1.5">
                {!playing ? (
                  <button
                    type="button"
                    onClick={handlePlayResume}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>{stepIndex > 0 && !isCompleted ? 'Resume' : 'Play'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setPlaying(false)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-500"
                  >
                    <Pause className="h-3.5 w-3.5" />
                    <span>Pause</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={stepIndex === 0}
                  onClick={() => stopAndJump(stepIndex - 1, 1)}
                  aria-label="Previous step"
                  title="Previous Step"
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-600 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300"
                >
                  <SkipBack className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={stepIndex >= totalSteps - 1}
                  onClick={() => stopAndJump(stepIndex + 1, 1)}
                  aria-label="Next step"
                  title="Next Step"
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-600 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300"
                >
                  <SkipForward className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleRestart}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Restart
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400"
                >
                  Reset
                </button>
                <button
                  type="button"
                  onClick={() => setShowSettings((value) => !value)}
                  aria-expanded={showSettings}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs ${
                    showSettings
                      ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-500'
                      : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" /> Settings
                </button>
              </div>

              {/* Speed & Visibility Toggles */}
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <select
                  value={speed}
                  onChange={(e) => setSpeed(Number(e.target.value))}
                  aria-label="Simulation speed"
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1 font-mono font-semibold dark:border-slate-700 dark:bg-slate-950"
                >
                  {SPEED_OPTIONS.map((sp) => (
                    <option key={sp} value={sp}>
                      {sp}x
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setShowLabels((p) => !p)}
                  title="Toggle device & edge labels"
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 ${
                    showLabels ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-500' : 'border-slate-300 text-slate-500 dark:border-slate-700'
                  }`}
                >
                  <Tag className="h-3 w-3" /> Labels
                </button>
                <button
                  type="button"
                  onClick={() => setShowTrails((p) => !p)}
                  title="Toggle packet motion trails"
                  className={`rounded-lg border px-2 py-1 ${
                    showTrails ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-500' : 'border-slate-300 text-slate-500 dark:border-slate-700'
                  }`}
                >
                  Trails
                </button>
                <button
                  type="button"
                  onClick={() => setShowAllPackets((p) => !p)}
                  title="Show all past packet markers"
                  className={`rounded-lg border px-2 py-1 ${
                    showAllPackets ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-500' : 'border-slate-300 text-slate-500 dark:border-slate-700'
                  }`}
                >
                  All Pkts
                </button>
                <button
                  type="button"
                  onClick={() => setShowEventDetails((p) => !p)}
                  title="Toggle timeline & details panel"
                  className="rounded-lg border border-slate-300 p-1 text-slate-500 dark:border-slate-700"
                >
                  {showEventDetails ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>

            {/* Structured Simulation Progress Bar */}
            <div className="mt-3 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                <span>
                  Current Step: <strong>{stepIndex + 1} / {totalSteps}</strong> &bull; Status: <strong>{statusText}</strong>
                </span>
                <span>
                  Speed: <strong>{speed}x</strong> &bull; Progress: <strong>{pct}%</strong>
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div
                  className={`h-full rounded-full transition-all duration-150 ${
                    simData.scenarioOutcome === 'failure' && isCompleted ? 'bg-rose-500' : 'bg-cyan-500'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <input
                type="range"
                min="0"
                max={Math.max(0, totalSteps - 1)}
                value={stepIndex}
                onChange={(event) => stopAndJump(Number(event.target.value), 1)}
                aria-label="Simulation timeline"
                className="h-1 w-full accent-cyan-500"
              />
            </div>

            {showSettings && (
              <div className="mt-3 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-950">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Per-step latency
                  <input
                    type="range"
                    min="0"
                    max="900"
                    step="50"
                    value={latencyMs}
                    onChange={(event) => setLatencyMs(Number(event.target.value))}
                    className="mt-2 h-1 w-full accent-cyan-500"
                  />
                  <span className="mt-1 block font-mono text-cyan-600 dark:text-cyan-400">{latencyMs} ms</span>
                </label>
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Simplified packet loss
                  <input
                    type="range"
                    min="0"
                    max="50"
                    step="5"
                    value={lossPercent}
                    onChange={(event) => setLossPercent(Number(event.target.value))}
                    className="mt-2 h-1 w-full accent-rose-500"
                  />
                  <span className="mt-1 block font-mono text-rose-600 dark:text-rose-400">{lossPercent}%</span>
                </label>
                <p className="text-[10px] leading-relaxed text-slate-500 sm:self-end">
                  These controls model a delay and loss percentage for learning. They are not a physical network emulator.
                </p>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between">
            <div className="flex rounded-lg border border-slate-200 p-1 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setViewMode('3d')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                  viewMode === '3d' ? 'bg-cyan-600 text-white' : 'text-slate-500'
                }`}
              >
                <Box className="h-3.5 w-3.5" /> 3D Scene
              </button>
              <button
                type="button"
                onClick={() => setViewMode('network')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                  viewMode === 'network' ? 'bg-cyan-600 text-white' : 'text-slate-500'
                }`}
              >
                <Workflow className="h-3.5 w-3.5" /> 2D Network
              </button>
              <button
                type="button"
                onClick={() => setViewMode('sequence')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                  viewMode === 'sequence' ? 'bg-cyan-600 text-white' : 'text-slate-500'
                }`}
              >
                <Table2 className="h-3.5 w-3.5" /> Sequence
              </button>
            </div>
            <span className="text-[10px] text-slate-500">All 3 modes share live simulation state</span>
          </div>

          {viewMode === '3d' ? (
            <Suspense fallback={<SkeletonSimulatorCanvas heightClass="min-h-[420px]" label="Loading 3D Three.js Engine..." />}>
              <NetworkScene
                simData={simData}
                currentStepIndex={stepIndex}
                packetProgress={packetProgress}
                showLabels={showLabels}
                onToggleLabels={() => setShowLabels((p) => !p)}
                showTrails={showTrails}
                onToggleTrails={() => setShowTrails((p) => !p)}
                showAllPackets={showAllPackets}
                selectedDeviceId={selectedDeviceId}
                onSelectDevice={setSelectedDeviceId}
                onSelectPacket={(st) => stopAndJump(st.stepNumber - 1, 1)}
                isCompleted={isCompleted}
                heightClass={isFullscreen ? 'h-[56vh] min-h-[420px] max-h-[760px]' : 'h-[420px]'}
              />
            </Suspense>
          ) : viewMode === 'network' ? (
            <Suspense fallback={<SkeletonSimulatorCanvas heightClass="min-h-[380px]" label="Loading 2D protocol topology..." />}>
              <NetworkTopologyCanvas
                simData={simData}
                currentStepIndex={stepIndex}
                packetProgress={packetProgress}
                showLabels={showLabels}
                showTrails={showTrails}
                showAllPackets={showAllPackets}
                selectedDeviceId={selectedDeviceId}
                onSelectDevice={setSelectedDeviceId}
                onSelectPacket={(st) => stopAndJump(st.stepNumber - 1, 1)}
                isCompleted={isCompleted}
              />
            </Suspense>
          ) : (
            <Suspense fallback={<SkeletonSimulatorCanvas heightClass="min-h-[360px]" label="Loading sequence diagram..." />}>
              <SequenceDiagram
                steps={simData.steps}
                devices={simData.devices}
                currentStepIndex={stepIndex}
                onSelectStep={(idx) => stopAndJump(idx, 1)}
              />
            </Suspense>
          )}

          <Suspense fallback={<SkeletonTable rows={4} cols={5} label="Loading packet capture table..." />}>
            <PacketCaptureTable
              key={`${simData.id}-${simData.activeScenarioId}`}
              steps={simData.steps}
              currentStepIndex={stepIndex}
              onSelectStep={(idx) => stopAndJump(idx, 1)}
            />
          </Suspense>

          {/* Mode A (Learning) / Mode B (Interactive) / Mode C (Challenge) */}
          <SimulatorModesPanel
            key={`${simData.id}-${simData.activeScenarioId}`}
            simData={simData}
            currentStep={currentStep}
            activeMode={activeMode}
            onChangeMode={setActiveMode}
            selectedScenarioId={simData.activeScenarioId}
            onSelectScenario={(sc) => {
              setScenarioId(sc);
              stopAndJump(0, 1);
            }}
            interactiveParams={interactiveParams}
            onApplyInteractive={(params) => {
              setInteractiveParams(params);
              stopAndJump(0, 0);
              setPlaying(true);
            }}
            onChallengeCompleted={(simId) => {
              setProgressMap((prev) => ({
                ...prev,
                [simId]: { ...(prev[simId] || {}), status: 'completed', best_challenge_score: 100 },
              }));
            }}
          />
        </div>

        {/* Right Panel: Packet Inspector & Synchronized Event Timeline */}
        <div className="space-y-4 xl:col-span-3">
          <PacketInspectorPanel
            step={currentStep}
            simData={simData}
            selectedDeviceId={selectedDeviceId}
            allSteps={simData.steps}
            onJumpToStep={(idx) => stopAndJump(idx, 1)}
          />

          {showEventDetails && (
            <EventTimelinePanel
              steps={simData.steps}
              currentStepIndex={stepIndex}
              onSelectStep={(idx) => stopAndJump(idx, 1)}
            />
          )}
        </div>
      </div>
    </div>
  );
}
