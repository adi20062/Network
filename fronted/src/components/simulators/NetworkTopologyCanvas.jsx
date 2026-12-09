import { useState } from 'react';
import {
  CheckCircle2,
  Lock,
  Maximize2,
  XCircle,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { computePacketPosition } from '../../features/protocolSimulators/engine/simulationEngine';

function renderDeviceGlyph(type) {
  switch (type) {
    case 'router':
      return (
        <g stroke="currentColor" strokeWidth="1.8" fill="none">
          <circle cx="0" cy="0" r="11" />
          <path d="M-6 0 H6 M0 -6 V6" strokeLinecap="round" />
        </g>
      );
    case 'switch':
      return (
        <g stroke="currentColor" strokeWidth="1.8" fill="none">
          <rect x="-11" y="-8" width="22" height="16" rx="3" />
          <path d="M-7 -2 H7 M-7 2 H7" strokeLinecap="round" />
        </g>
      );
    case 'firewall':
      return (
        <g stroke="currentColor" strokeWidth="1.8" fill="none">
          <path d="M0 -11 L10 -6 V2 C10 8 5 11 0 13 C-5 11 -10 8 -10 2 V-6 Z" />
        </g>
      );
    case 'vpn':
      return (
        <g stroke="currentColor" strokeWidth="1.8" fill="none">
          <rect x="-9" y="-3" width="18" height="12" rx="2.5" />
          <path d="M-5 -3 V-7 A5 5 0 0 1 5 -7 V-3" />
        </g>
      );
    case 'dns':
    case 'server':
    case 'mail':
      return (
        <g stroke="currentColor" strokeWidth="1.8" fill="none">
          <rect x="-10" y="-11" width="20" height="22" rx="3" />
          <line x1="-6" y1="-4" x2="6" y2="-4" />
          <line x1="-6" y1="2" x2="6" y2="2" />
          <circle cx="4" cy="7" r="1.2" fill="currentColor" />
        </g>
      );
    case 'wireless':
      return (
        <g stroke="currentColor" strokeWidth="1.8" fill="none">
          <rect x="-7" y="-10" width="14" height="20" rx="2.5" />
          <circle cx="0" cy="6" r="1" fill="currentColor" />
        </g>
      );
    default:
      // client monitor
      return (
        <g stroke="currentColor" strokeWidth="1.8" fill="none">
          <rect x="-11" y="-9" width="22" height="14" rx="2" />
          <line x1="-5" y1="9" x2="5" y2="9" strokeLinecap="round" />
          <line x1="0" y1="5" x2="0" y2="9" />
        </g>
      );
  }
}

function getPacketColors(packet) {
  if (!packet) return { fill: '#06B6D4', stroke: '#22D3EE', text: '#ECFEFF' };
  if (packet.state === 'dropped' || packet.state === 'error') {
    return { fill: '#DC2626', stroke: '#FCA5A5', text: '#FEF2F2' };
  }
  if (packet.state === 'retransmitted') {
    return { fill: '#D97706', stroke: '#FCD34D', text: '#FFFBEB' };
  }
  if (packet.encrypted || packet.state === 'encrypted') {
    return { fill: '#059669', stroke: '#6EE7B7', text: '#ECFDF5' };
  }
  if (packet.state === 'delivered') {
    return { fill: '#10B981', stroke: '#A7F3D0', text: '#ECFDF5' };
  }
  return { fill: '#0891B2', stroke: '#67E8F9', text: '#ECFEFF' };
}

export default function NetworkTopologyCanvas({
  simData,
  currentStepIndex,
  packetProgress,
  showLabels,
  showTrails,
  showAllPackets,
  selectedDeviceId,
  onSelectDevice,
  onSelectPacket,
  isCompleted,
}) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [dragOrigin, setDragOrigin] = useState({ x: 0, y: 0 });

  const currentStep = simData.steps[currentStepIndex] || null;
  const packetPos = computePacketPosition(simData.devices, currentStep, packetProgress, simData.connections);
  const pktColors = getPacketColors(currentStep?.packet);

  const width = 840 / zoom;
  const height = 350 / zoom;
  const vbX = (840 - width) / 2 - pan.x;
  const vbY = (350 - height) / 2 - pan.y;

  const handleMouseDown = (e) => {
    if (e.target.closest('[data-node-clickable="true"]')) return;
    setDragging(true);
    setDragOrigin({ x: e.clientX, y: e.clientY });
  };

  const handleMouseMove = (e) => {
    if (!dragging) return;
    const dx = (e.clientX - dragOrigin.x) / zoom;
    const dy = (e.clientY - dragOrigin.y) / zoom;
    setDragOrigin({ x: e.clientX, y: e.clientY });
    setPan((p) => ({
      x: Math.max(-220, Math.min(220, p.x + dx)),
      y: Math.max(-140, Math.min(140, p.y + dy)),
    }));
  };

  const stopDrag = () => setDragging(false);

  return (
    <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-950 dark:border-slate-800">
      {/* Camera Controls */}
      <div className="absolute right-3 top-3 z-10 flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900/90 p-1 text-slate-300 backdrop-blur-xs">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))}
          aria-label="Zoom in topology"
          title="Zoom In"
          className="rounded p-1 hover:bg-slate-800 hover:text-white"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.15).toFixed(2))))}
          aria-label="Zoom out topology"
          title="Zoom Out"
          className="rounded p-1 hover:bg-slate-800 hover:text-white"
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            setZoom(1);
            setPan({ x: 0, y: 0 });
          }}
          aria-label="Reset topology camera"
          title="Reset Camera"
          className="rounded p-1 hover:bg-slate-800 hover:text-white"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Simulated Educational Watermark */}
      <div className="pointer-events-none absolute left-3 top-3 z-10 rounded-md border border-slate-800 bg-slate-900/85 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
        Deterministic Educational Simulation
      </div>

      <svg
        viewBox={`${vbX} ${vbY} ${width} ${height}`}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={stopDrag}
        onMouseLeave={stopDrag}
        className={`h-[300px] w-full select-none sm:h-[340px] ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        role="img"
        aria-label={`Interactive network topology for ${simData.name}`}
      >
        {/* Subtle technical grid */}
        <defs>
          <pattern id="sim-grid" width="28" height="28" patternUnits="userSpaceOnUse">
            <path d="M 28 0 L 0 0 0 28" fill="none" stroke="#1E293B" strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect x="-300" y="-200" width="1440" height="750" fill="url(#sim-grid)" />

        {/* Network Connections */}
        {simData.connections.map((conn) => {
          const fromDev = simData.devices.find((d) => d.id === conn.from);
          const toDev = simData.devices.find((d) => d.id === conn.to);
          if (!fromDev || !toDev) return null;

          const isActiveEdge =
            currentStep?.activeEdge === conn.id ||
            (currentStep?.packet.from === conn.from && currentStep?.packet.to === conn.to) ||
            (currentStep?.packet.from === conn.to && currentStep?.packet.to === conn.from);
          const isFailed = isActiveEdge && (currentStep?.packet.state === 'error' || currentStep?.packet.state === 'dropped');

          const strokeColor = isFailed
            ? '#EF4444'
            : conn.encrypted
              ? '#10B981'
              : isActiveEdge
                ? '#06B6D4'
                : '#334155';

          const midX = (fromDev.x + toDev.x) / 2;
          const midY = (fromDev.y + toDev.y) / 2 - 12;

          return (
            <g key={conn.id}>
              <line
                x1={fromDev.x}
                y1={fromDev.y}
                x2={toDev.x}
                y2={toDev.y}
                stroke={strokeColor}
                strokeWidth={isActiveEdge ? 3.2 : 2}
                className={
                  conn.encrypted
                    ? 'encrypted-tunnel'
                    : isActiveEdge
                      ? 'connection-active'
                      : ''
                }
              />
              {showLabels && conn.label && (
                <text
                  x={midX}
                  y={midY}
                  textAnchor="middle"
                  className="fill-slate-400 text-[10px] font-medium"
                >
                  {conn.label}
                </text>
              )}
            </g>
          );
        })}

        {/* Historical Packet Trails (when Show All Packets / Trails enabled) */}
        {showAllPackets &&
          simData.steps.slice(0, currentStepIndex).map((pastStep) => {
            const fDev = simData.devices.find((d) => d.id === pastStep.packet.from);
            const tDev = simData.devices.find((d) => d.id === pastStep.packet.to);
            if (!fDev || !tDev) return null;
            const mx = (fDev.x + tDev.x) / 2;
            const my = (fDev.y + tDev.y) / 2 + 18;
            return (
              <g
                key={pastStep.packet.id}
                data-node-clickable="true"
                onClick={() => onSelectPacket(pastStep)}
                className="cursor-pointer opacity-70 hover:opacity-100"
              >
                <rect x={mx - 42} y={my - 9} width="84" height="18" rx="9" fill="#0F172A" stroke="#334155" strokeWidth="1" />
                <text x={mx} y={my + 3.5} textAnchor="middle" className="fill-slate-300 text-[9px] font-mono">
                  #{pastStep.stepNumber} {pastStep.packet.type}
                </text>
              </g>
            );
          })}

        {/* Network Devices */}
        {simData.devices.map((dev) => {
          const highlighted = currentStep?.highlightDevices?.includes(dev.id);
          const isTargetArrival = packetPos?.arrived && currentStep?.packet.to === dev.id;
          const isSelected = selectedDeviceId === dev.id;
          const statusLabel = currentStep?.deviceStates?.[dev.id] || dev.role;

          return (
            <g
              key={dev.id}
              transform={`translate(${dev.x}, ${dev.y})`}
              data-node-clickable="true"
              onClick={() => onSelectDevice(dev.id)}
              className="cursor-pointer"
            >
              {(highlighted || isTargetArrival) && (
                <circle
                  cx="0"
                  cy="0"
                  r="33"
                  fill="none"
                  stroke={isTargetArrival ? '#10B981' : '#06B6D4'}
                  strokeWidth="2"
                  className="device-processing"
                />
              )}

              <circle
                cx="0"
                cy="0"
                r="28"
                fill={isSelected ? '#164E63' : '#0F172A'}
                stroke={isSelected ? '#22D3EE' : highlighted ? '#06B6D4' : '#334155'}
                strokeWidth={isSelected || highlighted ? 2.5 : 1.8}
              />

              <g className={highlighted ? 'text-cyan-300' : 'text-slate-300'}>
                {renderDeviceGlyph(dev.type)}
              </g>

              {showLabels && (
                <>
                  <text y="44" textAnchor="middle" className="fill-slate-100 text-[11px] font-bold">
                    {dev.name}
                  </text>
                  <text y="57" textAnchor="middle" className="fill-cyan-400 font-mono text-[9.5px]">
                    {dev.ip}
                  </text>
                  <rect x="-56" y="63" width="112" height="16" rx="5" fill="#0F172A" stroke="#1E293B" strokeWidth="1" />
                  <text y="74" textAnchor="middle" className="fill-slate-300 text-[9px] font-medium">
                    {statusLabel.length > 21 ? `${statusLabel.slice(0, 19)}…` : statusLabel}
                  </text>
                </>
              )}
            </g>
          );
        })}

        {/* Active Packet Trail + Animated Traveling Packet */}
        {currentStep && packetPos && (
          <g
            data-node-clickable="true"
            onClick={() => onSelectPacket(currentStep)}
            className="cursor-pointer"
          >
            {showTrails && (() => {
              const fromDev = simData.devices.find((d) => d.id === currentStep.packet.from);
              if (!fromDev) return null;
              return (
                <line
                  x1={fromDev.x}
                  y1={fromDev.y}
                  x2={packetPos.x}
                  y2={packetPos.y}
                  stroke={pktColors.stroke}
                  strokeWidth="4"
                  strokeOpacity="0.35"
                  strokeLinecap="round"
                />
              );
            })()}

            <g
              transform={`translate(${packetPos.x}, ${packetPos.y})`}
              className={packetPos.isDroppedMidway ? 'packet-dropped' : ''}
            >
              <rect
                x="-62"
                y="-15"
                width="124"
                height="30"
                rx="15"
                fill={pktColors.fill}
                stroke={pktColors.stroke}
                strokeWidth="2"
              />
              <text
                y="4"
                textAnchor="middle"
                fill={pktColors.text}
                className="font-mono text-[10px] font-bold"
              >
                {currentStep.packet.encrypted ? '🔒 ' : ''}
                {currentStep.packet.type.slice(0, 15)}
              </text>

              {packetPos.isDroppedMidway && (
                <text y="-21" textAnchor="middle" className="fill-rose-400 text-[10px] font-bold">
                  ✕ PACKET DROPPED
                </text>
              )}
            </g>
          </g>
        )}
      </svg>

      {/* Completion or Failure Banner */}
      {isCompleted && (
        <div
          className={`flex items-center justify-center gap-2 border-t px-4 py-2 text-xs font-bold ${
            simData.scenarioOutcome === 'failure'
              ? 'border-rose-500/30 bg-rose-950/60 text-rose-300'
              : 'border-emerald-500/30 bg-emerald-950/60 text-emerald-300'
          }`}
        >
          {simData.scenarioOutcome === 'failure' ? (
            <XCircle className="h-4 w-4 shrink-0" />
          ) : currentStep?.packet?.encrypted ? (
            <Lock className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          )}
          <span>{simData.completionBanner}</span>
        </div>
      )}
    </div>
  );
}
