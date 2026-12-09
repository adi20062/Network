import { useState } from 'react';
import { Cpu, FileText, Layers, ShieldAlert } from 'lucide-react';
import Badge from '../ui/Badge';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'header', label: 'Header' },
  { id: 'payload', label: 'Payload' },
  { id: 'timeline', label: 'Timeline' },
  { id: 'explanation', label: 'Explanation' },
];

export default function PacketInspectorPanel({
  step,
  simData,
  selectedDeviceId,
  allSteps = [],
  onJumpToStep,
}) {
  const [tab, setTab] = useState('overview');
  const pkt = step?.packet;
  const selectedDevice = simData.devices.find((d) => d.id === selectedDeviceId) || null;

  return (
    <div className="flex flex-col rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-cyan-500" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Packet Inspector</h3>
        </div>
        <Badge tone="amber">Simulated</Badge>
      </div>

      {/* Selected Device Quick Card */}
      {selectedDevice && (
        <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-950">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
              <Cpu className="h-3.5 w-3.5 text-cyan-500" />
              {selectedDevice.name}
            </span>
            <span className="font-mono text-cyan-500">{selectedDevice.ip}</span>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Role: {selectedDevice.role} &bull; State:{' '}
            <strong>{step?.deviceStates?.[selectedDevice.id] || 'Active'}</strong>
          </p>
        </div>
      )}

      {/* Inspector Tabs */}
      <div className="flex overflow-x-auto border-b border-slate-200 px-2 pt-2 text-[11px] font-semibold dark:border-slate-800">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`whitespace-nowrap border-b-2 px-3 py-1.5 transition-colors ${
              tab === t.id
                ? 'border-cyan-500 text-cyan-600 dark:text-cyan-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="p-4 text-xs">
        {!pkt ? (
          <p className="text-slate-500">Select any step or click an animated packet to inspect.</p>
        ) : tab === 'overview' ? (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-950">
                <p className="text-[10px] uppercase text-slate-400">Packet ID</p>
                <p className="font-mono font-semibold">{pkt.id}</p>
              </div>
              <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-950">
                <p className="text-[10px] uppercase text-slate-400">Protocol / Type</p>
                <p className="font-semibold">{pkt.protocol} ({pkt.type})</p>
              </div>
              <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-950">
                <p className="text-[10px] uppercase text-slate-400">Source IP:Port</p>
                <p className="font-mono">{pkt.srcIp}{pkt.srcPort ? `:${pkt.srcPort}` : ''}</p>
              </div>
              <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-950">
                <p className="text-[10px] uppercase text-slate-400">Dest IP:Port</p>
                <p className="font-mono">{pkt.dstIp}{pkt.dstPort ? `:${pkt.dstPort}` : ''}</p>
              </div>
              {(pkt.seq !== null || pkt.ack !== null) && (
                <>
                  <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-950">
                    <p className="text-[10px] uppercase text-slate-400">Sequence #</p>
                    <p className="font-mono">{pkt.seq ?? '—'}</p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-950">
                    <p className="text-[10px] uppercase text-slate-400">Ack #</p>
                    <p className="font-mono">{pkt.ack ?? '—'}</p>
                  </div>
                </>
              )}
              <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-950">
                <p className="text-[10px] uppercase text-slate-400">State</p>
                <p className="font-semibold capitalize">{pkt.state}</p>
              </div>
              <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-950">
                <p className="text-[10px] uppercase text-slate-400">Sim Time</p>
                <p className="font-mono">{pkt.timestamp}</p>
              </div>
            </div>
            <p className="flex items-center gap-1.5 text-[11px] text-amber-500">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              <span>{pkt.simulatedNotice}</span>
            </p>
          </div>
        ) : tab === 'header' ? (
          <div className="space-y-2">
            {Object.entries(pkt.headers || {}).map(([k, v]) => (
              <div
                key={k}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-800"
              >
                <span className="font-semibold text-slate-500">{k}</span>
                <span className="font-mono text-slate-900 dark:text-cyan-300">{String(v)}</span>
              </div>
            ))}
          </div>
        ) : tab === 'payload' ? (
          <div className="space-y-3">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs dark:border-slate-800 dark:bg-slate-950">
              <p className="mb-1 flex items-center gap-1 text-[10px] uppercase text-slate-400">
                <FileText className="h-3 w-3" /> Simulated Payload Summary
              </p>
              <p className="break-words text-slate-800 dark:text-slate-200">{pkt.payload || 'No payload'}</p>
            </div>
            {pkt.hexDump && (
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                <p className="mb-1.5 text-[10px] font-semibold uppercase text-cyan-400">
                  Simulated Hex &amp; ASCII View
                </p>
                <pre className="overflow-x-auto font-mono text-[11px] leading-relaxed text-emerald-300">
                  {pkt.hexDump}
                </pre>
              </div>
            )}
          </div>
        ) : tab === 'timeline' ? (
          <div className="max-h-56 space-y-1.5 overflow-y-auto">
            {allSteps.map((s, idx) => (
              <button
                key={s.packet.id}
                type="button"
                onClick={() => onJumpToStep(idx)}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left ${
                  s.stepNumber === step.stepNumber
                    ? 'bg-cyan-500/15 font-semibold text-cyan-500'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span>
                  #{s.stepNumber} {s.packet.label}
                </span>
                <span className="font-mono text-[10px] text-slate-400">{s.timestamp}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="space-y-2.5 leading-relaxed">
            <p className="font-semibold text-slate-900 dark:text-slate-100">{step.title}</p>
            <p className="text-slate-600 dark:text-slate-300">{step.explanation}</p>
            {step.terminology && (
              <div className="rounded-lg border border-cyan-500/30 bg-cyan-500/5 p-2.5 text-[11px] text-cyan-600 dark:text-cyan-300">
                <strong>Key Mechanism:</strong> {step.terminology}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
