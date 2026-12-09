export default function SequenceDiagram({
  steps,
  devices,
  currentStepIndex,
  onSelectStep,
}) {
  const participants = devices.slice(0, 8);
  const columnWidth = participants.length > 4 ? 150 : 170;
  const left = 70;
  const width = left * 2 + columnWidth * participants.length;
  const rowHeight = 58;
  const height = 60 + steps.length * rowHeight;

  const xFor = (deviceId) => {
    const index = participants.findIndex((device) => device.id === deviceId);
    return left + Math.max(0, index) * columnWidth;
  };

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-slate-950 p-3 dark:border-slate-800">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="min-w-[680px]"
        style={{ width: '100%', height: `${Math.max(300, height)}px` }}
        role="img"
        aria-label="Synchronized protocol message sequence diagram"
      >
        {participants.map((device, index) => {
          const x = left + index * columnWidth;
          return (
            <g key={device.id}>
              <text x={x} y="28" textAnchor="middle" className="fill-slate-100 text-[11px] font-bold">
                {device.name}
              </text>
              <text x={x} y="43" textAnchor="middle" className="fill-slate-500 text-[9px] font-mono">
                {device.ip}
              </text>
              <line x1={x} y1="52" x2={x} y2={height - 10} stroke="#334155" strokeDasharray="4 5" />
            </g>
          );
        })}

        {steps.map((step, index) => {
          const packet = step.packet;
          const fromX = xFor(packet.from);
          const toX = xFor(packet.to);
          const y = 70 + index * rowHeight;
          const reverse = toX < fromX;
          const active = index === currentStepIndex;
          const failed = packet.state === 'dropped' || packet.state === 'error';
          const color = failed ? '#F87171' : active ? '#22D3EE' : packet.encrypted ? '#34D399' : '#94A3B8';

          return (
            <g
              key={packet.id}
              onClick={() => onSelectStep(index)}
              className="cursor-pointer"
              role="button"
              tabIndex="0"
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') onSelectStep(index);
              }}
            >
              {active && (
                <rect x="8" y={y - 20} width={width - 16} height="42" rx="8" fill="#083344" opacity="0.8" />
              )}
              <line
                x1={fromX}
                y1={y}
                x2={toX}
                y2={y}
                stroke={color}
                strokeWidth={active ? 3 : 1.5}
                markerEnd={reverse ? 'url(#arrow-left)' : 'url(#arrow-right)'}
              />
              <text
                x={(fromX + toX) / 2}
                y={y - 7}
                textAnchor="middle"
                className={`text-[10px] ${active ? 'fill-cyan-200' : 'fill-slate-300'} font-semibold`}
              >
                #{step.stepNumber} {packet.label || packet.type}
              </text>
              <text
                x={(fromX + toX) / 2}
                y={y + 10}
                textAnchor="middle"
                className="fill-slate-500 text-[8px] font-mono"
              >
                {step.timestamp}
              </text>
            </g>
          );
        })}

        <defs>
          <marker id="arrow-right" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M0,0 L8,4 L0,8 Z" fill="#64748B" />
          </marker>
          <marker id="arrow-left" markerWidth="8" markerHeight="8" refX="1" refY="4" orient="auto">
            <path d="M8,0 L0,4 L8,8 Z" fill="#64748B" />
          </marker>
        </defs>
      </svg>
    </div>
  );
}
