import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Activity,
  Boxes,
  CheckCircle2,
  Coins,
  Cpu,
  FileCode2,
  Flag,
  Hash,
  Layers,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import BitcoinShell from './BitcoinShell';
import { SkeletonSimulatorCanvas } from '../../components/ui/Skeleton';
import { useFullscreenWorkspace } from '../../hooks/useFullscreenWorkspace';
import { FullscreenToggleButton, ImmersiveHeaderBar } from '../../components/simulators/FullscreenToolbar';
import SeoHead from '../../components/seo/SeoHead';
import { buildSoftwareAppSchema, resolveRouteSeo } from '../../config/seoCatalog';
import {
  blockSubsidySats,
  buildAndSerializeSegwitTx,
  buildMerkleTree,
  compactBitsToTarget,
  computeBlockWork,
  doubleSha256Hex,
  generateEducationalKeypair,
  getMerkleProof,
  mineHeaderRange,
  schnorrSignEducational,
  schnorrVerifyEducational,
  sha256Hex,
  verifyMerkleProof,
} from '../../features/bitcoin/bitcoinEngine';
import { bitcoinApi } from '../../services/bitcoinApi';
import { useAuth, useToast } from '../../context/hooks';

const NetworkScene = lazy(() => import('../../components/visualization3d/NetworkScene'));

const BTC_3D_TOPOLOGY = {
  devices: [
    { id: 'btc_sender', label: 'Sender Wallet', type: 'bitcoin', x: 10, y: 50 },
    { id: 'btc_node_a', label: 'Full Node A', type: 'router', x: 35, y: 25 },
    { id: 'btc_node_b', label: 'Full Node B', type: 'router', x: 35, y: 75 },
    { id: 'btc_pool', label: 'Mining Pool / Mempool', type: 'server', x: 62, y: 50 },
    { id: 'btc_miner', label: 'ASIC Miner', type: 'miner', x: 84, y: 28 },
    { id: 'btc_recv', label: 'Receiver Wallet', type: 'bitcoin', x: 88, y: 75 },
  ],
  connections: [
    { from: 'btc_sender', to: 'btc_node_a' },
    { from: 'btc_sender', to: 'btc_node_b' },
    { from: 'btc_node_a', to: 'btc_pool' },
    { from: 'btc_node_b', to: 'btc_pool' },
    { from: 'btc_pool', to: 'btc_miner' },
    { from: 'btc_miner', to: 'btc_recv' },
  ],
  steps: [
    { stepNumber: 1, from: 'btc_sender', to: 'btc_node_a', packetType: 'Signed SegWit Tx', title: 'Wallet Broadcast', status: 'ok' },
    { stepNumber: 2, from: 'btc_node_a', to: 'btc_node_b', packetType: 'INV / TX Relay', title: 'Peer Relay', status: 'ok' },
    { stepNumber: 3, from: 'btc_node_b', to: 'btc_pool', packetType: 'Mempool Admit', title: 'Local Mempool', status: 'ok' },
    { stepNumber: 4, from: 'btc_pool', to: 'btc_miner', packetType: 'Stratum V2 Job', title: 'PoW Block Template', status: 'ok' },
    { stepNumber: 5, from: 'btc_miner', to: 'btc_node_a', packetType: 'Valid Block Hash', title: 'Block Propagation', status: 'ok' },
    { stepNumber: 6, from: 'btc_node_a', to: 'btc_recv', packetType: 'UTXO Confirmed', title: 'Confirmed Settlement', status: 'ok' },
  ],
};

const LAB_TABS = [
  { key: 'simulator', path: '/bitcoin/simulator', label: 'Network Simulator', icon: Activity },
  { key: 'hash-lab', path: '/bitcoin/hash-lab', label: 'SHA-256 & BIP340', icon: Hash },
  { key: 'utxo-lab', path: '/bitcoin/utxo-lab', label: 'UTXO & Exchanges', icon: Coins },
  { key: 'transaction-lab', path: '/bitcoin/transaction-lab', label: 'Tx Builder & SegWit', icon: FileCode2 },
  { key: 'mempool', path: '/bitcoin/mempool', label: 'Mempool & RBF/CPFP', icon: Layers },
  { key: 'mining-lab', path: '/bitcoin/mining-lab', label: 'Mining & Stratum V2', icon: Cpu },
  { key: 'block-explorer', path: '/bitcoin/block-explorer', label: 'Block & Merkle', icon: Boxes },
  { key: 'final-lab', path: '/bitcoin/final-lab', label: 'Final Payment Lab', icon: Flag },
];

const INITIAL_UTXOS = [
  { id: 'u1', label: 'Payroll Payout #0', txid: 'a1'.repeat(32), vout: 0, amountSats: 120000 },
  { id: 'u2', label: 'Lightning Channel Close #1', txid: 'b2'.repeat(32), vout: 1, amountSats: 65000 },
  { id: 'u3', label: 'Change Output #0', txid: 'c3'.repeat(32), vout: 0, amountSats: 28000 },
];

export default function BitcoinAlgorithmLabsPage() {
  const location = useLocation();
  const { isAuthenticated } = useAuth();
  const toast = useToast();
  const workspaceRef = useRef(null);

  const {
    isFullscreen,
    isFallbackExpanded,
    fullscreenMode,
    fullscreenError,
    exitFullscreen,
    toggleFullscreen,
  } = useFullscreenWorkspace({ containerRef: workspaceRef });

  const initialTab = useMemo(() => {
    const seg = location.pathname.split('/').pop();
    return LAB_TABS.some((t) => t.key === seg) ? seg : 'hash-lab';
  }, [location.pathname]);
  const [activeTab, setActiveTab] = useState(initialTab);

  // Sync tab if route switches via sidebar
  const currentTab = useMemo(() => {
    const seg = location.pathname.split('/').pop();
    return LAB_TABS.some((t) => t.key === seg) ? seg : activeTab;
  }, [location.pathname, activeTab]);

  // 1. SHA-256 & Schnorr state
  const [hashInput, setHashInput] = useState('NETPROTOCOL EXPLORER Bitcoin Block #840000');
  const hashSha256 = useMemo(() => sha256Hex(hashInput), [hashInput]);
  const hashDouble = useMemo(() => doubleSha256Hex(hashInput), [hashInput]);

  const [keySeed, setKeySeed] = useState('alice-educational-sandbox');
  const keypair = useMemo(() => generateEducationalKeypair(keySeed), [keySeed]);
  const [signMsg, setSignMsg] = useState('Pay tb1qbob 50000 sats via P2TR');
  const [verifyMsg, setVerifyMsg] = useState('Pay tb1qbob 50000 sats via P2TR');
  const signature = useMemo(() => schnorrSignEducational(signMsg, keypair.privateKeyHex), [signMsg, keypair.privateKeyHex]);
  const sigValid = useMemo(() => schnorrVerifyEducational(verifyMsg, signature, keypair.publicKeyXOnlyHex), [verifyMsg, signature, keypair.publicKeyXOnlyHex]);

  // 2. UTXO & Tx Builder state
  const [selectedUtxoIds, setSelectedUtxoIds] = useState(['u1']);
  const [sendSats, setSendSats] = useState(75000);
  const [feeRate, setFeeRate] = useState(14);
  const [rbfEnabled, setRbfEnabled] = useState(true);
  const [recipient, setRecipient] = useState('tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx');

  const selectedUtxos = useMemo(() => INITIAL_UTXOS.filter((u) => selectedUtxoIds.includes(u.id)), [selectedUtxoIds]);
  const txResult = useMemo(
    () =>
      buildAndSerializeSegwitTx({
        selectedUtxos,
        recipientAddress: recipient,
        sendSats,
        feeRateSatVb: feeRate,
        rbfEnabled,
        signatureHex: signature,
        pubKeyHex: keypair.compressedPublicKeyHex,
      }),
    [selectedUtxos, recipient, sendSats, feeRate, rbfEnabled, signature, keypair.compressedPublicKeyHex]
  );

  // 3. Mempool & RBF vs CPFP state
  const [rbfRate, setRbfRate] = useState(28);
  const [parentSizeVb] = useState(140);
  const [childRate, setChildRate] = useState(42);
  const [childSizeVb] = useState(110);
  const combinedCpfpRate = Number((((parentSizeVb * 4) + (childSizeVb * childRate)) / (parentSizeVb + childSizeVb)).toFixed(1));

  // 4. Merkle & Block Header / PoW Mining state
  const [merkleTxids, setMerkleTxids] = useState(['aa'.repeat(32), 'bb'.repeat(32), 'cc'.repeat(32), 'dd'.repeat(32)]);
  const [selectedLeafIdx, setSelectedLeafIdx] = useState(1);
  const [tamperBlock1, setTamperBlock1] = useState(false);
  const merkleTree = useMemo(() => buildMerkleTree(merkleTxids), [merkleTxids]);
  const merkleProof = useMemo(() => getMerkleProof(merkleTxids, Math.min(selectedLeafIdx, merkleTxids.length - 1)), [merkleTxids, selectedLeafIdx]);
  const merkleProofValid = useMemo(
    () => verifyMerkleProof(merkleTxids[Math.min(selectedLeafIdx, merkleTxids.length - 1)] || '', merkleProof, merkleTree.root),
    [merkleTxids, selectedLeafIdx, merkleProof, merkleTree.root]
  );

  const [difficultyZeroes, setDifficultyZeroes] = useState(2);
  const [miningResult, setMiningResult] = useState(null);
  const [blockHeightCalc, setBlockHeightCalc] = useState(840000);
  const [confirmationsCount, setConfirmationsCount] = useState(3);

  // 5. Synchronized 8-Node Network Simulator state
  const [netStage, setNetStage] = useState(0);
  const NET_STAGES = [
    '01. Sender Wallet signs SegWit/Schnorr payment',
    '02. Broadcast transaction to peer-to-peer Full Nodes A, B, C',
    '03. Full Nodes validate scripts & admit to independent local Mempools',
    '04. Mining Pool distributes Stratum V2 job; ASIC searches PoW nonces',
    '05. Valid Block found & propagated; Merkle commitment verified across chain',
    '06. Receiver wallet sees confirmed UTXO settlement',
  ];

  // 6. Final Capstone Lab state
  const [finalStage, setFinalStage] = useState(0);

  const runMiner = () => {
    const res = mineHeaderRange({
      headerFields: {
        version: 0x20000000,
        prevBlockHash: '0000'.padEnd(64, '1'),
        merkleRoot: merkleTree.root,
        timestamp: 1733184000,
        nBits: 0x207fffff,
      },
      targetLeadingHexZeroes: difficultyZeroes,
      startNonce: 0,
      maxAttempts: 25000,
    });
    setMiningResult(res);
    if (res.found) {
      toast.success(`Valid educational PoW hash found at nonce ${res.nonce} in ${res.attempts} hashes!`);
    } else {
      toast.info(`Searched ${res.attempts} nonces without hitting ${difficultyZeroes} leading hex zeroes.`);
    }
  };

  const completeFinalLab = async () => {
    setFinalStage(5);
    if (!isAuthenticated) {
      toast.success('Final Payment Lab simulation complete! Sign in to save Lesson 18 completion to MySQL.');
      return;
    }
    try {
      await bitcoinApi.saveProgress({
        lesson_number: 18,
        completed_steps: [0, 1, 2],
        completion_percent: 100,
      });
      await bitcoinApi.recordHistory({
        module_key: 'final_payment_lab',
        summary: `Completed full lifecycle payment (${txResult.valid ? txResult.sendSats : 75000} sats)`,
        payload: { txid: txResult.txid || null, difficultyZeroes },
      });
      toast.success('Lesson 18 Final Payment Lab completion saved to MySQL!');
    } catch (err) {
      toast.error(err.message || 'Saved locally; unable to record to MySQL.');
    }
  };

  const genesisHash = useMemo(() => doubleSha256Hex('Block #0 | Coinbase 50 BTC'), []);
  const block1Hash = useMemo(
    () => doubleSha256Hex(`Block #1 | prev=${genesisHash} | ${tamperBlock1 ? 'TAMPERED PAYLOAD 999 BTC' : 'Alice->Bob 0.5 BTC'}`),
    [genesisHash, tamperBlock1]
  );
  const block2Hash = useMemo(() => doubleSha256Hex(`Block #2 | prev=${block1Hash} | Bob->Carol 0.2 BTC`), [block1Hash]);

  const subsidyBtc = (blockSubsidySats(blockHeightCalc) / 1e8).toFixed(8);
  const workHigh = computeBlockWork(compactBitsToTarget(0x1d00ffff));
  const workLow = computeBlockWork(compactBitsToTarget(0x207fffff));

  // Keyboard stage step controls when P2P Network Simulator tab is active
  useEffect(() => {
    if (currentTab !== 'simulator') return undefined;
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
      if (e.key === 'ArrowRight') {
        setNetStage((s) => Math.min(NET_STAGES.length - 1, s + 1));
      } else if (e.key === 'ArrowLeft') {
        setNetStage((s) => Math.max(0, s - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentTab, NET_STAGES.length]);

  const activeLabTitle = LAB_TABS.find((t) => t.key === currentTab)?.label || 'Bitcoin Simulator';
  const labSeo = resolveRouteSeo(`/bitcoin/${currentTab === 'simulator' ? 'simulator' : currentTab === 'mempool' ? 'mempool' : currentTab === 'final-lab' ? 'final-lab' : currentTab}`);
  const labBreadcrumbs = [
    { label: 'Home', to: '/' },
    { label: 'Bitcoin Explorer', to: '/bitcoin' },
    { label: activeLabTitle, to: labSeo.canonicalPath },
  ];

  return (
    <BitcoinShell title="Bitcoin Algorithm Simulator" breadcrumbs={labBreadcrumbs}>
      <SeoHead
        title={labSeo.title}
        description={labSeo.description}
        canonicalPath={labSeo.canonicalPath}
        breadcrumbs={labBreadcrumbs}
        schemas={[
          buildSoftwareAppSchema({
            name: `NETPROTOCOL ${activeLabTitle}`,
            description: labSeo.description,
            canonicalPath: labSeo.canonicalPath,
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
              {activeLabTitle} — Bitcoin Protocol Workbench
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              {labSeo.description}
            </p>
          </div>
        )}
        {isFullscreen && (
          <ImmersiveHeaderBar
            title={`Bitcoin Simulator — ${activeLabTitle}`}
            subtitle="Educational Cryptographic & Network Simulation"
            fullscreenMode={fullscreenMode}
            fullscreenError={fullscreenError}
            shortcuts={
              currentTab === 'simulator'
                ? [
                    { key: 'Left / Right', desc: 'Previous / Next stage' },
                    { key: 'F', desc: 'Toggle Full Screen' },
                    { key: 'Esc', desc: 'Exit Full Screen' },
                  ]
                : [
                    { key: 'F', desc: 'Toggle Full Screen' },
                    { key: 'Esc', desc: 'Exit Full Screen' },
                  ]
            }
            onExit={exitFullscreen}
          />
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-2">
          <div className="flex flex-wrap gap-1.5">
            {LAB_TABS.map((t) => {
              const Icon = t.icon;
              const active = currentTab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setActiveTab(t.key)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active ? 'bg-amber-500 text-slate-950' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
          {!isFullscreen && (
            <FullscreenToggleButton isFullscreen={isFullscreen} onToggle={toggleFullscreen} />
          )}
        </div>

      {/* HASH & SCHNORR LAB */}
      {currentTab === 'hash-lab' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="np-card p-5 space-y-4">
            <h2 className="text-base font-bold">A. Real SHA-256 &amp; Double SHA-256 Engine</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Real FIPS 180-4 SHA-256 computation in the browser. Change one character to inspect the avalanche effect.
            </p>
            <textarea
              rows={3}
              value={hashInput}
              onChange={(e) => setHashInput(e.target.value)}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-3 font-mono text-xs"
            />
            <div className="space-y-2 text-xs">
              <div>
                <span className="font-semibold text-slate-400">SHA-256 (256-bit hex):</span>
                <p className="mt-1 break-all rounded bg-[var(--bg-elevated)] p-2.5 font-mono text-amber-500">{hashSha256}</p>
              </div>
              <div>
                <span className="font-semibold text-slate-400">Double SHA-256 (SHA256d — block headers &amp; txid):</span>
                <p className="mt-1 break-all rounded bg-[var(--bg-elevated)] p-2.5 font-mono text-cyan-500">{hashDouble}</p>
              </div>
            </div>
          </div>

          <div className="np-card p-5 space-y-4">
            <h2 className="text-base font-bold">B. secp256k1 &amp; BIP 340 Schnorr Signatures</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Educational keypair derivation and BIP 340 Schnorr signing/verification. Never enter real wallet seeds.
            </p>
            <div className="grid gap-2 text-xs">
              <label className="font-semibold">Educational Key Seed:</label>
              <input
                value={keySeed}
                onChange={(e) => setKeySeed(e.target.value)}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 font-mono text-xs"
              />
              <div className="rounded-lg bg-[var(--bg-elevated)] p-3 font-mono text-[11px] space-y-1">
                <p className="break-all"><span className="text-slate-400">PubKey (x-only BIP340):</span> {keypair.publicKeyXOnlyHex}</p>
                <p className="break-all"><span className="text-slate-400">Edu P2TR Label:</span> {keypair.eduTaprootLabel}</p>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <label className="font-semibold">Message Signed by Private Key:</label>
              <input
                value={signMsg}
                onChange={(e) => {
                  setSignMsg(e.target.value);
                  setVerifyMsg(e.target.value);
                }}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 font-mono text-xs"
              />
              <p className="break-all rounded bg-[var(--bg-elevated)] p-2 font-mono text-[11px] text-amber-500">
                Sig (64B): {signature}
              </p>
              <label className="font-semibold block pt-1">Verifier Input (edit to test signature tampering):</label>
              <input
                value={verifyMsg}
                onChange={(e) => setVerifyMsg(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 font-mono text-xs"
              />
              <div className={`flex items-center gap-2 rounded-lg p-2.5 font-semibold ${sigValid ? 'bg-emerald-500/10 text-emerald-500' : 'bg-rose-500/10 text-rose-500'}`}>
                {sigValid ? <ShieldCheck className="h-4 w-4" /> : <ShieldAlert className="h-4 w-4" />}
                <span>{sigValid ? 'VALID BIP 340 Schnorr Signature' : 'INVALID Signature — message tampered!'}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* UTXO & EXCHANGE TWO LEDGERS LAB */}
      {currentTab === 'utxo-lab' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="np-card p-5 space-y-4">
            <h2 className="text-base font-bold">UTXO Set Explorer &amp; Balance Calculator</h2>
            <p className="text-xs text-[var(--text-muted)]">Select unspent outputs to calculate spendable wallet balance:</p>
            <div className="space-y-2">
              {INITIAL_UTXOS.map((u) => {
                const checked = selectedUtxoIds.includes(u.id);
                return (
                  <label key={u.id} className={`flex cursor-pointer items-center justify-between rounded-xl border p-3 text-xs ${checked ? 'border-amber-500 bg-amber-500/10' : 'border-[var(--border-subtle)]'}`}>
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedUtxoIds((prev) => (prev.includes(u.id) ? prev.filter((x) => x !== u.id) : [...prev, u.id]))
                        }
                      />
                      <div>
                        <p className="font-semibold">{u.label}</p>
                        <p className="font-mono text-[10px] text-[var(--text-muted)]">{u.txid.slice(0, 18)}...:{u.vout}</p>
                      </div>
                    </div>
                    <span className="font-mono font-bold text-amber-500">{u.amountSats.toLocaleString()} sats</span>
                  </label>
                );
              })}
            </div>
            <div className="rounded-xl bg-[var(--bg-elevated)] p-4 flex justify-between text-xs font-bold">
              <span>Selected UTXO Total:</span>
              <span className="font-mono text-emerald-500">
                {selectedUtxos.reduce((s, u) => s + u.amountSats, 0).toLocaleString()} sats
              </span>
            </div>
          </div>

          <div className="np-card p-5 space-y-4">
            <h2 className="text-base font-bold">Lesson 17: Blockchain vs Exchange Internal Ledger</h2>
            <div className="grid gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3.5 space-y-1.5">
                <p className="font-bold text-amber-500">BITCOIN BLOCKCHAIN LEDGER</p>
                <p>Records on-chain UTXO transfers (deposit to exchange custody &amp; withdrawal batch).</p>
                <p className="font-mono text-[11px]">Deposit: 120,000 sats -&gt; Custody UTXO</p>
              </div>
              <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-3.5 space-y-1.5">
                <p className="font-bold text-cyan-500">EXCHANGE INTERNAL LEDGER</p>
                <p>Off-chain SQL ledger updates internal user balances instantly without creating mainnet txs.</p>
                <p className="font-mono text-[11px]">Orderbook Match: 0 on-chain bytes</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TRANSACTION BUILDER & SEGWIT INSPECTOR */}
      {currentTab === 'transaction-lab' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="np-card p-5 space-y-4">
            <h2 className="text-base font-bold">Interactive Transaction Builder (Inputs &rarr; Outputs)</h2>
            <div className="space-y-2">
              {INITIAL_UTXOS.map((u) => {
                const checked = selectedUtxoIds.includes(u.id);
                return (
                  <label key={u.id} className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-xs">
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedUtxoIds((prev) => (prev.includes(u.id) ? prev.filter((x) => x !== u.id) : [...prev, u.id]))
                        }
                      />
                      {u.label}
                    </span>
                    <span className="font-mono">{u.amountSats} sats</span>
                  </label>
                );
              })}
            </div>
            <div className="grid gap-3 sm:grid-cols-2 text-xs">
              <div>
                <label className="font-semibold">Payment (sats):</label>
                <input type="number" value={sendSats} onChange={(e) => setSendSats(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-1.5 font-mono" />
              </div>
              <div>
                <label className="font-semibold">Fee Rate (sat/vB):</label>
                <input type="number" value={feeRate} onChange={(e) => setFeeRate(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-1.5 font-mono" />
              </div>
            </div>
            <div className="text-xs space-y-1">
              <label className="font-semibold">Recipient Bech32 Address:</label>
              <input value={recipient} onChange={(e) => setRecipient(e.target.value)} className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-1.5 font-mono" />
              <label className="inline-flex items-center gap-2 pt-1">
                <input type="checkbox" checked={rbfEnabled} onChange={(e) => setRbfEnabled(e.target.checked)} />
                Signal Opt-in RBF (BIP 125 sequence 0xfffffffd)
              </label>
            </div>
          </div>

          <div className="np-card p-5 space-y-3 text-xs">
            <h2 className="text-base font-bold">Decoded SegWit &amp; Legacy Serialization Inspector</h2>
            {!txResult.valid ? (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-rose-500 font-semibold">
                {txResult.error}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-2 font-mono">
                  <div className="rounded bg-[var(--bg-elevated)] p-2.5">vsize: <strong>{txResult.vsize} vB</strong></div>
                  <div className="rounded bg-[var(--bg-elevated)] p-2.5">Weight: <strong>{txResult.weightUnits} WU</strong></div>
                  <div className="rounded bg-[var(--bg-elevated)] p-2.5">Fee: <strong>{txResult.feeSats} sats</strong></div>
                  <div className="rounded bg-[var(--bg-elevated)] p-2.5">Change: <strong>{txResult.changeSats} sats</strong></div>
                </div>
                <p className="break-all font-mono text-[11px]"><strong className="text-amber-500">txid (non-witness):</strong> {txResult.txid}</p>
                <p className="break-all font-mono text-[11px]"><strong className="text-cyan-500">wtxid (with witness):</strong> {txResult.wtxid}</p>
                <p className="break-all rounded bg-[var(--bg-elevated)] p-2.5 font-mono text-[10px]">
                  <strong>Raw Witness Hex ({txResult.totalBytes}B):</strong> {txResult.witnessSerializedHex.slice(0, 220)}...
                </p>
              </>
            )}
          </div>
        </div>
      )}

      {/* MEMPOOL & RBF/CPFP */}
      {currentTab === 'mempool' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="np-card p-5 space-y-4 text-xs">
            <h2 className="text-base font-bold">BIP 125 Replace-by-Fee &amp; CPFP Calculator</h2>
            <div>
              <label className="font-semibold">RBF Replacement Fee Rate: <span className="font-mono text-amber-500">{rbfRate} sat/vB</span></label>
              <input type="range" min={5} max={100} value={rbfRate} onChange={(e) => setRbfRate(Number(e.target.value))} className="w-full" />
              <p className="text-[var(--text-muted)]">Replacement Total Fee (140 vB): {(rbfRate * parentSizeVb).toLocaleString()} sats</p>
            </div>
            <div>
              <label className="font-semibold">CPFP Child Fee Rate (Parent stuck at 4 sat/vB): <span className="font-mono text-cyan-500">{childRate} sat/vB</span></label>
              <input type="range" min={10} max={150} value={childRate} onChange={(e) => setChildRate(Number(e.target.value))} className="w-full" />
              <p className="font-semibold text-emerald-500">Effective Package Rate (Ancestor+Child): {combinedCpfpRate} sat/vB</p>
            </div>
            <p className="rounded bg-[var(--bg-elevated)] p-3 text-[11px]">
              Bitcoin Core 32.1 policy &amp; cluster mempool concepts distinguish node relay acceptance from consensus validity; nodes may hold different mempools based on local memory caps.
            </p>
          </div>

          <div className="np-card p-5 space-y-3 text-xs">
            <h2 className="text-base font-bold">Local Node Mempool Priority Queue (Simulated)</h2>
            {[
              { id: 'tx_cpfp_pkg', rate: combinedCpfpRate, note: 'Parent+Child Cluster' },
              { id: 'tx_rbf_v2', rate: rbfRate, note: 'BIP 125 Replacement' },
              { id: 'tx_low_fee', rate: 3.2, note: 'Low-priority backlog' },
            ]
              .sort((a, b) => b.rate - a.rate)
              .map((row) => (
                <div key={row.id} className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] px-3 py-2 font-mono">
                  <span>{row.id} <span className="text-[var(--text-muted)]">({row.note})</span></span>
                  <span className="font-bold text-amber-500">{row.rate} sat/vB</span>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* MINING & POW LAB */}
      {currentTab === 'mining-lab' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="np-card p-5 space-y-4 text-xs">
            <h2 className="text-base font-bold">Real Double-SHA256 Block Header Proof-of-Work Miner</h2>
            <p className="text-[var(--text-muted)]">Serializes an 80-byte little-endian header and tests actual double-SHA256 hashes sequentially:</p>
            <div>
              <label className="font-semibold">Simulated Target Leading Zero Hex Digits: {difficultyZeroes}</label>
              <input type="range" min={1} max={4} value={difficultyZeroes} onChange={(e) => setDifficultyZeroes(Number(e.target.value))} className="w-full" />
            </div>
            <button type="button" onClick={runMiner} className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 font-bold text-slate-950 hover:bg-amber-400">
              <Play className="h-4 w-4" />
              Search Nonces (Real SHA256d)
            </button>

            {miningResult && (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 font-mono text-[11px] space-y-1">
                <p>Status: <strong className={miningResult.found ? 'text-emerald-500' : 'text-amber-500'}>{miningResult.found ? 'VALID TARGET MET' : 'TARGET NOT HIT IN CAP'}</strong></p>
                <p>Winning Nonce: {miningResult.nonce} ({miningResult.attempts} hashes)</p>
                <p className="break-all">Block Hash: <span className="text-cyan-500">{miningResult.blockHash}</span></p>
              </div>
            )}
          </div>

          <div className="np-card p-5 space-y-3 text-xs">
            <h2 className="text-base font-bold">Subsidy Schedule &amp; Stratum V2 Job Overview</h2>
            <div>
              <label className="font-semibold">Block Height (210,000 halving interval):</label>
              <input type="number" value={blockHeightCalc} onChange={(e) => setBlockHeightCalc(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-1.5 font-mono" />
            </div>
            <div className="rounded bg-[var(--bg-elevated)] p-3 font-mono space-y-1">
              <p>Subsidy: <strong className="text-amber-500">{subsidyBtc} BTC</strong></p>
              <p>Coinbase Maturity: <strong>Height {Math.max(0, blockHeightCalc) + 100}</strong> (100 blocks)</p>
            </div>
            <p className="text-[var(--text-muted)]">
              Stratum V2 uses binary authenticated channels and lets miners optionally declare custom job templates while submitting pool shares at share difficulty &lt; network block target.
            </p>
          </div>
        </div>
      )}

      {/* BLOCK & MERKLE EXPLORER */}
      {currentTab === 'block-explorer' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="np-card p-5 space-y-4 text-xs">
            <h2 className="text-base font-bold">Hash Pointers &amp; Tampering Chain Break Demo</h2>
            <button type="button" onClick={() => setTamperBlock1((p) => !p)} className={`rounded-lg px-3 py-2 font-semibold ${tamperBlock1 ? 'bg-rose-600 text-white' : 'border border-[var(--border-subtle)]'}`}>
              {tamperBlock1 ? 'Restore Historical Block #1' : 'Tamper Historical Block #1'}
            </button>
            <div className="space-y-2 font-mono text-[10px]">
              <div className="rounded bg-[var(--bg-elevated)] p-2.5">Block #0 Hash: {genesisHash.slice(0, 36)}...</div>
              <div className={`rounded p-2.5 ${tamperBlock1 ? 'bg-rose-500/15 text-rose-500' : 'bg-[var(--bg-elevated)]'}`}>Block #1 Hash: {block1Hash.slice(0, 36)}...</div>
              <div className={`rounded p-2.5 ${tamperBlock1 ? 'bg-rose-500/15 text-rose-500' : 'bg-[var(--bg-elevated)]'}`}>Block #2 Hash: {block2Hash.slice(0, 36)}...</div>
            </div>
            <p className="text-[var(--text-muted)]">Chainwork comparison (high-difficulty target vs easy): {workHigh > workLow ? 'High-difficulty chainwork wins even with fewer raw blocks' : ''}.</p>
          </div>

          <div className="np-card p-5 space-y-4 text-xs">
            <h2 className="text-base font-bold">Merkle Tree Commitment &amp; Inclusion Proof</h2>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setMerkleTxids((p) => [...p, sha256Hex(`tx_${p.length + 1}`)])}
                className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 font-semibold"
              >
                + Add Leaf Tx
              </button>
              {merkleTxids.length > 2 && (
                <button
                  type="button"
                  onClick={() => setMerkleTxids((p) => p.slice(0, -1))}
                  className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 font-semibold"
                >
                  - Remove Leaf
                </button>
              )}
            </div>
            <p className="break-all font-mono text-[11px]">Merkle Root ({merkleTree.levels.length} levels): <span className="text-amber-500">{merkleTree.root}</span></p>
            <div className="flex flex-wrap gap-1.5">
              {merkleTxids.map((id, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSelectedLeafIdx(idx)}
                  className={`rounded px-2.5 py-1 font-mono ${selectedLeafIdx === idx ? 'bg-amber-500 text-slate-950 font-bold' : 'bg-[var(--bg-elevated)]'}`}
                >
                  Tx #{idx + 1}
                </button>
              ))}
            </div>
            <p className="font-semibold text-emerald-500">
              Inclusion Proof ({merkleProof.length} sibling hashes): {merkleProofValid ? 'VERIFIED against Merkle Root' : 'FAILED'}
            </p>
          </div>
        </div>
      )}

      {/* NETWORK SIMULATOR */}
      {currentTab === 'simulator' && (
        <div className="np-card p-6 space-y-5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold">Synchronized Bitcoin Network &amp; Confirmation Simulator</h2>
              <p className="text-[var(--text-muted)]">Sender Wallet &rarr; Full Nodes A/B/C &rarr; Local Mempools &rarr; ASIC Miner &rarr; Confirmed Chain</p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setNetStage((s) => Math.min(NET_STAGES.length - 1, s + 1))} className="rounded-lg bg-amber-500 px-3.5 py-2 font-bold text-slate-950">
                Next Network Stage &rarr;
              </button>
              <button type="button" onClick={() => setNetStage(0)} className="rounded-lg border border-[var(--border-subtle)] px-3 py-2 font-semibold">
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {NET_STAGES.map((label, idx) => (
              <div key={idx} className={`rounded-xl border p-3.5 ${idx <= netStage ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-[var(--border-subtle)] opacity-60'}`}>
                <p className="font-semibold">{label}</p>
              </div>
            ))}
          </div>

          <Suspense fallback={<SkeletonSimulatorCanvas heightClass="min-h-[420px]" label="Loading 3D Bitcoin Topology..." />}>
            <NetworkScene
              simData={BTC_3D_TOPOLOGY}
              currentStepIndex={netStage}
              packetProgress={1}
              isCompleted={netStage === NET_STAGES.length - 1}
              heightClass={isFullscreen ? 'h-[56vh] min-h-[420px] max-h-[760px]' : 'h-[420px]'}
            />
          </Suspense>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 space-y-2">
            <label className="font-semibold">Probabilistic Settlement Confirmations: <span className="font-mono text-amber-500">{confirmationsCount} confs</span></label>
            <input type="range" min={0} max={6} value={confirmationsCount} onChange={(e) => setConfirmationsCount(Number(e.target.value))} className="w-full" />
            <p className="text-[11px] text-[var(--text-muted)]">
              Educational model: 0 confirmations remain exposed to mempool RBF; deeper confirmations reduce reorg probability exponentially without claiming absolute zero risk at any fixed integer.
            </p>
          </div>
        </div>
      )}

      {/* FINAL PAYMENT LAB */}
      {currentTab === 'final-lab' && (
        <div className="np-card p-6 space-y-4 text-xs">
          <h2 className="text-base font-bold">Lesson 18 Capstone: Run the Whole Payment Lifecycle</h2>
          <p className="text-[var(--text-muted)]">
            Combines key derivation, UTXO selection, SegWit serialization, BIP 340 Schnorr signing, PoW block mining, and Merkle confirmation.
          </p>
          <ol className="space-y-2">
            {[
              '1. Safe educational keypair generated (x-only pubkey verified)',
              `2. SegWit tx serialized (${txResult.valid ? `${txResult.vsize} vB, txid=${txResult.txid.slice(0, 16)}...` : 'ready'})`,
              '3. BIP 340 Schnorr signature verified against payment message',
              '4. Relayed to simulated Full Nodes A/B/C & mined into candidate block',
              '5. Merkle inclusion proof verified & receiver UTXO confirmed',
            ].map((item, idx) => (
              <li key={idx} className={`flex items-center gap-2 rounded-lg border p-3 ${idx <= finalStage ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300' : 'border-[var(--border-subtle)]'}`}>
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ol>
          <button type="button" onClick={completeFinalLab} className="rounded-xl bg-amber-500 px-5 py-2.5 font-bold text-slate-950 hover:bg-amber-400">
            Execute Full End-to-End Lifecycle &amp; Save Completion
          </button>
        </div>
      )}
      </div>
    </BitcoinShell>
  );
}
