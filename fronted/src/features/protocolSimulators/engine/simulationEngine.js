/**
 * Deterministic Simulation Engine:
 * Applies Interactive Mode overrides cleanly to any flow scenario and computes exact
 * node states, connection line styles, packet coordinates along SVG edges, and step timelines.
 */

export const SPEED_OPTIONS = [0.25, 0.5, 1, 1.5, 2, 4];

export function resolveFlowScenario(flow, scenarioId, interactiveOverrides = {}) {
  const scenarios = flow.scenarios || {};
  const chosenKey = scenarios[scenarioId] ? scenarioId : flow.defaultScenario || 'success';
  const scenario = scenarios[chosenKey];

  const srcIpOverride = interactiveOverrides.srcIp?.trim() || null;
  const dstIpOverride = interactiveOverrides.dstIp?.trim() || null;
  const srcPortOverride = interactiveOverrides.srcPort?.trim() || null;
  const dstPortOverride = interactiveOverrides.dstPort?.trim() || null;
  const latencyMs = Math.max(0, Number(interactiveOverrides.latencyMs) || 0);
  const lossPercent = Math.max(0, Math.min(100, Number(interactiveOverrides.lossPercent) || 0));

  // Clone & customize devices with interactive IP overrides on first/last endpoint nodes
  const devices = flow.devices.map((dev, idx) => {
    let ip = dev.ip;
    if (idx === 0 && srcIpOverride) ip = srcIpOverride;
    if (idx === flow.devices.length - 1 && dstIpOverride) ip = dstIpOverride;
    return { ...dev, ip };
  });

  const deviceMap = Object.fromEntries(devices.map((d) => [d.id, d]));

  const steps = scenario.steps.map((step, idx) => {
    const srcDev = deviceMap[step.packet.from] || devices[0];
    const dstDev = deviceMap[step.packet.to] || devices[devices.length - 1];

    const deterministicLoss = lossPercent > 0 && ((idx * 37 + 19) % 100) < lossPercent;
    const resolvedPacket = {
      ...step.packet,
      state: deterministicLoss ? 'dropped' : step.packet.state,
      simulatedNotice: deterministicLoss
        ? 'Synthetic packet loss applied by simplified learning settings.'
        : step.packet.simulatedNotice,
      srcIp: step.packet.srcIpOverride || srcDev?.ip || '0.0.0.0',
      dstIp: step.packet.dstIpOverride || dstDev?.ip || '0.0.0.0',
      srcPort: step.packet.from === devices[0]?.id && srcPortOverride ? srcPortOverride : step.packet.srcPort,
      dstPort: step.packet.to === devices[devices.length - 1]?.id && dstPortOverride ? dstPortOverride : step.packet.dstPort,
      stepNumber: idx + 1,
      timestamp: `00:00:${String(((idx + 1) * 2) + Math.round((idx * latencyMs) / 1000)).padStart(2, '0')}.${String((idx * latencyMs) % 1000).padStart(3, '0')}`,
    };

    return {
      ...step,
      stepNumber: idx + 1,
      timestamp: resolvedPacket.timestamp,
      packet: resolvedPacket,
    };
  });

  return {
    id: flow.id,
    name: flow.name,
    category: flow.category,
    difficulty: flow.difficulty,
    summary: flow.summary,
    educationalNote: flow.educationalNote || null,
    supportsInteractive: flow.supportsInteractive || {},
    devices,
    connections: flow.connections,
    scenarios: Object.entries(scenarios).map(([key, sc]) => ({
      id: key,
      label: sc.label,
      outcome: sc.outcome || 'success',
    })),
    activeScenarioId: chosenKey,
    scenarioOutcome: scenario.outcome || 'success',
    completionBanner: scenario.completionBanner || 'SIMULATION COMPLETED',
    challenge: flow.challenge,
    steps,
  };
}

/**
 * Computes shortest undirected path of device IDs between source and destination using topology connections.
 */
export function computeHopWaypoints(devices = [], connections = [], fromId, toId) {
  if (!fromId || !toId) return [];
  const devMap = new Map(devices.map((d) => [d.id, d]));
  const startDev = devMap.get(fromId);
  const endDev = devMap.get(toId);
  if (!startDev || !endDev) return [];
  if (fromId === toId) return [startDev];

  if (!Array.isArray(connections) || connections.length === 0) {
    return [startDev, endDev];
  }

  const adj = new Map();
  devices.forEach((d) => adj.set(d.id, []));
  connections.forEach((c) => {
    if (adj.has(c.from) && adj.has(c.to)) {
      adj.get(c.from).push(c.to);
      adj.get(c.to).push(c.from);
    }
  });

  const queue = [[fromId]];
  const visited = new Set([fromId]);
  while (queue.length > 0) {
    const path = queue.shift();
    const last = path[path.length - 1];
    if (last === toId) {
      return path.map((id) => devMap.get(id)).filter(Boolean);
    }
    for (const nextId of adj.get(last) || []) {
      if (!visited.has(nextId)) {
        visited.add(nextId);
        queue.push([...path, nextId]);
      }
    }
  }

  return [startDev, endDev];
}

/**
 * Interpolates a position along multi-hop device waypoints for either 2D (x,y) or 3D (pos3d).
 */
export function interpolateWaypoints(waypoints = [], progress = 1, isDrop = false) {
  if (!waypoints.length) return null;
  if (waypoints.length === 1) {
    const only = waypoints[0];
    return {
      waypoints,
      segmentIndex: 0,
      segmentProgress: 1,
      fromDev: only,
      toDev: only,
      travel: 1,
      isDroppedMidway: false,
      arrived: !isDrop,
      x: only.x,
      y: only.y,
      pos3d: only.pos3d ? { ...only.pos3d } : null,
    };
  }

  const clamped = Math.max(0, Math.min(1, progress));
  const travel = isDrop ? Math.min(clamped, 0.58) : clamped;
  const totalSegments = waypoints.length - 1;
  const scaled = travel * totalSegments;
  const segmentIndex = Math.min(totalSegments - 1, Math.floor(scaled));
  const segmentProgress = Math.max(0, Math.min(1, scaled - segmentIndex));
  const fromDev = waypoints[segmentIndex];
  const toDev = waypoints[segmentIndex + 1];

  const pos3d =
    fromDev.pos3d && toDev.pos3d
      ? {
          x: fromDev.pos3d.x + (toDev.pos3d.x - fromDev.pos3d.x) * segmentProgress,
          y: fromDev.pos3d.y + (toDev.pos3d.y - fromDev.pos3d.y) * segmentProgress,
          z: fromDev.pos3d.z + (toDev.pos3d.z - fromDev.pos3d.z) * segmentProgress,
        }
      : null;

  return {
    waypoints,
    segmentIndex,
    segmentProgress,
    fromDev,
    toDev,
    travel,
    isDroppedMidway: isDrop && clamped >= 0.55,
    arrived: !isDrop && clamped >= 0.96,
    x: fromDev.x + (toDev.x - fromDev.x) * segmentProgress,
    y: fromDev.y + (toDev.y - fromDev.y) * segmentProgress,
    pos3d,
  };
}

/**
 * Computes interpolated SVG coordinate along multi-hop topology connections between source and target devices.
 */
export function computePacketPosition(devices, step, progress, connections = []) {
  if (!step) return null;
  const fromId = step.packet?.from ?? step.from;
  const toId = step.packet?.to ?? step.to;
  const waypoints = computeHopWaypoints(devices, connections, fromId, toId);
  if (!waypoints.length) return null;

  const pktState = step.packet?.state ?? step.status;
  const isDrop = pktState === 'dropped' || pktState === 'error' || pktState === 'timeout' || pktState === 'failed';
  return interpolateWaypoints(waypoints, progress, isDrop);
}
