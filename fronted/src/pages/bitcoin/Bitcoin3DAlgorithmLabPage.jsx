import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Boxes,
  CheckCircle2,
  Coins,
  Cpu,
  FileCode2,
  Hash,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import BitcoinShell from './BitcoinShell';
import { SkeletonSimulatorCanvas } from '../../components/ui/Skeleton';
import { useFullscreenWorkspace } from '../../hooks/useFullscreenWorkspace';
import { FullscreenToggleButton, ImmersiveHeaderBar } from '../../components/simulators/FullscreenToolbar';
import SeoHead from '../../components/seo/SeoHead';
import { BITCOIN_ALGO_SEO, buildSoftwareAppSchema } from '../../config/seoCatalog';
import { compareSha256Avalanche, traceSha256 } from '../../engines/bitcoin/sha256TraceEngine';
import {
  buildBlockchainTrace,
  buildMerkleTrace,
  buildMiningTrace,
  buildSignatureTrace,
  buildUtxoAndTxTrace,
} from '../../engines/bitcoin/bitcoinAlgorithmTraceEngine';
import { sha256Hex } from '../../features/bitcoin/bitcoinEngine';

const BitcoinAlgorithm3DScene = lazy(() => import('../../components/bitcoin3d/BitcoinAlgorithm3DScene'));

const ALGO_LIST = [
  { key: 'sha256', route: '/bitcoin/algorithms/sha256', label: 'SHA-256 (64 Rounds)', icon: Hash },
  { key: 'merkle-tree', route: '/bitcoin/algorithms/merkle-tree', label: 'Merkle Tree', icon: Boxes },
  { key: 'signature', route: '/bitcoin/algorithms/signature', label: 'Signatures (BIP 340)', icon: ShieldCheck },
  { key: 'utxo', route: '/bitcoin/algorithms/utxo', label: 'UTXO Selection', icon: Coins },
  { key: 'transaction', route: '/bitcoin/algorithms/transaction', label: 'Tx Serialization', icon: FileCode2 },
  { key: 'mining', route: '/bitcoin/algorithms/mining', label: 'Mining & PoW', icon: Cpu },
  { key: 'blockchain', route: '/bitcoin/algorithms/blockchain', label: 'Blockchain Links', icon: Boxes },
];

const REG_NAMES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

const ROUTE_TO_KEY = {
  sha256: 'sha256',
  'hash-lab': 'sha256',
  'merkle-tree': 'merkle-tree',
  'block-explorer': 'merkle-tree',
  signature: 'signature',
  utxo: 'utxo',
  'utxo-lab': 'utxo',
  transaction: 'transaction',
  'transaction-lab': 'transaction',
  mining: 'mining',
  'mining-lab': 'mining',
  blockchain: 'blockchain',
};

const SAMPLE_UTXOS = [
  { id: 'u1', label: 'UTXO #1 (120k)', txid: 'a1'.repeat(32), vout: 0, amountSats: 120000 },
  { id: 'u2', label: 'UTXO #2 (65k)', txid: 'b2'.repeat(32), vout: 1, amountSats: 65000 },
  { id: 'u3', label: 'UTXO #3 (28k)', txid: 'c3'.repeat(32), vout: 0, amountSats: 28000 },
];

export default function Bitcoin3DAlgorithmLabPage() {
  const { algoSlug } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const workspaceRef = useRef(null);

  const {
    isFullscreen,
    isFallbackExpanded,
    fullscreenMode,
    fullscreenError,
    exitFullscreen,
    toggleFullscreen,
  } = useFullscreenWorkspace({ containerRef: workspaceRef });

  const tail = algoSlug || location.pathname.split('/').pop();
  const activeAlgo = ROUTE_TO_KEY[tail] || 'sha256';

  // Playback state shared across stepped algorithms
  const [stepIdx, setStepIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(350);

  // SHA-256 inputs + avalanche comparison
  const [shaInput, setShaInput] = useState('Hello Bitcoin');
  const [shaCompareB, setShaCompareB] = useState('hello Bitcoin');
  const shaTrace = useMemo(() => traceSha256(shaInput), [shaInput]);
  const avalanche = useMemo(() => compareSha256Avalanche(shaInput, shaCompareB), [shaInput, shaCompareB]);

  // Merkle inputs
  const [merkleTxs, setMerkleTxs] = useState([
    'Coinbase -> Miner (3.125 BTC)',
    'Alice -> Bob (0.050 BTC)',
    'Carol -> Dave (0.012 BTC)',
    'Eve -> Frank (0.080 BTC)',
  ]);
  const [selectedLeafIdx, setSelectedLeafIdx] = useState(1);
  const merkleTrace = useMemo(() => buildMerkleTrace(merkleTxs, selectedLeafIdx), [merkleTxs, selectedLeafIdx]);

  // Signature inputs
  const [sigSeed, setSigSeed] = useState('educational-alice-key');
  const [sigMessage, setSigMessage] = useState('Pay Bob 50,000 sats');
  const [sigVerifyMessage, setSigVerifyMessage] = useState('Pay Bob 50,000 sats');
  const sigTrace = useMemo(() => buildSignatureTrace(sigSeed, sigMessage, sigVerifyMessage), [sigSeed, sigMessage, sigVerifyMessage]);

  // UTXO & Tx inputs
  const [selectedUtxoIds, setSelectedUtxoIds] = useState(['u1']);
  const [sendSats, setSendSats] = useState(75000);
  const [feeRate, setFeeRate] = useState(12);
  const [recipientAddr, setRecipientAddr] = useState('tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx');
  const [rbfEnabled, setRbfEnabled] = useState(true);
  const utxoTxTrace = useMemo(
    () => buildUtxoAndTxTrace(SAMPLE_UTXOS, selectedUtxoIds, sendSats, feeRate, recipientAddr, rbfEnabled),
    [selectedUtxoIds, sendSats, feeRate, recipientAddr, rbfEnabled]
  );

  // Mining & Blockchain inputs
  const [diffZeroes, setDiffZeroes] = useState(2);
  const miningTrace = useMemo(() => buildMiningTrace('00'.repeat(32), merkleTrace.tree.root, diffZeroes), [merkleTrace.tree.root, diffZeroes]);
  const [tamperBlock, setTamperBlock] = useState(false);
  const chainTrace = useMemo(() => buildBlockchainTrace(tamperBlock), [tamperBlock]);

  const activeEvents = useMemo(() => {
    if (activeAlgo === 'sha256') return shaTrace.events;
    if (activeAlgo === 'merkle-tree') return merkleTrace.events;
    if (activeAlgo === 'signature') return sigTrace.events;
    if (activeAlgo === 'utxo' || activeAlgo === 'transaction') return utxoTxTrace.events;
    if (activeAlgo === 'mining') return miningTrace.events;
    return chainTrace.blocks.map((b, i) => ({
      step: i,
      type: b.valid ? 'BLOCK_VALIDATED' : 'BLOCK_INVALIDATED',
      title: b.label,
      detail: `prev=${b.prev.slice(0, 12)}... -> hash=${b.hash.slice(0, 14)}...`,
    }));
  }, [activeAlgo, shaTrace.events, merkleTrace.events, sigTrace.events, utxoTxTrace.events, miningTrace.events, chainTrace.blocks]);

  const clampedStep = Math.max(0, Math.min(activeEvents.length - 1, stepIdx));
  const currentEvent = activeEvents[clampedStep] || activeEvents[0];

  // Auto-playback timer with cleanup & auto-stop at end
  useEffect(() => {
    if (!playing) return undefined;
    const timer = window.setInterval(() => {
      setStepIdx((prev) => {
        if (prev >= activeEvents.length - 1) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, speedMs);
    return () => window.clearInterval(timer);
  }, [playing, speedMs, activeEvents.length]);

  // Keyboard step & playback shortcuts (respects text inputs & selects)
  useEffect(() => {
    const onKeyDown = (e) => {
      const t = e.target;
      if (
        t instanceof HTMLInputElement ||
        t instanceof HTMLTextAreaElement ||
        t instanceof HTMLSelectElement ||
        t?.isContentEditable
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.key === 'ArrowRight') {
        setPlaying(false);
        setStepIdx((s) => Math.min(activeEvents.length - 1, s + 1));
      } else if (e.key === 'ArrowLeft') {
        setPlaying(false);
        setStepIdx((s) => Math.max(0, s - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeEvents.length]);

  const selectAlgo = (key, route) => {
    setPlaying(false);
    setStepIdx(0);
    navigate(route || `/bitcoin/algorithms/${key}`);
  };

  // Build algorithm-specific 3D Scene Specification driven 100% by real computation state
  const sceneSpec = useMemo(() => {
    if (activeAlgo === 'sha256') {
      const regs = currentEvent?.registers || shaTrace.digestWords;
      const activeRound = currentEvent?.roundData?.round ?? -1;
      const nodes = regs.map((hexWord, i) => {
        const norm = parseInt(hexWord, 16) / 0xffffffff;
        const height = 0.5 + norm * 2.4;
        return {
          id: `reg_${REG_NAMES[i]}`,
          label: `${REG_NAMES[i].toUpperCase()}: ${hexWord}`,
          pos: { x: -3.8 + i * 1.1, y: height / 2 - 1.2, z: 0 },
          scaleY: height,
          colorHex: i === 0 || i === 4 ? 0xf59e0b : 0x06b6d4,
          active: activeRound >= 0 && (i === 0 || i === 4),
          shape: 'box',
        };
      });
      if (activeRound >= 0) {
        nodes.push({
          id: 'round_wt',
          label: `W[${activeRound}]=${currentEvent.roundData.Wt} | K[${activeRound}]=${currentEvent.roundData.Kt}`,
          pos: { x: 0, y: 2.35, z: -1.6 },
          scaleY: 0.75,
          colorHex: 0x6366f1,
          active: true,
          shape: 'cylinder',
        });
      }
      return {
        mode: 'sha256',
        renderKey: `sha-${clampedStep}-${shaTrace.digestHex.slice(0, 8)}`,
        statusTag: activeRound >= 0 ? `Round ${activeRound}/63` : currentEvent?.type,
        nodes,
        edges: activeRound >= 0 ? [{ fromPos: { x: 0, y: 2.35, z: -1.6 }, toPos: nodes[0].pos, active: true }] : [],
      };
    }

    if (activeAlgo === 'merkle-tree') {
      const activeSet = new Set(currentEvent?.activeNodeIds || []);
      const nodeMap = {};
      merkleTrace.nodes.forEach((n) => {
        nodeMap[n.id] = n;
      });
      return {
        mode: 'merkle',
        renderKey: `merkle-${clampedStep}-${merkleTrace.tree.root.slice(0, 8)}-${selectedLeafIdx}`,
        statusTag: merkleTrace.proofValid ? 'Merkle Proof Valid' : 'Invalid Proof',
        nodes: merkleTrace.nodes.map((n) => ({
          id: n.id,
          label: n.label,
          pos: n.pos,
          scaleY: n.role === 'root' ? 1.0 : 0.65,
          colorHex: n.role === 'root' ? 0x10b981 : n.role === 'target' ? 0xf59e0b : n.role === 'proof' ? 0x06b6d4 : 0x475569,
          active: activeSet.has(n.id) || n.role === 'target' || n.role === 'root',
          shape: n.role === 'root' ? 'cylinder' : 'box',
        })),
        edges: merkleTrace.edges
          .filter((e) => nodeMap[e.from] && nodeMap[e.to])
          .map((e) => ({
            fromPos: nodeMap[e.from].pos,
            toPos: nodeMap[e.to].pos,
            active: activeSet.has(e.to),
          })),
      };
    }

    if (activeAlgo === 'signature') {
      const curStage = currentEvent?.stageId || 'priv';
      const nodes = sigTrace.stages.map((st) => ({
        id: st.id,
        label: st.label,
        pos: st.pos,
        scaleY: st.id === curStage ? 1.35 : 0.85,
        colorHex: st.color,
        active: st.id === curStage,
        shape: st.id === 'verify' ? 'cylinder' : 'box',
      }));
      const edges = nodes.slice(0, -1).map((n, i) => ({
        fromPos: n.pos,
        toPos: nodes[i + 1].pos,
        active: i <= clampedStep,
      }));
      return {
        mode: 'signature',
        renderKey: `sig-${clampedStep}-${sigTrace.valid}-${sigTrace.sig.slice(0, 8)}`,
        statusTag: sigTrace.valid ? 'BIP340 VALID' : 'TAMPER REJECTED',
        nodes,
        edges,
      };
    }

    if (activeAlgo === 'utxo' || activeAlgo === 'transaction') {
      const tx = utxoTxTrace.tx;
      const utxoNodes = SAMPLE_UTXOS.map((u, idx) => {
        const isSel = selectedUtxoIds.includes(u.id);
        return {
          id: u.id,
          label: `${u.label}${isSel ? ' [SPENT]' : ''}`,
          pos: { x: -4.2, y: 1.5 - idx * 1.4, z: 0 },
          scaleY: 0.45,
          colorHex: isSel ? 0xf59e0b : 0x475569,
          active: isSel,
          shape: 'cylinder',
        };
      });
      const builderNode = {
        id: 'tx_builder',
        label: tx.valid ? `SegWit Tx (${tx.vsize} vB / ${tx.weightUnits} WU)` : 'INVALID SPEND',
        pos: { x: 0, y: 0.1, z: 0 },
        scaleY: 1.3,
        colorHex: tx.valid ? 0x6366f1 : 0xef4444,
        active: true,
        shape: 'box',
      };
      const outNodes = tx.valid
        ? [
            { id: 'out_recv', label: `Recipient: ${tx.sendSats} sats`, pos: { x: 4.2, y: 1.2, z: 0 }, scaleY: 0.6, colorHex: 0x10b981, active: true, shape: 'cylinder' },
            { id: 'out_change', label: `Change: ${tx.changeSats} sats`, pos: { x: 4.2, y: 0, z: 0 }, scaleY: 0.5, colorHex: 0x06b6d4, active: tx.changeSats > 0, shape: 'cylinder' },
            { id: 'out_fee', label: `Miner Fee: ${tx.feeSats} sats`, pos: { x: 4.2, y: -1.2, z: 0 }, scaleY: 0.45, colorHex: 0xf59e0b, active: true, shape: 'box' },
          ]
        : [];
      const allNodes = [...utxoNodes, builderNode, ...outNodes];
      const edges = [
        ...utxoNodes.filter((n) => n.active).map((n) => ({ fromPos: n.pos, toPos: builderNode.pos, active: true })),
        ...outNodes.map((o) => ({ fromPos: builderNode.pos, toPos: o.pos, active: true })),
      ];
      return {
        mode: activeAlgo,
        renderKey: `utxo-${tx.valid}-${tx.txid || 'err'}-${clampedStep}`,
        statusTag: tx.valid ? `txid: ${tx.txid.slice(0, 12)}...` : 'Blocked Overspend',
        nodes: allNodes,
        edges,
      };
    }

    if (activeAlgo === 'mining') {
      const hit = Boolean(currentEvent?.hit);
      const nVal = currentEvent?.nonce ?? 0;
      const nodes = [
        { id: 'hdr', label: '80-Byte Block Header', pos: { x: -4.2, y: 0, z: 0 }, scaleY: 0.9, colorHex: 0x6366f1, active: clampedStep === 0, shape: 'box' },
        { id: 'nonce', label: `Nonce = ${nVal}`, pos: { x: -1.4, y: 0, z: 0 }, scaleY: 0.85, colorHex: 0xf59e0b, active: true, shape: 'cylinder' },
        { id: 'sha256d', label: 'Double SHA-256', pos: { x: 1.4, y: 0, z: 0 }, scaleY: 1.0, colorHex: 0x06b6d4, active: true, shape: 'box' },
        { id: 'target', label: hit ? `VALID TARGET (${diffZeroes} Zeroes)` : 'MISS -> Retry Next Nonce', pos: { x: 4.4, y: 0, z: 0 }, scaleY: hit ? 1.4 : 0.7, colorHex: hit ? 0x10b981 : 0xef4444, active: hit, shape: 'cylinder' },
      ];
      return {
        mode: 'mining',
        renderKey: `pow-${clampedStep}-${nVal}-${diffZeroes}`,
        statusTag: `Toy Target (${diffZeroes} hex zeroes) • Nonce ${nVal}`,
        nodes,
        edges: [
          { fromPos: nodes[0].pos, toPos: nodes[1].pos, active: true },
          { fromPos: nodes[1].pos, toPos: nodes[2].pos, active: true },
          { fromPos: nodes[2].pos, toPos: nodes[3].pos, active: hit },
        ],
      };
    }

    // blockchain linked visualizer
    const bNodes = chainTrace.blocks.map((b, i) => ({
      id: `blk_${b.height}`,
      label: `${b.label} (${b.hash.slice(0, 8)}...)`,
      pos: { x: -3.5 + i * 3.5, y: 0, z: 0 },
      scaleY: 1.15,
      colorHex: b.valid ? 0x10b981 : 0xef4444,
      active: b.valid,
      shape: 'box',
    }));
    const bEdges = bNodes.slice(0, -1).map((n, i) => ({
      fromPos: bNodes[i + 1].pos,
      toPos: n.pos,
      active: chainTrace.blocks[i + 1].valid,
      colorHex: chainTrace.blocks[i + 1].valid ? 0x10b981 : 0xef4444,
    }));
    return {
      mode: 'blockchain',
      renderKey: `chain-${tamperBlock}`,
      statusTag: tamperBlock ? 'Chain Invalidated by Tampering' : 'All Hash Links Verified',
      nodes: bNodes,
      edges: bEdges,
    };
  }, [activeAlgo, currentEvent, shaTrace, clampedStep, merkleTrace, selectedLeafIdx, sigTrace, utxoTxTrace, selectedUtxoIds, diffZeroes, chainTrace, tamperBlock]);

  const activeAlgoLabel = ALGO_LIST.find((a) => a.key === activeAlgo)?.label || 'Bitcoin Algorithm Lab';
  const algoSeo = BITCOIN_ALGO_SEO[activeAlgo] || BITCOIN_ALGO_SEO.sha256;
  const algoBreadcrumbs = [
    { label: 'Home', to: '/' },
    { label: 'Bitcoin Explorer', to: '/bitcoin' },
    { label: algoSeo.label, to: algoSeo.canonicalPath },
  ];

  return (
    <BitcoinShell title="3D Bitcoin Algorithm Laboratory" breadcrumbs={algoBreadcrumbs}>
      <SeoHead
        title={algoSeo.title}
        description={algoSeo.description}
        canonicalPath={algoSeo.canonicalPath}
        breadcrumbs={algoBreadcrumbs}
        schemas={[
          buildSoftwareAppSchema({
            name: `NETPROTOCOL ${algoSeo.label}`,
            description: algoSeo.description,
            canonicalPath: algoSeo.canonicalPath,
          }),
        ]}
      />
      <div
        ref={workspaceRef}
        className={
          isFullscreen
            ? `${isFallbackExpanded ? 'fixed inset-0 z-50' : ''} h-full w-full space-y-4 overflow-y-auto bg-[var(--bg-primary)] p-4 sm:p-6`
            : 'space-y-4'
        }
      >
        {!isFullscreen && (
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {algoSeo.label} — Interactive 3D Visualization
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              {algoSeo.description}
            </p>
          </div>
        )}
        {isFullscreen && (
          <ImmersiveHeaderBar
            title={`Bitcoin 3D Lab — ${activeAlgoLabel}`}
            subtitle="Educational Cryptographic & Consensus Simulation"
            fullscreenMode={fullscreenMode}
            fullscreenError={fullscreenError}
            onExit={exitFullscreen}
            actions={
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setStepIdx((s) => Math.max(0, s - 1));
                  }}
                  aria-label="Previous step"
                  className="rounded-lg border border-slate-300 p-1.5 text-slate-600 dark:border-slate-700 dark:text-slate-300"
                >
                  <SkipBack className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
                >
                  {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  <span>{playing ? 'Pause' : 'Play'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setStepIdx((s) => Math.min(activeEvents.length - 1, s + 1));
                  }}
                  aria-label="Next step"
                  className="rounded-lg border border-slate-300 p-1.5 text-slate-600 dark:border-slate-700 dark:text-slate-300"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setStepIdx(0);
                  }}
                  aria-label="Restart steps"
                  className="rounded-lg border border-slate-300 p-1.5 text-slate-600 dark:border-slate-700 dark:text-slate-300"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            }
          />
        )}

        {/* Top Algorithm Switcher + Fullscreen Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-2">
          <div className="flex flex-wrap gap-1.5">
            {ALGO_LIST.map((a) => {
              const Icon = a.icon;
              const active = activeAlgo === a.key;
              return (
                <button
                  key={a.key}
                  type="button"
                  onClick={() => selectAlgo(a.key, a.route)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active ? 'bg-amber-500 text-slate-950' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{a.label}</span>
                </button>
              );
            })}
          </div>
          {!isFullscreen && (
            <FullscreenToggleButton isFullscreen={isFullscreen} onToggle={toggleFullscreen} />
          )}
        </div>

      {/* Unified 3-Column Laboratory Workspace */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* LEFT PANEL: Live Algorithm Inputs */}
        <div className="np-card p-4 space-y-4 text-xs lg:col-span-3">
          <h3 className="text-sm font-bold">Algorithm Configuration</h3>

          {activeAlgo === 'sha256' && (
            <div className="space-y-3">
              <div>
                <label className="font-semibold">Input Text:</label>
                <textarea rows={2} value={shaInput} onChange={(e) => { setShaInput(e.target.value); setStepIdx(0); }} className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-2 font-mono text-xs" />
              </div>
              <div>
                <label className="font-semibold">Avalanche Compare Input B:</label>
                <input value={shaCompareB} onChange={(e) => setShaCompareB(e.target.value)} className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2.5 py-1.5 font-mono text-xs" />
                <p className="mt-1.5 font-mono text-[11px] text-amber-500">
                  Bits Changed: {avalanche.diffBits}/256 ({avalanche.percentChanged}%)
                </p>
              </div>
              <button type="button" onClick={() => { setStepIdx(3); setPlaying(true); }} className="w-full rounded-lg bg-amber-500 py-2 font-bold text-slate-950 hover:bg-amber-400">
                Animate All 64 Rounds
              </button>
            </div>
          )}

          {activeAlgo === 'merkle-tree' && (
            <div className="space-y-3">
              <p className="text-[var(--text-muted)]">Select a transaction leaf to inspect its 3D inclusion proof path:</p>
              <div className="space-y-1.5">
                {merkleTxs.map((tx, idx) => (
                  <div key={idx} className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedLeafIdx(idx)}
                      className={`flex-1 truncate rounded-lg border px-2.5 py-1.5 text-left font-mono text-[11px] ${
                        selectedLeafIdx === idx ? 'border-amber-500 bg-amber-500/15 font-bold' : 'border-[var(--border-subtle)]'
                      }`}
                    >
                      #{idx + 1}: {tx}
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setMerkleTxs((p) => [...p, `Tx #${p.length + 1} (${Math.floor(Math.random() * 90) + 10}k sats)`])} className="flex-1 rounded-lg border border-[var(--border-subtle)] py-1.5 font-semibold hover:bg-[var(--bg-elevated)]">+ Add Tx</button>
                {merkleTxs.length > 2 && (
                  <button type="button" onClick={() => setMerkleTxs((p) => p.slice(0, -1))} className="flex-1 rounded-lg border border-[var(--border-subtle)] py-1.5 font-semibold hover:bg-[var(--bg-elevated)]">- Remove</button>
                )}
              </div>
            </div>
          )}

          {activeAlgo === 'signature' && (
            <div className="space-y-2.5">
              <label className="font-semibold block">Educational Key Seed:</label>
              <input value={sigSeed} onChange={(e) => setSigSeed(e.target.value)} className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2.5 py-1.5 font-mono" />
              <label className="font-semibold block">Signed Message:</label>
              <input value={sigMessage} onChange={(e) => { setSigMessage(e.target.value); setSigVerifyMessage(e.target.value); }} className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2.5 py-1.5 font-mono" />
              <label className="font-semibold block">Verifier Input (tamper test):</label>
              <input value={sigVerifyMessage} onChange={(e) => setSigVerifyMessage(e.target.value)} className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2.5 py-1.5 font-mono" />
            </div>
          )}

          {(activeAlgo === 'utxo' || activeAlgo === 'transaction') && (
            <div className="space-y-2.5">
              {SAMPLE_UTXOS.map((u) => (
                <label key={u.id} className="flex items-center justify-between rounded border border-[var(--border-subtle)] px-2.5 py-1.5">
                  <span className="flex items-center gap-1.5">
                    <input type="checkbox" checked={selectedUtxoIds.includes(u.id)} onChange={() => setSelectedUtxoIds((p) => (p.includes(u.id) ? p.filter((x) => x !== u.id) : [...p, u.id]))} />
                    {u.label}
                  </span>
                </label>
              ))}
              <label className="block font-semibold">Amount (sats):</label>
              <input type="number" value={sendSats} onChange={(e) => setSendSats(Number(e.target.value))} className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2.5 py-1.5 font-mono" />
              <label className="block font-semibold">Fee Rate (sat/vB):</label>
              <input type="number" value={feeRate} onChange={(e) => setFeeRate(Number(e.target.value))} className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2.5 py-1.5 font-mono" />
              <input value={recipientAddr} onChange={(e) => setRecipientAddr(e.target.value)} className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2.5 py-1.5 font-mono text-[10px]" />
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={rbfEnabled} onChange={(e) => setRbfEnabled(e.target.checked)} /> RBF Signaling (BIP 125)</label>
            </div>
          )}

          {activeAlgo === 'mining' && (
            <div className="space-y-3">
              <label className="font-semibold block">Toy Educational Target Zeroes: {diffZeroes}</label>
              <input type="range" min={1} max={3} value={diffZeroes} onChange={(e) => { setDiffZeroes(Number(e.target.value)); setStepIdx(0); }} className="w-full" />
              <p className="text-[11px] text-[var(--text-muted)]">
                Real Double-SHA256 searches 80-byte serialized headers. Clearly simplified toy difficulty for instant classroom responsiveness.
              </p>
            </div>
          )}

          {activeAlgo === 'blockchain' && (
            <div className="space-y-3">
              <button type="button" onClick={() => setTamperBlock((t) => !t)} className={`w-full rounded-lg px-3 py-2 font-bold ${tamperBlock ? 'bg-rose-600 text-white' : 'bg-amber-500 text-slate-950'}`}>
                {tamperBlock ? 'Restore Historical Block #1' : 'Tamper Historical Block #1'}
              </button>
              <p className="text-[11px] text-[var(--text-muted)]">
                Simulated chain commits prev_block_hash across blocks. Editing #1 invalidates downstream hashes immediately.
              </p>
            </div>
          )}
        </div>

        {/* CENTER PANEL: Event-Driven 3D Visualization + Timeline Controls */}
        <div className="space-y-3 lg:col-span-6">
          <Suspense fallback={<SkeletonSimulatorCanvas heightClass="min-h-[400px]" label="Loading 3D Three.js Scene..." />}>
            <BitcoinAlgorithm3DScene
              sceneSpec={sceneSpec}
              heightClass={isFullscreen ? 'h-[56vh] min-h-[400px] max-h-[740px]' : 'h-[400px]'}
              fallback2D={
                <div className="space-y-2 text-xs font-mono">
                  <p className="font-bold text-amber-500">{currentEvent?.title}</p>
                  <p className="break-all text-[var(--text-secondary)]">{currentEvent?.detail}</p>
                </div>
              }
            />
          </Suspense>

          {/* Bottom Execution Timeline & Playback Controls */}
          <div className="np-card p-3 space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button type="button" onClick={() => { setPlaying(false); setStepIdx((s) => Math.max(0, s - 1)); }} aria-label="Previous step" className="rounded border border-[var(--border-subtle)] p-1.5 hover:bg-[var(--bg-elevated)]"><SkipBack className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => setPlaying((p) => !p)} className="inline-flex items-center gap-1 rounded bg-amber-500 px-3 py-1.5 font-bold text-slate-950 hover:bg-amber-400">
                  {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {playing ? 'Pause' : 'Play'}
                </button>
                <button type="button" onClick={() => { setPlaying(false); setStepIdx((s) => Math.min(activeEvents.length - 1, s + 1)); }} aria-label="Next step" className="rounded border border-[var(--border-subtle)] p-1.5 hover:bg-[var(--bg-elevated)]"><SkipForward className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => { setPlaying(false); setStepIdx(0); }} aria-label="Reset steps" className="rounded border border-[var(--border-subtle)] p-1.5 hover:bg-[var(--bg-elevated)]"><RotateCcw className="h-3.5 w-3.5" /></button>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px]">Step {clampedStep + 1} / {activeEvents.length}</span>
                <select value={speedMs} onChange={(e) => setSpeedMs(Number(e.target.value))} aria-label="Animation speed" className="rounded border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2 py-1 font-mono text-[11px]">
                  <option value={700}>0.5x</option>
                  <option value={350}>1x</option>
                  <option value={140}>2.5x</option>
                </select>
              </div>
            </div>
            <input type="range" min={0} max={Math.max(0, activeEvents.length - 1)} value={clampedStep} onChange={(e) => { setPlaying(false); setStepIdx(Number(e.target.value)); }} className="w-full accent-amber-500" />
            <p className="font-mono text-[11px] text-cyan-600 dark:text-cyan-400">{currentEvent?.title}</p>
          </div>
        </div>

        {/* RIGHT PANEL: Real Computed Technical Values Inspector */}
        <div className="np-card p-4 space-y-3 text-xs lg:col-span-3">
          <h3 className="text-sm font-bold">Live Execution Values</h3>
          <p className="rounded bg-[var(--bg-elevated)] p-2 font-mono text-[11px] text-amber-500">
            {currentEvent?.type}
          </p>

          {activeAlgo === 'sha256' && (
            <div className="space-y-2.5">
              {currentEvent?.roundData && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-2.5 font-mono text-[10px] space-y-1">
                  <p>Round <strong>t = {currentEvent.roundData.round}</strong></p>
                  <p>W[{currentEvent.roundData.round}]: {currentEvent.roundData.Wt}</p>
                  <p>K[{currentEvent.roundData.round}]: {currentEvent.roundData.Kt}</p>
                  <p>S0={currentEvent.roundData.S0} | S1={currentEvent.roundData.S1}</p>
                  <p>Ch={currentEvent.roundData.Ch} | Maj={currentEvent.roundData.Maj}</p>
                  <p>T1={currentEvent.roundData.T1} | T2={currentEvent.roundData.T2}</p>
                </div>
              )}
              <div>
                <span className="font-semibold text-[var(--text-muted)]">Working Registers (a..h):</span>
                <div className="mt-1 grid grid-cols-2 gap-1 font-mono text-[10px]">
                  {(currentEvent?.registers || shaTrace.digestWords).map((val, i) => (
                    <div key={i} className="rounded bg-[var(--bg-elevated)] px-2 py-1">
                      <span className="text-slate-400">{REG_NAMES[i]}:</span> {val}
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <span className="font-semibold text-[var(--text-muted)]">Final 256-Bit Hex Digest:</span>
                <p className="mt-1 break-all rounded bg-[var(--bg-elevated)] p-2 font-mono text-[10px] text-emerald-500">{shaTrace.digestHex}</p>
              </div>
            </div>
          )}

          {activeAlgo === 'merkle-tree' && (
            <div className="space-y-2 font-mono text-[10px]">
              <p><strong>Merkle Root:</strong> <span className="break-all text-amber-500">{merkleTrace.tree.root}</span></p>
              <p><strong>Levels:</strong> {merkleTrace.tree.levels.length} | <strong>Proof Hashes:</strong> {merkleTrace.proof.length}</p>
              <p className={merkleTrace.proofValid ? 'text-emerald-500 font-bold' : 'text-rose-500 font-bold'}>
                {merkleTrace.proofValid ? 'Inclusion Proof VERIFIED' : 'Inclusion Proof FAILED'}
              </p>
              <p className="break-all text-[var(--text-muted)]">Selected Leaf TXID: {sha256Hex(merkleTxs[selectedLeafIdx] || '')}</p>
            </div>
          )}

          {activeAlgo === 'signature' && (
            <div className="space-y-2 font-mono text-[10px]">
              <div className={`flex items-center gap-1.5 rounded p-2 font-bold ${sigTrace.valid ? 'bg-emerald-500/10 text-emerald-500' : 'bg-rose-500/10 text-rose-500'}`}>
                {sigTrace.valid ? <CheckCircle2 className="h-4 w-4" /> : <ShieldAlert className="h-4 w-4" />}
                <span>{sigTrace.valid ? 'VALID BIP 340 SIGNATURE' : 'INVALID / TAMPERED'}</span>
              </div>
              <p className="break-all"><strong>PubKey x-only:</strong> {sigTrace.kp.publicKeyXOnlyHex}</p>
              <p className="break-all"><strong>Sig (64B R||s):</strong> {sigTrace.sig}</p>
            </div>
          )}

          {(activeAlgo === 'utxo' || activeAlgo === 'transaction') && (
            <div className="space-y-2 font-mono text-[10px]">
              {!utxoTxTrace.tx.valid ? (
                <p className="text-rose-500 font-bold">{utxoTxTrace.tx.error}</p>
              ) : (
                <>
                  <p><strong>vsize:</strong> {utxoTxTrace.tx.vsize} vB ({utxoTxTrace.tx.weightUnits} WU)</p>
                  <p><strong>Fee:</strong> {utxoTxTrace.tx.feeSats} sats | <strong>Change:</strong> {utxoTxTrace.tx.changeSats} sats</p>
                  <p className="break-all"><strong>TXID:</strong> {utxoTxTrace.tx.txid}</p>
                  <p className="break-all"><strong>WTXID:</strong> {utxoTxTrace.tx.wtxid}</p>
                </>
              )}
            </div>
          )}

          {activeAlgo === 'mining' && (
            <div className="space-y-2 font-mono text-[10px]">
              <p><strong>Result:</strong> {miningTrace.res.found ? `VALID (Nonce ${miningTrace.res.nonce})` : 'Searching...'}</p>
              <p><strong>Attempts:</strong> {miningTrace.res.attempts}</p>
              <p className="break-all"><strong>Current Hash:</strong> <span className="text-cyan-500">{currentEvent?.hash || miningTrace.res.blockHash}</span></p>
            </div>
          )}

          {activeAlgo === 'blockchain' && (
            <div className="space-y-2 font-mono text-[10px]">
              {chainTrace.blocks.map((b) => (
                <div key={b.height} className={`rounded border p-2 ${b.valid ? 'border-emerald-500/40' : 'border-rose-500/40 text-rose-500'}`}>
                  <p className="font-bold">{b.label}</p>
                  <p className="truncate">Hash: {b.hash}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
    </BitcoinShell>
  );
}
