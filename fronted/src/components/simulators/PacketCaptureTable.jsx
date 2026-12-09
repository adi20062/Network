import { useMemo, useState } from 'react';
import { Download, Search, Trash2 } from 'lucide-react';

export default function PacketCaptureTable({ steps, currentStepIndex, onSelectStep }) {
  const [query, setQuery] = useState('');
  const [protocol, setProtocol] = useState('All');
  const [capture, setCapture] = useState(() => steps);

  const protocols = useMemo(
    () => ['All', ...Array.from(new Set(capture.map((step) => step.packet.protocol).filter(Boolean)))],
    [capture]
  );

  const visible = capture.filter((step) => {
    const packet = step.packet;
    const matchesProtocol = protocol === 'All' || packet.protocol === protocol;
    const haystack = `${packet.protocol} ${packet.label} ${packet.srcIp} ${packet.dstIp} ${packet.type}`.toLowerCase();
    return matchesProtocol && haystack.includes(query.toLowerCase());
  });

  const exportCsv = () => {
    const rows = [
      ['No.', 'Time', 'Source', 'Destination', 'Protocol', 'Src Port', 'Dst Port', 'Length', 'Information', 'Status'],
      ...visible.map((step, index) => [
        index + 1,
        step.timestamp,
        `${step.packet.srcIp}:${step.packet.srcPort || ''}`,
        `${step.packet.dstIp}:${step.packet.dstPort || ''}`,
        step.packet.protocol,
        step.packet.srcPort || '',
        step.packet.dstPort || '',
        step.packet.payload?.length || 0,
        step.packet.label || step.packet.type,
        step.packet.state,
      ]),
    ];
    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'netprotocol-capture.csv';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-3 dark:border-slate-800">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search packets..."
            className="w-full rounded-lg border border-slate-300 bg-slate-50 py-1.5 pl-8 pr-2 text-xs dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <select
          value={protocol}
          onChange={(event) => setProtocol(event.target.value)}
          className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
          aria-label="Filter packet protocol"
        >
          {protocols.map((item) => <option key={item}>{item}</option>)}
        </select>
        <button type="button" onClick={exportCsv} className="rounded-lg border border-slate-300 p-1.5 dark:border-slate-700" title="Export CSV">
          <Download className="h-3.5 w-3.5" />
        </button>
        <button type="button" onClick={() => setCapture([])} className="rounded-lg border border-slate-300 p-1.5 dark:border-slate-700" title="Clear capture">
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="max-h-72 overflow-auto">
        <table className="w-full text-left text-[11px]">
          <thead className="sticky top-0 bg-slate-100 text-slate-500 dark:bg-slate-950 dark:text-slate-400">
            <tr>
              <th className="px-3 py-2">No.</th><th className="px-3 py-2">Time</th><th className="px-3 py-2">Source</th>
              <th className="px-3 py-2">Destination</th><th className="px-3 py-2">Protocol</th><th className="px-3 py-2">Info</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((step, index) => (
              <tr
                key={step.packet.id}
                onClick={() => onSelectStep(step.stepNumber - 1)}
                className={`cursor-pointer border-t border-slate-100 dark:border-slate-800 ${
                  step.stepNumber - 1 === currentStepIndex ? 'bg-cyan-500/10' : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <td className="px-3 py-2 font-mono">{index + 1}</td>
                <td className="px-3 py-2 font-mono">{step.timestamp}</td>
                <td className="px-3 py-2 font-mono">{step.packet.srcIp}:{step.packet.srcPort || '-'}</td>
                <td className="px-3 py-2 font-mono">{step.packet.dstIp}:{step.packet.dstPort || '-'}</td>
                <td className="px-3 py-2 font-semibold">{step.packet.protocol}</td>
                <td className="px-3 py-2">{step.packet.label || step.packet.type}</td>
              </tr>
            ))}
            {visible.length === 0 && (
              <tr><td colSpan="6" className="px-3 py-8 text-center text-slate-500">No captured packets match this view.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
