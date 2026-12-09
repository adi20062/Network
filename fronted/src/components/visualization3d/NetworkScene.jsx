import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Lock, ShieldAlert } from 'lucide-react';
import {
  QUALITY_PRESETS,
  buildNodeGroup,
  computeCameraFit,
  isWebGLSupported,
  mapDevicesTo3DCoords,
  normalizeStepState,
} from '../../engines/visualization/NetworkVisualizationEngine';
import NetworkTopologyCanvas from '../simulators/NetworkTopologyCanvas';
import SceneViewportControls from './SceneViewportControls';

function disposeObjectSubtree(THREE, root) {
  if (!root) return;
  root.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
      else obj.material.dispose();
    }
  });
}

function getDeviceStateTone(deviceStateStr) {
  if (!deviceStateStr) return 'idle';
  const up = String(deviceStateStr).toUpperCase();
  if (/(FAIL|ERROR|DROP|TIMEOUT|REFUSED|CLOSED|EXHAUSTED|CONGESTED|UNREACHABLE|INVALID|ABORT)/.test(up)) {
    return 'error';
  }
  if (/(ESTABLISHED|ACTIVE|BOUND|COMPLETE|DELIVERED|CONNECTED|VERIFIED|CACHED)/.test(up)) {
    return 'ok';
  }
  return 'active';
}

export default function NetworkScene({
  simData,
  currentStepIndex = 0,
  packetProgress = 1,
  selectedDeviceId = null,
  onSelectDevice,
  onSelectPacket,
  isCompleted = false,
  showAllPackets = false,
  showLabels: propShowLabels,
  onToggleLabels,
  showTrails: propShowTrails,
  onToggleTrails,
  heightClass = 'h-[420px]',
}) {
  const containerRef = useRef(null);
  const threeRef = useRef(null);
  const sceneRef = useRef(null);
  const cameraRef = useRef(null);
  const rendererRef = useRef(null);
  const controlsRef = useRef(null);
  const gridRef = useRef(null);
  const topologyGroupRef = useRef(null);
  const connectionMeshesRef = useRef([]);
  const nodeGroupsRef = useRef({});
  const trailGroupRef = useRef(null);
  const historyGroupRef = useRef(null);
  const packetMeshRef = useRef(null);
  const packetHaloRef = useRef(null);
  const dropRingRef = useRef(null);
  const dirtyRenderRef = useRef(true);
  const cameraGoalRef = useRef(null);

  const [quality, setQuality] = useState('standard');
  const [showGrid, setShowGrid] = useState(true);
  const [showConnections, setShowConnections] = useState(true);
  const [localShowLabels, setLocalShowLabels] = useState(true);
  const [localShowTrails, setLocalShowTrails] = useState(true);
  const [showPacketBadge, setShowPacketBadge] = useState(true);
  const [paused, setPaused] = useState(false);
  const [webglOk, setWebglOk] = useState(() => isWebGLSupported());
  const [contextLost, setContextLost] = useState(false);
  const [projectedLabels, setProjectedLabels] = useState([]);
  const [projectedPacket, setProjectedPacket] = useState(null);

  const showLabels = propShowLabels !== undefined ? propShowLabels : localShowLabels;
  const showTrails = propShowTrails !== undefined ? propShowTrails : localShowTrails;

  const toggleLabels = () => {
    if (onToggleLabels) onToggleLabels();
    else setLocalShowLabels((v) => !v);
  };
  const toggleTrails = () => {
    if (onToggleTrails) onToggleTrails();
    else setLocalShowTrails((v) => !v);
  };

  const nodes3D = useMemo(() => mapDevicesTo3DCoords(simData?.devices || []), [simData?.devices]);
  const cameraFit = useMemo(() => computeCameraFit(nodes3D), [nodes3D]);
  const steps = useMemo(() => simData?.steps || [], [simData?.steps]);
  const currentStep = steps[currentStepIndex] || steps[0] || null;
  const connections = useMemo(() => simData?.connections || [], [simData?.connections]);

  const activeStepState = useMemo(
    () => normalizeStepState(currentStep, nodes3D, connections, packetProgress),
    [currentStep, nodes3D, connections, packetProgress]
  );

  // Refs synced cleanly without re-creating the WebGL context
  const liveStateRef = useRef({
    nodes3D,
    connections,
    currentStep,
    currentStepIndex,
    steps,
    activeStepState,
    selectedDeviceId,
    showGrid,
    showLabels,
    showTrails,
    showConnections,
    showPacketBadge,
    showAllPackets,
    paused,
  });
  useEffect(() => {
    liveStateRef.current = {
      nodes3D,
      connections,
      currentStep,
      currentStepIndex,
      steps,
      activeStepState,
      selectedDeviceId,
      showGrid,
      showLabels,
      showTrails,
      showConnections,
      showPacketBadge,
      showAllPackets,
      paused,
    };
    dirtyRenderRef.current = true;
  }, [
    nodes3D,
    connections,
    currentStep,
    currentStepIndex,
    steps,
    activeStepState,
    selectedDeviceId,
    showGrid,
    showLabels,
    showTrails,
    showConnections,
    showPacketBadge,
    showAllPackets,
    paused,
  ]);

  const onSelectDeviceRef = useRef(onSelectDevice);
  const onSelectPacketRef = useRef(onSelectPacket);
  useEffect(() => {
    onSelectDeviceRef.current = onSelectDevice;
    onSelectPacketRef.current = onSelectPacket;
  }, [onSelectDevice, onSelectPacket]);

  // 1. Initialize persistent WebGLRenderer, Scene, Camera, OrbitControls, Lighting & Packet Mesh
  useEffect(() => {
    if (!webglOk || !containerRef.current) return undefined;
    const el = containerRef.current;
    const preset = QUALITY_PRESETS[quality] || QUALITY_PRESETS.standard;

    let disposed = false;
    let rafId = 0;
    let resizeObs = null;
    let cleanupDomListeners = () => {};

    Promise.all([import('three'), import('three/examples/jsm/controls/OrbitControls.js')])
      .then(([THREE, { OrbitControls }]) => {
        if (disposed || !containerRef.current) return;
        threeRef.current = THREE;

        const w = el.clientWidth || 720;
        const h = el.clientHeight || 420;

        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0x070c18);
        sceneRef.current = scene;

        const fit = computeCameraFit(liveStateRef.current.nodes3D);
        const camera = new THREE.PerspectiveCamera(44, w / h, 0.1, 100);
        camera.position.set(fit.position.x, fit.position.y, fit.position.z);
        cameraRef.current = camera;

        const renderer = new THREE.WebGLRenderer({
          antialias: preset.antialias,
          powerPreference: 'high-performance',
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.pixelRatioCap));
        renderer.setSize(w, h);
        if (preset.shadows) {
          renderer.shadowMap.enabled = true;
          renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        }
        el.appendChild(renderer.domElement);
        rendererRef.current = renderer;

        const controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.dampingFactor = 0.08;
        controls.maxPolarAngle = Math.PI / 2.06;
        controls.minPolarAngle = 0.18;
        controls.minDistance = fit.minDistance;
        controls.maxDistance = fit.maxDistance;
        controls.target.set(fit.target.x, fit.target.y, fit.target.z);
        controls.update();
        controlsRef.current = controls;

        const onControlsChange = () => {
          dirtyRenderRef.current = true;
        };
        controls.addEventListener('change', onControlsChange);

        // Balanced Studio Lighting
        const hemiLight = new THREE.HemisphereLight(0xe2e8f0, 0x0f172a, 0.72);
        const dirLight = new THREE.DirectionalLight(0xffffff, 1.15);
        dirLight.position.set(6, 11, 8);
        if (preset.shadows) {
          dirLight.castShadow = true;
          dirLight.shadow.mapSize.set(1024, 1024);
        }
        const rimLight = new THREE.PointLight(0x06b6d4, 0.85, 24);
        rimLight.position.set(-6, 5, -5);
        scene.add(hemiLight, dirLight, rimLight);

        // Subtle Ground Plane & Grid
        const groundGeo = new THREE.PlaneGeometry(34, 24);
        const groundMat = new THREE.MeshStandardMaterial({
          color: 0x090f1f,
          roughness: 0.92,
          metalness: 0.05,
        });
        const ground = new THREE.Mesh(groundGeo, groundMat);
        ground.rotation.x = -Math.PI / 2;
        ground.position.y = -0.01;
        ground.receiveShadow = preset.shadows;
        scene.add(ground);

        const grid = new THREE.GridHelper(22, 22, 0x1e293b, 0x111a2e);
        grid.position.y = 0.005;
        grid.visible = liveStateRef.current.showGrid;
        scene.add(grid);
        gridRef.current = grid;

        // Reusable Dynamic Sub-Groups
        const topologyGroup = new THREE.Group();
        const trailGroup = new THREE.Group();
        const historyGroup = new THREE.Group();
        scene.add(topologyGroup, trailGroup, historyGroup);
        topologyGroupRef.current = topologyGroup;
        trailGroupRef.current = trailGroup;
        historyGroupRef.current = historyGroup;

        // Active Moving Packet + Pulse Halo + Drop Marker
        const pktGeo = new THREE.SphereGeometry(0.21, preset.segments, preset.segments);
        const pktMat = new THREE.MeshStandardMaterial({
          color: 0x06b6d4,
          emissive: 0x06b6d4,
          emissiveIntensity: 0.72,
          roughness: 0.25,
          metalness: 0.3,
        });
        const pktMesh = new THREE.Mesh(pktGeo, pktMat);
        pktMesh.visible = false;
        pktMesh.userData = { isActivePacket: true };
        scene.add(pktMesh);
        packetMeshRef.current = pktMesh;

        const haloGeo = new THREE.TorusGeometry(0.32, 0.025, 8, Math.max(14, preset.segments));
        const haloMat = new THREE.MeshBasicMaterial({
          color: 0x22d3ee,
          transparent: true,
          opacity: 0.75,
        });
        const haloMesh = new THREE.Mesh(haloGeo, haloMat);
        haloMesh.rotation.x = Math.PI / 2;
        haloMesh.visible = false;
        scene.add(haloMesh);
        packetHaloRef.current = haloMesh;

        const dropGeo = new THREE.RingGeometry(0.28, 0.42, 20);
        const dropMat = new THREE.MeshBasicMaterial({
          color: 0xef4444,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
        });
        const dropMesh = new THREE.Mesh(dropGeo, dropMat);
        dropMesh.rotation.x = -Math.PI / 2;
        dropMesh.visible = false;
        scene.add(dropMesh);
        dropRingRef.current = dropMesh;

        // Raycasting for Selecting Devices, Moving Packet, or Past Packet Markers
        const raycaster = new THREE.Raycaster();
        const pointer = new THREE.Vector2();
        let downPos = { x: 0, y: 0 };

        const handlePointerDown = (ev) => {
          downPos = { x: ev.clientX, y: ev.clientY };
        };

        const handlePointerUp = (ev) => {
          // Ignore orbit drags; treat crisp taps/clicks as selection
          if (Math.hypot(ev.clientX - downPos.x, ev.clientY - downPos.y) > 7) return;
          const rect = renderer.domElement.getBoundingClientRect();
          pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
          pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
          raycaster.setFromCamera(pointer, camera);

          const packetTargets = [
            ...(pktMesh.visible ? [pktMesh] : []),
            ...(historyGroup.children || []),
          ];
          const pktHits = raycaster.intersectObjects(packetTargets, true);
          if (pktHits.length > 0 && onSelectPacketRef.current) {
            const hitData = pktHits[0].object.userData;
            if (hitData?.isActivePacket && liveStateRef.current.currentStep) {
              onSelectPacketRef.current(liveStateRef.current.currentStep);
              return;
            }
            if (hitData?.step) {
              onSelectPacketRef.current(hitData.step);
              return;
            }
          }

          const deviceHits = raycaster.intersectObjects(Object.values(nodeGroupsRef.current), true);
          if (deviceHits.length > 0 && onSelectDeviceRef.current) {
            let obj = deviceHits[0].object;
            while (obj && !obj.userData?.deviceId) {
              obj = obj.parent;
            }
            if (obj?.userData?.deviceId) {
              onSelectDeviceRef.current(obj.userData.deviceId);
            }
          }
        };

        const handleContextLost = (e) => {
          e.preventDefault();
          setContextLost(true);
        };
        const handleContextRestored = () => {
          setContextLost(false);
          dirtyRenderRef.current = true;
        };

        renderer.domElement.addEventListener('pointerdown', handlePointerDown);
        renderer.domElement.addEventListener('pointerup', handlePointerUp);
        renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
        renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

        cleanupDomListeners = () => {
          controls.removeEventListener('change', onControlsChange);
          renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
          renderer.domElement.removeEventListener('pointerup', handlePointerUp);
          renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
          renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
        };

        resizeObs = new ResizeObserver(() => {
          if (!containerRef.current || !renderer || !camera) return;
          const nw = containerRef.current.clientWidth || 720;
          const nh = containerRef.current.clientHeight || 420;
          camera.aspect = nw / nh;
          camera.updateProjectionMatrix();
          renderer.setSize(nw, nh);
          dirtyRenderRef.current = true;
        });
        resizeObs.observe(el);

        let lastProjTick = 0;
        let lastLabelsKey = '';
        let lastPktKey = '';
        let lastFrameTime = performance.now();

        const animate = (now) => {
          if (disposed) return;
          rafId = window.requestAnimationFrame(animate);

          const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
          lastFrameTime = now;
          const ls = liveStateRef.current;

          // Smooth camera transition (reset / focus selected device)
          if (cameraGoalRef.current) {
            const g = cameraGoalRef.current;
            const alpha = 1 - Math.exp(-7 * dt);
            camera.position.lerp(new THREE.Vector3(g.pos.x, g.pos.y, g.pos.z), alpha);
            controls.target.lerp(new THREE.Vector3(g.target.x, g.target.y, g.target.z), alpha);
            dirtyRenderRef.current = true;
            if (
              camera.position.distanceTo(new THREE.Vector3(g.pos.x, g.pos.y, g.pos.z)) < 0.04 &&
              controls.target.distanceTo(new THREE.Vector3(g.target.x, g.target.y, g.target.z)) < 0.04
            ) {
              cameraGoalRef.current = null;
            }
          }

          if (controls.update()) {
            dirtyRenderRef.current = true;
          }

          if (!ls.paused && haloMesh.visible) {
            haloMesh.rotation.z += dt * 1.8;
            dirtyRenderRef.current = true;
          }

          if (!dirtyRenderRef.current) return;
          dirtyRenderRef.current = false;

          // Position moving 3D packet & indicators
          const st = ls.activeStepState;
          let pktScreen = null;
          if (st && pktMesh) {
            const hopArch = st.isDrop
              ? -Math.max(0, st.segmentProgress - 0.35) * 0.45
              : Math.sin(st.segmentProgress * Math.PI) * 0.42;
            const py = 0.62 + hopArch;

            pktMesh.position.set(st.pos3d.x, py, st.pos3d.z);
            pktMesh.material.color.setHex(st.hex);
            pktMesh.material.emissive.setHex(st.hex);
            pktMesh.visible = true;

            haloMesh.position.set(st.pos3d.x, py, st.pos3d.z);
            haloMesh.material.color.setHex(st.hex);
            haloMesh.visible = !ls.paused && (st.encrypted || st.tag === 'RETRANSMIT');

            if (st.isDroppedMidway) {
              dropMesh.position.set(st.pos3d.x, 0.03, st.pos3d.z);
              dropMesh.visible = true;
            } else {
              dropMesh.visible = false;
            }

            if (ls.showPacketBadge) {
              const cw = el.clientWidth || 720;
              const ch = el.clientHeight || 420;
              const v = new THREE.Vector3(st.pos3d.x, py + 0.48, st.pos3d.z);
              v.project(camera);
              if (v.z < 1) {
                pktScreen = {
                  x: Math.round((v.x * 0.5 + 0.5) * cw),
                  y: Math.round((-v.y * 0.5 + 0.5) * ch),
                  label: st.label,
                  protocol: st.protocol,
                  tag: st.tag,
                  encrypted: st.encrypted,
                  badgeClass: st.badgeClass,
                  seq: st.seq,
                  ack: st.ack,
                };
              }
            }
          } else if (pktMesh) {
            pktMesh.visible = false;
            haloMesh.visible = false;
            dropMesh.visible = false;
          }

          renderer.render(scene, camera);

          // Update projected HTML labels only when moved >= 1px (~15Hz cap)
          if (now - lastProjTick > 45) {
            lastProjTick = now;

            const pktKey = pktScreen
              ? `${pktScreen.x},${pktScreen.y},${pktScreen.label},${pktScreen.tag}`
              : 'none';
            if (pktKey !== lastPktKey) {
              lastPktKey = pktKey;
              setProjectedPacket(pktScreen);
            }

            if (ls.showLabels) {
              const cw = el.clientWidth || 720;
              const ch = el.clientHeight || 420;
              const nextLabels = ls.nodes3D.map((dev) => {
                const vec = new THREE.Vector3(dev.pos3d.x, 1.32, dev.pos3d.z);
                vec.project(camera);
                return {
                  id: dev.id,
                  label: dev.label,
                  ip: dev.ip,
                  x: Math.round((vec.x * 0.5 + 0.5) * cw),
                  y: Math.round((-vec.y * 0.5 + 0.5) * ch),
                  visible: vec.z < 1,
                };
              });
              const lblKey = nextLabels.map((l) => `${l.id}:${l.x},${l.y},${l.visible ? 1 : 0}`).join('|');
              if (lblKey !== lastLabelsKey) {
                lastLabelsKey = lblKey;
                setProjectedLabels(nextLabels);
              }
            } else if (lastLabelsKey !== '') {
              lastLabelsKey = '';
              setProjectedLabels([]);
            }
          }
        };

        rafId = window.requestAnimationFrame(animate);
      })
      .catch(() => {
        if (!disposed) setWebglOk(false);
      });

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (resizeObs) resizeObs.disconnect();
      cleanupDomListeners();
      if (controlsRef.current) controlsRef.current.dispose();
      if (sceneRef.current) disposeObjectSubtree(threeRef.current, sceneRef.current);
      if (rendererRef.current) {
        rendererRef.current.dispose();
        if (rendererRef.current.domElement && rendererRef.current.domElement.parentNode === el) {
          el.removeChild(rendererRef.current.domElement);
        }
      }
      sceneRef.current = null;
      rendererRef.current = null;
      controlsRef.current = null;
      cameraRef.current = null;
    };
    // Intentionally initialize WebGL renderer solely on quality/webglOk changes (no churn on labels/grid toggles)
  }, [webglOk, quality]);

  // 2. Rebuild 3D Topology Meshes & Connection Cylinders only when topology/quality changes
  useEffect(() => {
    const THREE = threeRef.current;
    const topoGroup = topologyGroupRef.current;
    if (!THREE || !topoGroup) return;

    const preset = QUALITY_PRESETS[quality] || QUALITY_PRESETS.standard;
    disposeObjectSubtree(THREE, topoGroup);
    topoGroup.clear();

    const groupMap = {};
    nodes3D.forEach((dev) => {
      const g = buildNodeGroup(THREE, dev, preset.segments, preset.shadows);
      topoGroup.add(g);
      groupMap[dev.id] = g;
    });
    nodeGroupsRef.current = groupMap;

    const connMeshes = [];
    const up = new THREE.Vector3(0, 1, 0);
    connections.forEach((conn) => {
      const fromNode = nodes3D.find((n) => n.id === conn.from);
      const toNode = nodes3D.find((n) => n.id === conn.to);
      if (!fromNode || !toNode) return;

      const start = new THREE.Vector3(fromNode.pos3d.x, 0.32, fromNode.pos3d.z);
      const end = new THREE.Vector3(toNode.pos3d.x, 0.32, toNode.pos3d.z);
      const delta = end.clone().sub(start);
      const len = delta.length();
      if (len < 0.01) return;

      const geo = new THREE.CylinderGeometry(0.036, 0.036, len, 8);
      const mat = new THREE.MeshStandardMaterial({
        color: conn.encrypted ? 0x059669 : 0x334155,
        emissive: conn.encrypted ? 0x047857 : 0x000000,
        emissiveIntensity: conn.encrypted ? 0.35 : 0,
        roughness: 0.4,
        metalness: 0.3,
        transparent: true,
        opacity: 0.85,
      });
      const cyl = new THREE.Mesh(geo, mat);
      cyl.position.copy(start).addScaledVector(delta, 0.5);
      cyl.quaternion.setFromUnitVectors(up, delta.normalize());
      cyl.userData = { from: conn.from, to: conn.to, encrypted: Boolean(conn.encrypted) };
      topoGroup.add(cyl);
      connMeshes.push(cyl);
    });
    connectionMeshesRef.current = connMeshes;

    // Auto-fit camera cleanly when switching simulators/topologies
    if (cameraRef.current && controlsRef.current) {
      controlsRef.current.minDistance = cameraFit.minDistance;
      controlsRef.current.maxDistance = cameraFit.maxDistance;
      cameraGoalRef.current = { pos: cameraFit.position, target: cameraFit.target };
    }
    dirtyRenderRef.current = true;
  }, [nodes3D, connections, quality, cameraFit, webglOk]);

  // 3. Synchronize lightweight visibility, connection highlights, trails, history markers & device status rings
  useEffect(() => {
    const THREE = threeRef.current;
    if (gridRef.current) gridRef.current.visible = showGrid;

    // Connection cylinder colors & visibility
    connectionMeshesRef.current.forEach((cyl) => {
      cyl.visible = showConnections;
      const { from, to, encrypted } = cyl.userData;
      const isCurrentHop =
        activeStepState &&
        ((activeStepState.hopFromId === from && activeStepState.hopToId === to) ||
          (activeStepState.hopFromId === to && activeStepState.hopToId === from));

      if (isCurrentHop) {
        cyl.material.color.setHex(activeStepState.hex);
        cyl.material.emissive.setHex(activeStepState.hex);
        cyl.material.emissiveIntensity = 0.65;
        cyl.material.opacity = 1;
      } else {
        cyl.material.color.setHex(encrypted ? 0x059669 : 0x334155);
        cyl.material.emissive.setHex(encrypted ? 0x047857 : 0x000000);
        cyl.material.emissiveIntensity = encrypted ? 0.25 : 0;
        cyl.material.opacity = 0.72;
      }
    });

    // Update Device Status Rings
    const highlightIds = new Set(currentStep?.highlightDevices || []);
    const devStates = currentStep?.deviceStates || {};
    Object.entries(nodeGroupsRef.current).forEach(([id, group]) => {
      const ring = group.getObjectByName('statusRing');
      if (!ring) return;
      const tone = getDeviceStateTone(devStates[id]);
      const isSelected = selectedDeviceId === id;
      const isEndpoint = activeStepState && (activeStepState.hopFromId === id || activeStepState.hopToId === id);

      if (isSelected) {
        ring.material.color.setHex(0x38bdf8);
        ring.material.opacity = 0.95;
      } else if (tone === 'error') {
        ring.material.color.setHex(0xef4444);
        ring.material.opacity = 0.9;
      } else if (isEndpoint || highlightIds.has(id)) {
        ring.material.color.setHex(activeStepState?.encrypted ? 0x10b981 : 0x06b6d4);
        ring.material.opacity = 0.78;
      } else {
        ring.material.color.setHex(0x1e293b);
        ring.material.opacity = 0.32;
      }
    });

    // Packet Path Trail Arc along multi-hop waypoints
    if (THREE && trailGroupRef.current) {
      disposeObjectSubtree(THREE, trailGroupRef.current);
      trailGroupRef.current.clear();

      if (showTrails && activeStepState?.waypoints?.length >= 2) {
        const curvePts = [];
        for (let i = 0; i < activeStepState.waypoints.length - 1; i += 1) {
          const a = activeStepState.waypoints[i].pos3d;
          const b = activeStepState.waypoints[i + 1].pos3d;
          curvePts.push(new THREE.Vector3(a.x, 0.52, a.z));
          curvePts.push(
            new THREE.Vector3((a.x + b.x) / 2, 0.96, (a.z + b.z) / 2)
          );
          if (i === activeStepState.waypoints.length - 2) {
            curvePts.push(new THREE.Vector3(b.x, 0.52, b.z));
          }
        }
        const curve = new THREE.CatmullRomCurve3(curvePts);
        const tubeGeo = new THREE.TubeGeometry(curve, 24, 0.02, 6, false);
        const tubeMat = new THREE.MeshBasicMaterial({
          color: activeStepState.hex,
          transparent: true,
          opacity: 0.45,
        });
        trailGroupRef.current.add(new THREE.Mesh(tubeGeo, tubeMat));
      }
    }

    // Past Packet History Markers (clickable to jump to prior step)
    if (THREE && historyGroupRef.current) {
      disposeObjectSubtree(THREE, historyGroupRef.current);
      historyGroupRef.current.clear();

      if (showAllPackets && currentStepIndex > 0) {
        steps.slice(0, currentStepIndex).forEach((pastStep, idx) => {
          const st = normalizeStepState(pastStep, nodes3D, connections, 1);
          if (!st) return;
          const geo = new THREE.SphereGeometry(0.11, 10, 10);
          const mat = new THREE.MeshBasicMaterial({
            color: st.hex,
            transparent: true,
            opacity: 0.78,
          });
          const marker = new THREE.Mesh(geo, mat);
          marker.position.set(st.pos3d.x, 0.88 + (idx % 3) * 0.14, st.pos3d.z);
          marker.userData = { step: pastStep };
          historyGroupRef.current.add(marker);
        });
      }
    }

    dirtyRenderRef.current = true;
  }, [
    showGrid,
    showConnections,
    showTrails,
    showAllPackets,
    activeStepState,
    currentStep,
    currentStepIndex,
    steps,
    nodes3D,
    connections,
    selectedDeviceId,
  ]);

  const handleZoomBy = useCallback((factor) => {
    if (!cameraRef.current || !controlsRef.current) return;
    const cam = cameraRef.current;
    const target = controlsRef.current.target;
    const offset = cam.position.clone().sub(target).multiplyScalar(factor);
    const dist = offset.length();
    const clampedDist = Math.max(
      controlsRef.current.minDistance || 3.5,
      Math.min(controlsRef.current.maxDistance || 24, dist)
    );
    offset.setLength(clampedDist);
    const nextPos = target.clone().add(offset);
    cameraGoalRef.current = {
      pos: { x: nextPos.x, y: nextPos.y, z: nextPos.z },
      target: { x: target.x, y: target.y, z: target.z },
    };
    dirtyRenderRef.current = true;
  }, []);

  const handleFocusSelected = useCallback(() => {
    if (!selectedDeviceId) return;
    const dev = nodes3D.find((d) => d.id === selectedDeviceId);
    if (!dev) return;
    cameraGoalRef.current = {
      pos: { x: dev.pos3d.x + 1.2, y: 3.4, z: dev.pos3d.z + 4.8 },
      target: { x: dev.pos3d.x, y: 0.45, z: dev.pos3d.z },
    };
    dirtyRenderRef.current = true;
  }, [selectedDeviceId, nodes3D]);

  const handleResetCamera = useCallback(() => {
    cameraGoalRef.current = {
      pos: cameraFit.position,
      target: cameraFit.target,
    };
    dirtyRenderRef.current = true;
  }, [cameraFit]);

  if (!webglOk || contextLost) {
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-500">
          <span>
            {contextLost
              ? 'WebGL context was interrupted by the browser GPU — automatically switched to 2D SVG topology fallback.'
              : 'WebGL is unavailable on this browser/device — automatically using interactive 2D SVG topology fallback.'}
          </span>
        </div>
        <NetworkTopologyCanvas
          simData={simData}
          currentStepIndex={currentStepIndex}
          packetProgress={packetProgress}
          showLabels={showLabels}
          showTrails={showTrails}
          showAllPackets={showAllPackets}
          selectedDeviceId={selectedDeviceId}
          onSelectDevice={onSelectDevice}
          onSelectPacket={onSelectPacket}
          isCompleted={isCompleted}
        />
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <SceneViewportControls
        quality={quality}
        onChangeQuality={setQuality}
        showGrid={showGrid}
        onToggleGrid={() => setShowGrid((g) => !g)}
        showConnections={showConnections}
        onToggleConnections={() => setShowConnections((c) => !c)}
        showTrails={showTrails}
        onToggleTrails={toggleTrails}
        showLabels={showLabels}
        onToggleLabels={toggleLabels}
        showPacketBadge={showPacketBadge}
        onTogglePacketBadge={() => setShowPacketBadge((b) => !b)}
        paused={paused}
        onTogglePaused={() => setPaused((p) => !p)}
        selectedDeviceId={selectedDeviceId}
        onFocusSelected={handleFocusSelected}
        onZoomIn={() => handleZoomBy(0.78)}
        onZoomOut={() => handleZoomBy(1.26)}
        onResetCamera={handleResetCamera}
      />

      <div className={`relative w-full touch-none overflow-hidden rounded-xl border border-slate-800 bg-slate-950 ${heightClass}`}>
        <div ref={containerRef} className="h-full w-full" />

        {showLabels &&
          projectedLabels.map(
            (lbl) =>
              lbl.visible && (
                <button
                  key={lbl.id}
                  type="button"
                  onClick={() => onSelectDevice && onSelectDevice(lbl.id)}
                  style={{ left: `${lbl.x}px`, top: `${lbl.y}px` }}
                  className={`-translate-x-1/2 -translate-y-1/2 absolute rounded px-2 py-0.5 text-[10px] font-semibold backdrop-blur-xs transition-colors ${
                    selectedDeviceId === lbl.id
                      ? 'bg-cyan-500 text-slate-950 shadow-xs'
                      : 'border border-slate-700 bg-slate-900/85 text-slate-200 hover:border-cyan-500'
                  }`}
                >
                  <span>{lbl.label}</span>
                  {lbl.ip && (
                    <span className="ml-1 font-mono text-[9px] opacity-75">{lbl.ip}</span>
                  )}
                </button>
              )
          )}

        {showPacketBadge && projectedPacket && (
          <button
            type="button"
            onClick={() => onSelectPacket && currentStep && onSelectPacket(currentStep)}
            style={{ left: `${projectedPacket.x}px`, top: `${projectedPacket.y}px` }}
            className={`-translate-x-1/2 -translate-y-full absolute inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 font-mono text-[10px] font-semibold shadow-lg backdrop-blur-xs ${projectedPacket.badgeClass}`}
          >
            {projectedPacket.encrypted && <Lock className="h-3 w-3 shrink-0" />}
            {projectedPacket.tag === 'DROPPED / ERROR' && <ShieldAlert className="h-3 w-3 shrink-0" />}
            <span>[{projectedPacket.protocol}]</span>
            <span className="max-w-[165px] truncate">{projectedPacket.label}</span>
          </button>
        )}

        <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
          {activeStepState ? (
            <div className="rounded-lg border border-slate-800 bg-slate-950/90 px-3 py-1.5 font-mono text-[11px] text-cyan-300">
              <span>
                {activeStepState.protocol}: <strong>{activeStepState.label}</strong>
              </span>
              <span className="ml-2 text-slate-400">
                ({activeStepState.hopFromId} &rarr; {activeStepState.hopToId})
              </span>
              <span className="ml-2 font-bold">[{activeStepState.tag}]</span>
            </div>
          ) : (
            <div />
          )}

          {isCompleted && simData?.completionBanner && (
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/90 px-3 py-1.5 font-mono text-[11px] font-semibold text-emerald-300">
              {simData.completionBanner}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
