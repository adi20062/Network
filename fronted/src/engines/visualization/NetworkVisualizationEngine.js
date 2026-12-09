/**
 * Shared Three.js Geometry, Quality Profiles, Hardware Models, Waypoint Interpolation & Camera Auto-Fit
 * for NETPROTOCOL EXPLORER PRO 3D Network Visualization (Part 25).
 */

import { computeHopWaypoints, interpolateWaypoints } from '../../features/protocolSimulators/engine/simulationEngine.js';

export const QUALITY_PRESETS = {
  low: {
    label: 'Low (Battery / Integrated GPU)',
    pixelRatioCap: 1,
    segments: 10,
    antialias: false,
    shadows: false,
    showHalo: false,
  },
  standard: {
    label: 'Standard',
    pixelRatioCap: 1.5,
    segments: 16,
    antialias: true,
    shadows: false,
    showHalo: true,
  },
  high: {
    label: 'High',
    pixelRatioCap: 2,
    segments: 24,
    antialias: true,
    shadows: true,
    showHalo: true,
  },
};

export const NODE_STYLE_MAP = {
  client: { color: 0x06b6d4, emissive: 0x083344, kind: 'workstation' },
  laptop: { color: 0x0ea5e9, emissive: 0x0c4a6e, kind: 'workstation' },
  mobile: { color: 0x38bdf8, emissive: 0x0c4a6e, kind: 'wireless' },
  wireless: { color: 0x38bdf8, emissive: 0x0c4a6e, kind: 'wireless' },
  router: { color: 0x6366f1, emissive: 0x1e1b4b, kind: 'router' },
  gateway: { color: 0x8b5cf6, emissive: 0x2e1065, kind: 'router' },
  switch: { color: 0x3b82f6, emissive: 0x172554, kind: 'switch' },
  firewall: { color: 0xef4444, emissive: 0x450a0a, kind: 'firewall' },
  proxy: { color: 0xa855f7, emissive: 0x3b0764, kind: 'firewall' },
  vpn: { color: 0x10b981, emissive: 0x064e3b, kind: 'vpn' },
  server: { color: 0x10b981, emissive: 0x064e3b, kind: 'server' },
  mail: { color: 0x14b8a6, emissive: 0x042f2e, kind: 'server' },
  dns: { color: 0x14b8a6, emissive: 0x042f2e, kind: 'dns' },
  database: { color: 0x22c55e, emissive: 0x052e16, kind: 'server' },
  cloud: { color: 0x64748b, emissive: 0x1e293b, kind: 'dns' },
  bitcoin: { color: 0xf59e0b, emissive: 0x451a03, kind: 'bitcoin' },
  miner: { color: 0xf97316, emissive: 0x431407, kind: 'bitcoin' },
};

export function resolveDeviceKind(device) {
  const explicit = String(device?.type || '').toLowerCase();
  if (NODE_STYLE_MAP[explicit]) {
    return explicit;
  }
  const hay = `${device?.type || ''} ${device?.role || ''} ${device?.label || device?.name || ''} ${device?.id || ''}`.toLowerCase();
  if (hay.includes('vpn')) return 'vpn';
  if (hay.includes('firewall') || hay.includes('ids') || hay.includes('ips')) return 'firewall';
  if (hay.includes('proxy')) return 'proxy';
  if (hay.includes('switch')) return 'switch';
  if (hay.includes('router') || hay.includes('gateway') || hay.includes('isp') || hay.includes('nat')) return 'router';
  if (hay.includes('dns') || hay.includes('resolver') || hay.includes('root') || hay.includes('tld')) return 'dns';
  if (hay.includes('wireless') || hay.includes('wifi') || hay.includes('ap')) return 'wireless';
  if (hay.includes('miner') || hay.includes('asic') || hay.includes('pool')) return 'miner';
  if (hay.includes('bitcoin') || hay.includes('wallet') || hay.includes('blockchain')) return 'bitcoin';
  if (hay.includes('mail') || hay.includes('smtp') || hay.includes('imap') || hay.includes('pop3')) return 'mail';
  if (hay.includes('server') || hay.includes('http') || hay.includes('ca') || hay.includes('db')) return 'server';
  if (hay.includes('cloud') || hay.includes('internet')) return 'cloud';
  return 'client';
}

/**
 * Normalizes both 840x350 SVG pixel coordinates (34 Protocol Flows) and 0..100 percentage coordinates (Bitcoin Lab)
 * into a centered, proportional 3D world space with genuine depth and spacing.
 */
export function mapDevicesTo3DCoords(devices = []) {
  const n = devices.length || 1;
  if (n === 0) return [];

  const xs = devices.map((d) => (typeof d.x === 'number' ? d.x : null)).filter((v) => v !== null);
  const ys = devices.map((d) => (typeof d.y === 'number' ? d.y : null)).filter((v) => v !== null);
  const hasCoords = xs.length === n && ys.length === n;

  const minX = hasCoords ? Math.min(...xs) : 0;
  const maxX = hasCoords ? Math.max(...xs) : 100;
  const minY = hasCoords ? Math.min(...ys) : 0;
  const maxY = hasCoords ? Math.max(...ys) : 100;

  const spanX = maxX - minX;
  const spanY = maxY - minY;
  const worldWidth = n <= 2 ? 7.2 : Math.min(11.6, Math.max(8.0, n * 2.1));
  const worldDepth = Math.min(5.4, Math.max(3.4, spanY > 20 ? 4.8 : 2.2));
  const isFlatRow = hasCoords && spanY < 18 && n >= 3;

  return devices.map((dev, idx) => {
    let x;
    let z;
    if (hasCoords) {
      if (spanX < 1) {
        x = n === 1 ? 0 : -worldWidth / 2 + (idx / (n - 1)) * worldWidth;
      } else {
        x = ((dev.x - minX) / spanX - 0.5) * worldWidth;
      }

      if (isFlatRow) {
        // Gentle depth arc on linear chains so connections and intermediate hops read cleanly in 3D perspective
        const t = n === 1 ? 0.5 : idx / (n - 1);
        z = -Math.sin(t * Math.PI) * 1.1 + 0.45;
      } else if (spanY < 1) {
        z = idx % 2 === 0 ? -0.6 : 0.6;
      } else {
        z = ((dev.y - minY) / spanY - 0.5) * worldDepth;
      }
    } else {
      x = n === 1 ? 0 : -worldWidth / 2 + (idx / (n - 1)) * worldWidth;
      z = idx % 2 === 0 ? -0.9 : 0.9;
    }

    return {
      ...dev,
      label: dev.label || dev.name || dev.id,
      pos3d: { x: Number(x.toFixed(3)), y: 0.45, z: Number(z.toFixed(3)) },
      resolvedType: resolveDeviceKind(dev),
    };
  });
}

/**
 * Computes auto-fitted perspective camera coordinates for any node layout.
 */
export function computeCameraFit(nodes3D = []) {
  if (!nodes3D.length) {
    return {
      position: { x: 0, y: 6.0, z: 10.2 },
      target: { x: 0, y: 0.35, z: 0 },
      minDistance: 4,
      maxDistance: 24,
    };
  }
  const xs = nodes3D.map((d) => d.pos3d.x);
  const zs = nodes3D.map((d) => d.pos3d.z);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  const rx = Math.max(2.6, (Math.max(...xs) - Math.min(...xs)) / 2 + 1.6);
  const rz = Math.max(1.8, (Math.max(...zs) - Math.min(...zs)) / 2 + 1.4);
  const radius = Math.hypot(rx, rz);
  const dist = Math.max(8.4, Math.min(17.5, radius * 1.65));

  return {
    position: {
      x: Number((cx + dist * 0.04).toFixed(2)),
      y: Number((dist * 0.58).toFixed(2)),
      z: Number((cz + dist * 0.88).toFixed(2)),
    },
    target: { x: Number(cx.toFixed(2)), y: 0.38, z: Number(cz.toFixed(2)) },
    minDistance: 3.5,
    maxDistance: Math.max(22, Math.round(dist * 2.2)),
  };
}

/**
 * Resolves 3D packet color & label semantics cleanly from protocol step state.
 */
export function getPacketVisualStyle(step) {
  const pkt = step?.packet || {};
  const state = pkt.state ?? step?.status ?? 'in_transit';
  const encrypted = Boolean(pkt.encrypted || state === 'encrypted');

  if (state === 'dropped' || state === 'error' || state === 'failed' || state === 'timeout') {
    return { hex: 0xef4444, badgeClass: 'border-rose-500/40 bg-rose-950/90 text-rose-200', tag: 'DROPPED / ERROR', isDrop: true, encrypted: false };
  }
  if (state === 'retransmitted') {
    return { hex: 0xf59e0b, badgeClass: 'border-amber-500/40 bg-amber-950/90 text-amber-200', tag: 'RETRANSMIT', isDrop: false, encrypted: false };
  }
  if (encrypted) {
    return { hex: 0x10b981, badgeClass: 'border-emerald-500/40 bg-emerald-950/90 text-emerald-200', tag: 'ENCRYPTED', isDrop: false, encrypted: true };
  }
  if (state === 'delivered') {
    return { hex: 0x22c55e, badgeClass: 'border-emerald-500/40 bg-emerald-950/90 text-emerald-200', tag: 'DELIVERED', isDrop: false, encrypted: false };
  }
  return { hex: 0x06b6d4, badgeClass: 'border-cyan-500/40 bg-slate-950/90 text-cyan-200', tag: 'IN TRANSIT', isDrop: false, encrypted: false };
}

/**
 * Unified packet state normalizer for BOTH 34 Protocol Flows (step.packet) and Bitcoin 3D Lab (step.from/to).
 */
export function normalizeStepState(step, nodes3D = [], connections = [], packetProgress = 1) {
  if (!step || !nodes3D.length) return null;
  const pkt = step.packet || {};
  const fromId = pkt.from ?? step.from;
  const toId = pkt.to ?? step.to;
  if (!fromId || !toId) return null;

  const waypoints = computeHopWaypoints(nodes3D, connections, fromId, toId);
  if (!waypoints.length) return null;

  const style = getPacketVisualStyle(step);
  const interp = interpolateWaypoints(waypoints, packetProgress, style.isDrop);
  if (!interp?.pos3d) return null;

  return {
    stepNumber: step.stepNumber || 1,
    protocol: pkt.protocol || 'NET',
    packetType: pkt.type || step.packetType || 'PACKET',
    label: pkt.label || step.packetType || step.title,
    fromId,
    toId,
    hopFromId: interp.fromDev.id,
    hopToId: interp.toDev.id,
    waypoints,
    pos3d: interp.pos3d,
    segmentProgress: interp.segmentProgress,
    isDroppedMidway: interp.isDroppedMidway,
    arrived: interp.arrived,
    srcIp: pkt.srcIp || interp.fromDev.ip || '',
    dstIp: pkt.dstIp || interp.toDev.ip || '',
    srcPort: pkt.srcPort || null,
    dstPort: pkt.dstPort || null,
    seq: pkt.seq ?? null,
    ack: pkt.ack ?? null,
    ...style,
  };
}

/**
 * Builds recognizable, lightweight 3D hardware model + ground status ring for each device kind.
 */
export function buildNodeGroup(THREE, dev, segments = 16, castShadow = false) {
  const style = NODE_STYLE_MAP[dev.resolvedType] || NODE_STYLE_MAP.client;
  const group = new THREE.Group();
  group.userData = { deviceId: dev.id };

  const baseMat = new THREE.MeshStandardMaterial({
    color: style.color,
    emissive: style.emissive,
    emissiveIntensity: 0.38,
    roughness: 0.35,
    metalness: 0.42,
  });

  if (style.kind === 'router') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.64, 0.34, segments), baseMat);
    body.castShadow = castShadow;
    const arrowMat = new THREE.MeshBasicMaterial({ color: 0xe0e7ff });
    const crossA = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.04, 0.09), arrowMat);
    crossA.position.y = 0.19;
    const crossB = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, 0.74), arrowMat);
    crossB.position.y = 0.19;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.035, 8, segments),
      new THREE.MeshBasicMaterial({ color: style.color, transparent: true, opacity: 0.72 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.11;
    group.add(body, crossA, crossB, ring);
  } else if (style.kind === 'switch') {
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.24, 0.68), baseMat);
    chassis.position.y = 0.05;
    chassis.castShadow = castShadow;
    const portMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    for (let i = 0; i < 6; i += 1) {
      const port = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.04), portMat);
      port.position.set(-0.38 + i * 0.15, 0.05, 0.35);
      group.add(port);
    }
    group.add(chassis);
  } else if (style.kind === 'server') {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.12, 0.74), baseMat);
    tower.position.y = 0.28;
    tower.castShadow = castShadow;
    const ledStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.08, 0.05),
      new THREE.MeshBasicMaterial({ color: 0x34d399 })
    );
    ledStrip.position.set(0, 0.68, 0.38);
    const bayBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.06, 0.04),
      new THREE.MeshBasicMaterial({ color: 0x0f172a })
    );
    bayBar.position.set(0, 0.42, 0.38);
    group.add(tower, ledStrip, bayBar);
  } else if (style.kind === 'firewall') {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.92, 0.38), baseMat);
    wall.position.y = 0.18;
    wall.castShadow = castShadow;
    const shield = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.26, 0),
      new THREE.MeshStandardMaterial({ color: 0xfca5a5, emissive: 0x991b1b, roughness: 0.25 })
    );
    shield.position.y = 0.86;
    group.add(wall, shield);
  } else if (style.kind === 'vpn') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.64, 0.54), baseMat);
    body.position.y = 0.14;
    body.castShadow = castShadow;
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.055, 8, segments, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0x6ee7b7, emissive: 0x065f46, roughness: 0.25 })
    );
    arch.position.y = 0.46;
    group.add(body, arch);
  } else if (style.kind === 'dns') {
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.86, segments), baseMat);
    core.position.y = 0.18;
    core.castShadow = castShadow;
    const orbit = new THREE.Mesh(
      new THREE.TorusGeometry(0.72, 0.032, 8, segments),
      new THREE.MeshBasicMaterial({ color: 0x2dd4bf })
    );
    orbit.rotation.x = Math.PI / 3;
    orbit.position.y = 0.26;
    group.add(core, orbit);
  } else if (style.kind === 'bitcoin') {
    const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.22, segments), baseMat);
    coin.rotation.x = Math.PI / 2;
    coin.position.y = 0.32;
    coin.castShadow = castShadow;
    group.add(coin);
  } else if (style.kind === 'wireless') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.12, 0.62), baseMat);
    base.castShadow = castShadow;
    const screen = new THREE.Mesh(
      new THREE.BoxGeometry(0.78, 0.52, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: style.color, emissiveIntensity: 0.48, roughness: 0.2 })
    );
    screen.position.set(0, 0.31, -0.25);
    screen.rotation.x = -0.18;
    const wave = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.028, 6, segments, Math.PI),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc })
    );
    wave.position.set(0, 0.66, -0.22);
    group.add(base, screen, wave);
  } else {
    // Desktop Workstation
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.14, 0.66), baseMat);
    chassis.castShadow = castShadow;
    const screen = new THREE.Mesh(
      new THREE.BoxGeometry(0.82, 0.54, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: style.color, emissiveIntensity: 0.45, roughness: 0.2 })
    );
    screen.position.set(0, 0.34, -0.24);
    screen.rotation.x = -0.14;
    group.add(chassis, screen);
  }

  // Ground state indicator ring (selected / active hop / error)
  const statusRingMat = new THREE.MeshBasicMaterial({
    color: 0x1e293b,
    transparent: true,
    opacity: 0.4,
    side: THREE.DoubleSide,
  });
  const statusRing = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.86, Math.max(16, segments)), statusRingMat);
  statusRing.name = 'statusRing';
  statusRing.rotation.x = -Math.PI / 2;
  statusRing.position.y = -0.43;
  group.add(statusRing);

  group.position.set(dev.pos3d.x, dev.pos3d.y, dev.pos3d.z);
  return group;
}

export function isWebGLSupported() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl')));
  } catch {
    return false;
  }
}
