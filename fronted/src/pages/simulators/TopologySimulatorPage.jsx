import { useEffect, useRef, useState } from 'react';
import {
  Laptop,
  Link2,
  Play,
  RotateCcw,
  Router,
  Save,
  Server,
  Shield,
  Square,
  Trash2,
  Wifi,
  Network,
} from 'lucide-react';
import { platformApi } from '../../services/platformApi';
import { useToast } from '../../context/hooks';
import { useFullscreenWorkspace } from '../../hooks/useFullscreenWorkspace';
import Badge from '../../components/ui/Badge';
import { SkeletonList } from '../../components/ui/Skeleton';
import { FullscreenToggleButton, ImmersiveHeaderBar } from '../../components/simulators/FullscreenToolbar';
import SeoHead from '../../components/seo/SeoHead';
import Breadcrumbs from '../../components/seo/Breadcrumbs';
import { buildSoftwareAppSchema } from '../../config/seoCatalog';

const DEVICE_TYPES = [
  { type: 'router', label: 'Router', icon: Router, defaultPorts: [80, 443, 53], color: '#0284c7' },
  { type: 'switch', label: 'Switch', icon: Network, defaultPorts: [], color: '#6366f1' },
  { type: 'computer', label: 'Computer', icon: Laptop, defaultPorts: [51200], color: '#10b981' },
  { type: 'server', label: 'Server', icon: Server, defaultPorts: [80, 443, 22], color: '#f59e0b' },
  { type: 'firewall', label: 'Firewall', icon: Shield, defaultPorts: [80, 443], color: '#e11d48' },
  { type: 'ap', label: 'Wireless AP', icon: Wifi, defaultPorts: [80, 443], color: '#8b5cf6' },
];

const DEFAULT_NODES = [
  { id: 'pc1', type: 'computer', label: 'Client-PC1', ip: '192.168.1.10', subnet: '255.255.255.0', gateway: '192.168.1.1', ports: [51200], x: 90, y: 145 },
  { id: 'sw1', type: 'switch', label: 'LAN-Switch', ip: '192.168.1.2', subnet: '255.255.255.0', gateway: '192.168.1.1', ports: [], x: 265, y: 145 },
  { id: 'fw1', type: 'firewall', label: 'Perimeter-FW', ip: '192.168.1.1', subnet: '255.255.255.0', gateway: '10.0.0.1', ports: [80, 443], x: 445, y: 145 },
  { id: 'r1', type: 'router', label: 'Core-Router', ip: '10.0.0.1', subnet: '255.255.255.0', gateway: '', ports: [80, 443, 53], x: 625, y: 145 },
  { id: 'srv1', type: 'server', label: 'App-Server', ip: '10.0.0.50', subnet: '255.255.255.0', gateway: '10.0.0.1', ports: [80, 443, 22], x: 800, y: 145 },
];

const DEFAULT_LINKS = [
  { id: 'l1', from: 'pc1', to: 'sw1' },
  { id: 'l2', from: 'sw1', to: 'fw1' },
  { id: 'l3', from: 'fw1', to: 'r1' },
  { id: 'l4', from: 'r1', to: 'srv1' },
];

function ipToInt(ip) {
  const parts = String(ip).trim().split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return null;
  return ((parts[0] << 24) >>> 0) + (parts[1] << 16) + (parts[2] << 8) + parts[3];
}

function sameSubnet(ipA, maskA, ipB) {
  const a = ipToInt(ipA);
  const m = ipToInt(maskA);
  const b = ipToInt(ipB);
  if (a === null || m === null || b === null) return false;
  return (a & m) === (b & m);
}

function findShortestPath(nodes, links, startId, endId) {
  const adj = {};
  nodes.forEach((n) => {
    adj[n.id] = [];
  });
  links.forEach((l) => {
    if (adj[l.from] && adj[l.to]) {
      adj[l.from].push(l.to);
      adj[l.to].push(l.from);
    }
  });
  const queue = [[startId]];
  const visited = new Set([startId]);
  while (queue.length > 0) {
    const path = queue.shift();
    const last = path[path.length - 1];
    if (last === endId) return path;
    for (const next of adj[last] || []) {
      if (!visited.has(next)) {
        visited.add(next);
        queue.push([...path, next]);
      }
    }
  }
  return null;
}

const makeId = (prefix) => `${prefix}-${Math.random().toString(36).slice(2, 6)}`;

export default function TopologySimulatorPage() {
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
  const [nodes, setNodes] = useState(DEFAULT_NODES);
  const [links, setLinks] = useState(DEFAULT_LINKS);
  const [selectedNodeId, setSelectedNodeId] = useState('pc1');
  const [connectMode, setConnectMode] = useState(false);
  const [connectFromId, setConnectFromId] = useState(null);

  const [sourceId, setSourceId] = useState('pc1');
  const [targetId, setTargetId] = useState('srv1');
  const [targetPort, setTargetPort] = useState(443);

  const [running, setRunning] = useState(false);
  const [packetPos, setPacketPos] = useState(null);
  const [activePath, setActivePath] = useState([]);
  const [history, setHistory] = useState([]);

  const [savedList, setSavedList] = useState([]);
  const [loadingSaved, setLoadingSaved] = useState(true);
  const [topologyName, setTopologyName] = useState('');

  useEffect(() => {
    let active = true;
    platformApi
      .topologies()
      .then((res) => {
        if (active) setSavedList(res.data?.items || []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingSaved(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || null;

  const addDevice = (deviceType) => {
    const meta = DEVICE_TYPES.find((d) => d.type === deviceType);
    const id = makeId(deviceType);
    const idx = nodes.length + 1;
    const newNode = {
      id,
      type: deviceType,
      label: `${meta.label}-${idx}`,
      ip: `192.168.1.${10 + idx}`,
      subnet: '255.255.255.0',
      gateway: '192.168.1.1',
      ports: [...meta.defaultPorts],
      x: 110 + ((idx * 110) % 680),
      y: 70 + ((idx * 65) % 190),
    };
    setNodes((prev) => [...prev, newNode]);
    setSelectedNodeId(id);
  };

  const removeDevice = (id) => {
    setNodes((prev) => prev.filter((n) => n.id !== id));
    setLinks((prev) => prev.filter((l) => l.from !== id && l.to !== id));
    if (selectedNodeId === id) setSelectedNodeId(null);
  };

  const handleNodeClick = (nodeId) => {
    if (!connectMode) {
      setSelectedNodeId(nodeId);
      return;
    }
    if (!connectFromId) {
      setConnectFromId(nodeId);
      return;
    }
    if (connectFromId !== nodeId) {
      const exists = links.some(
        (l) => (l.from === connectFromId && l.to === nodeId) || (l.from === nodeId && l.to === connectFromId)
      );
      if (!exists) {
        setLinks((prev) => [...prev, { id: makeId('link'), from: connectFromId, to: nodeId }]);
      }
    }
    setConnectFromId(null);
    setConnectMode(false);
  };

  const updateSelectedNode = (patch) => {
    setNodes((prev) => prev.map((n) => (n.id === selectedNodeId ? { ...n, ...patch } : n)));
  };

  const stopSimulation = () => {
    setRunning(false);
    setPacketPos(null);
  };

  const startSimulation = () => {
    const src = nodes.find((n) => n.id === sourceId);
    const dst = nodes.find((n) => n.id === targetId);
    if (!src || !dst || src.id === dst.id) {
      toast.error('Choose distinct Source and Target devices.');
      return;
    }

    const srcIpOk = ipToInt(src.ip) !== null && ipToInt(src.subnet) !== null;
    const dstIpOk = ipToInt(dst.ip) !== null && ipToInt(dst.subnet) !== null;
    if (!srcIpOk || !dstIpOk) {
      setHistory((prev) => [
        { id: Date.now(), status: 'error', detail: 'Invalid IPv4 or subnet mask configuration on source/target.' },
        ...prev,
      ]);
      toast.error('Invalid IP or subnet mask.');
      return;
    }

    const path = findShortestPath(nodes, links, src.id, dst.id);
    if (!path) {
      setHistory((prev) => [
        { id: Date.now(), status: 'error', detail: `No physical link path from ${src.label} to ${dst.label}.` },
        ...prev,
      ]);
      toast.error('Devices are disconnected.');
      return;
    }

    // Check gateway requirement if across subnets
    const isLocal = sameSubnet(src.ip, src.subnet, dst.ip);
    const hasRouterHop = path.some((nid) => {
      const dev = nodes.find((n) => n.id === nid);
      return dev && (dev.type === 'router' || dev.type === 'firewall');
    });
    if (!isLocal && (!src.gateway || !hasRouterHop)) {
      setHistory((prev) => [
        {
          id: Date.now(),
          status: 'error',
          detail: `Cross-subnet routing blocked: ${src.label} (${src.ip}) requires valid Gateway and Router/Firewall hop to reach ${dst.ip}.`,
        },
        ...prev,
      ]);
      toast.error('Cross-subnet packet dropped (missing gateway or router hop).');
      return;
    }

    // Animate hop-by-hop and inspect firewall/destination ports deterministically
    setRunning(true);
    setActivePath(path);

    let hop = 0;
    const stepTimer = setInterval(() => {
      if (hop >= path.length) {
        clearInterval(stepTimer);
        setRunning(false);
        setPacketPos(null);

        const portNum = Number(targetPort);
        const blockedByFw = path.find((nid) => {
          const dev = nodes.find((n) => n.id === nid);
          return dev?.type === 'firewall' && portNum !== 0 && !dev.ports.includes(portNum);
        });

        if (blockedByFw) {
          const fwDev = nodes.find((n) => n.id === blockedByFw);
          setHistory((prev) => [
            {
              id: Date.now(),
              status: 'error',
              detail: `DROPPED by Firewall ${fwDev.label}: Port ${portNum} is not in allowed ports [${fwDev.ports.join(', ')}].`,
            },
            ...prev,
          ]);
          toast.warning(`Blocked by firewall ${fwDev.label} on port ${portNum}.`);
          return;
        }

        if (portNum !== 0 && !dst.ports.includes(portNum)) {
          setHistory((prev) => [
            {
              id: Date.now(),
              status: 'error',
              detail: `ICMP/TCP RST from ${dst.label} (${dst.ip}): Port ${portNum} is closed.`,
            },
            ...prev,
          ]);
          toast.warning(`Target port ${portNum} is closed on ${dst.label}.`);
          return;
        }

        const hopLabels = path.map((id) => nodes.find((n) => n.id === id)?.label).join(' → ');
        setHistory((prev) => [
          {
            id: Date.now(),
            status: 'success',
            detail: `DELIVERED (${portNum === 0 ? 'ICMP Echo' : `Port ${portNum}`}): ${hopLabels}`,
          },
          ...prev,
        ]);
        toast.success(`Packet delivered across ${path.length - 1} hop(s)!`);
        return;
      }

      const node = nodes.find((n) => n.id === path[hop]);
      if (node) setPacketPos({ x: node.x, y: node.y });
      hop += 1;
    }, 550);
  };

  const resetTopology = () => {
    stopSimulation();
    setNodes(DEFAULT_NODES);
    setLinks(DEFAULT_LINKS);
    setSelectedNodeId('pc1');
    setActivePath([]);
    setHistory([]);
    toast.info('Topology reset to default lab.');
  };

  const handleSaveTopology = async (e) => {
    e.preventDefault();
    if (!topologyName.trim()) {
      toast.error('Please enter a name for this topology.');
      return;
    }
    try {
      await platformApi.saveTopology({
        name: topologyName.trim(),
        description: `${nodes.length} devices, ${links.length} links`,
        topology: { nodes, links },
      });
      setTopologyName('');
      const res = await platformApi.topologies();
      setSavedList(res.data?.items || []);
      toast.success('Topology saved to MySQL.');
    } catch (err) {
      toast.error(err.message || 'Failed to save topology.');
    }
  };

  const loadSavedTopology = (item) => {
    stopSimulation();
    setNodes(item.topology?.nodes || []);
    setLinks(item.topology?.links || []);
    setSelectedNodeId(item.topology?.nodes?.[0]?.id || null);
    toast.info(`Loaded "${item.name}".`);
  };

  const deleteSavedTopology = async (id) => {
    try {
      await platformApi.deleteTopology(id);
      setSavedList((prev) => prev.filter((item) => item.id !== id));
      toast.info('Saved topology deleted.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div
      ref={workspaceRef}
      className={
        isFullscreen
          ? `${isFallbackExpanded ? 'fixed inset-0 z-50' : ''} h-full w-full space-y-5 overflow-y-auto bg-[var(--bg-primary)] p-4 sm:p-6`
          : 'space-y-6'
      }
    >
      {isFullscreen && (
        <ImmersiveHeaderBar
          title="Network Topology Simulator"
          subtitle="Deterministic LAN/WAN Builder"
          fullscreenMode={fullscreenMode}
          fullscreenError={fullscreenError}
          shortcuts={[
            { key: 'F', desc: 'Toggle Full Screen' },
            { key: 'Esc', desc: 'Exit Full Screen' },
          ]}
          onExit={exitFullscreen}
        />
      )}

      {!isFullscreen && (
        <div className="space-y-3">
          <SeoHead
            canonicalPath="/simulators/topology"
            schemas={[
              buildSoftwareAppSchema({
                name: 'NETPROTOCOL Network Topology Simulator',
                description:
                  'Design virtual LAN/WAN topologies with routers, switches, firewalls, and servers, then simulate shortest-path packet routing.',
                canonicalPath: '/simulators/topology',
              }),
            ]}
          />
          <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Topology Simulator', to: '/simulators/topology' }]} />
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Network Topology Simulator
              </h1>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Build virtual LAN/WAN topologies, configure IP/subnet/gateway/ports, and simulate packet routing.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="amber">Deterministic Educational Simulation (Non-Real Traffic)</Badge>
              <FullscreenToggleButton isFullscreen={isFullscreen} onToggle={toggleFullscreen} />
            </div>
          </div>
        </div>
      )}

      {/* Device Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2">
          {DEVICE_TYPES.map((d) => {
            const Icon = d.icon;
            return (
              <button
                key={d.type}
                type="button"
                onClick={() => addDevice(d.type)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Icon className="h-3.5 w-3.5" style={{ color: d.color }} />
                + {d.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              setConnectMode((m) => !m);
              setConnectFromId(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
              connectMode
                ? 'bg-sky-600 text-white'
                : 'border border-sky-500/40 text-sky-600 dark:text-sky-400'
            }`}
          >
            <Link2 className="h-3.5 w-3.5" />
            {connectMode ? (connectFromId ? 'Click Target Node' : 'Click Source Node') : 'Connect Devices'}
          </button>
        </div>

        <button
          type="button"
          onClick={resetTopology}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* SVG Interactive Canvas */}
        <div className="space-y-4 lg:col-span-2">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-950 p-2 dark:border-slate-800">
            <svg viewBox="0 0 900 300" className={`${isFullscreen ? 'h-[48vh] min-h-[300px]' : 'h-[300px]'} w-full select-none`}>
              {links.map((link) => {
                const a = nodes.find((n) => n.id === link.from);
                const b = nodes.find((n) => n.id === link.to);
                if (!a || !b) return null;
                const isLit = activePath.includes(a.id) && activePath.includes(b.id);
                return (
                  <line
                    key={link.id}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke={isLit ? '#38bdf8' : '#334155'}
                    strokeWidth={isLit ? 3 : 2}
                    strokeDasharray={isLit ? '6 3' : undefined}
                  />
                );
              })}

              {nodes.map((node) => {
                const meta = DEVICE_TYPES.find((d) => d.type === node.type) || DEVICE_TYPES[0];
                const isSelected = node.id === selectedNodeId;
                return (
                  <g
                    key={node.id}
                    transform={`translate(${node.x}, ${node.y})`}
                    onClick={() => handleNodeClick(node.id)}
                    className="cursor-pointer"
                  >
                    <circle
                      r={24}
                      fill="#0f172a"
                      stroke={isSelected ? '#38bdf8' : meta.color}
                      strokeWidth={isSelected ? 3 : 2}
                    />
                    <text y={4} textAnchor="middle" fill="#f8fafc" fontSize="10" fontWeight="bold">
                      {node.type.toUpperCase().slice(0, 4)}
                    </text>
                    <text y={39} textAnchor="middle" fill="#e2e8f0" fontSize="11" fontWeight="600">
                      {node.label}
                    </text>
                    <text y={52} textAnchor="middle" fill="#94a3b8" fontSize="9">
                      {node.ip}
                    </text>
                  </g>
                );
              })}

              {packetPos && (
                <circle
                  cx={packetPos.x}
                  cy={packetPos.y}
                  r={9}
                  fill="#22c55e"
                  stroke="#ffffff"
                  strokeWidth={2}
                  style={{ transition: 'cx 0.45s linear, cy 0.45s linear' }}
                />
              )}
            </svg>
          </div>

          {/* Simulation Controls */}
          <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div>
              <label className="block text-xs font-medium text-slate-500">Source Device</label>
              <select
                value={sourceId}
                onChange={(e) => setSourceId(e.target.value)}
                className="mt-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                {nodes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.label} ({n.ip})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500">Target Device</label>
              <select
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                className="mt-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                {nodes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.label} ({n.ip})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500">Protocol / Port</label>
              <select
                value={targetPort}
                onChange={(e) => setTargetPort(Number(e.target.value))}
                className="mt-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value={443}>HTTPS (443)</option>
                <option value={80}>HTTP (80)</option>
                <option value={22}>SSH (22)</option>
                <option value={53}>DNS (53)</option>
                <option value={0}>ICMP Ping</option>
              </select>
            </div>

            {!running ? (
              <button
                type="button"
                onClick={startSimulation}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                <Play className="h-3.5 w-3.5" />
                Start Simulation
              </button>
            ) : (
              <button
                type="button"
                onClick={stopSimulation}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500"
              >
                <Square className="h-3.5 w-3.5" />
                Stop
              </button>
            )}
          </div>

          {/* Packet Transmission History */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Packet Transmission History
            </h2>
            {history.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Run a simulation above to inspect hop-by-hop routing and firewall decisions.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {history.slice(0, 6).map((h) => (
                  <li
                    key={h.id}
                    className={`rounded-lg border px-3 py-2 text-xs ${
                      h.status === 'success'
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    {h.detail}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Device Config & Saved Topologies */}
        <div className="space-y-4">
          {selectedNode ? (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Configure Device
                </h2>
                <button
                  type="button"
                  onClick={() => removeDevice(selectedNode.id)}
                  className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-rose-500 hover:bg-rose-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              </div>
              <div>
                <label className="block text-xs text-slate-500">Label</label>
                <input
                  value={selectedNode.label}
                  onChange={(e) => updateSelectedNode({ label: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500">IPv4 Address</label>
                <input
                  value={selectedNode.ip}
                  onChange={(e) => updateSelectedNode({ ip: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500">Subnet Mask</label>
                <input
                  value={selectedNode.subnet}
                  onChange={(e) => updateSelectedNode({ subnet: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500">Default Gateway</label>
                <input
                  value={selectedNode.gateway}
                  onChange={(e) => updateSelectedNode({ gateway: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500">Allowed / Open Ports (comma-separated)</label>
                <input
                  value={selectedNode.ports.join(', ')}
                  onChange={(e) =>
                    updateSelectedNode({
                      ports: e.target.value
                        .split(',')
                        .map((s) => Number(s.trim()))
                        .filter((n) => !Number.isNaN(n) && n > 0),
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
              Click any device node on the canvas to configure its IP, subnet, gateway, and ports.
            </div>
          )}

          {/* Save & Load in MySQL */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Saved Topologies (MySQL)
            </h2>
            <form onSubmit={handleSaveTopology} className="flex gap-2">
              <input
                value={topologyName}
                onChange={(e) => setTopologyName(e.target.value)}
                placeholder="Topology name..."
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-500"
              >
                <Save className="h-3.5 w-3.5" />
                Save
              </button>
            </form>

            <div className="max-h-44 space-y-2 overflow-y-auto">
              {loadingSaved ? (
                <SkeletonList rows={2} label="Loading saved topologies..." />
              ) : savedList.length === 0 ? (
                <p className="text-xs text-slate-500">No saved topologies yet.</p>
              ) : (
                savedList.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 p-2 text-xs dark:border-slate-800"
                  >
                    <button
                      type="button"
                      onClick={() => loadSavedTopology(item)}
                      className="text-left font-medium text-sky-600 hover:underline dark:text-sky-400"
                    >
                      {item.name} ({item.device_count} nodes)
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteSavedTopology(item.id)}
                      className="text-rose-500 hover:underline"
                    >
                      Delete
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
