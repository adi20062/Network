import { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Grid, RotateCcw } from 'lucide-react';
import { QUALITY_PRESETS, isWebGLSupported } from '../../engines/visualization/NetworkVisualizationEngine';

/**
 * Event-driven 3D Bitcoin Algorithm Visualizer (Three.js + WebGL with 2D Technical Fallback).
 * Expects normalized `sceneSpec`:
 *   - mode: 'sha256' | 'merkle' | 'signature' | 'utxo' | 'tx' | 'mining' | 'blockchain'
 *   - nodes: [{ id, label, pos:{x,y,z}, colorHex, active, scaleY?, shape? }]
 *   - edges: [{ fromPos, toPos, active, colorHex }]
 *   - pulsePos?: {x,y,z}
 *   - statusTag?: string
 */
export default function BitcoinAlgorithm3DScene({ sceneSpec, fallback2D = null, onSelectNode = null, heightClass = 'h-[400px]' }) {
  const containerRef = useRef(null);
  const cameraRef = useRef(null);
  const controlsRef = useRef(null);
  const dynamicGroupRef = useRef(null);
  const labelsRef = useRef([]);

  const [webglOk, setWebglOk] = useState(() => isWebGLSupported());
  const [contextLost, setContextLost] = useState(false);
  const [quality, setQuality] = useState('standard');
  const [showGrid, setShowGrid] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [force2D, setForce2D] = useState(false);
  const [projectedLabels, setProjectedLabels] = useState([]);

  const specRef = useRef(sceneSpec);
  useEffect(() => {
    specRef.current = sceneSpec;
  }, [sceneSpec]);

  useEffect(() => {
    if (!webglOk || force2D || !containerRef.current) return undefined;
    const el = containerRef.current;
    const preset = QUALITY_PRESETS[quality] || QUALITY_PRESETS.standard;

    let disposed = false;
    let rafId = 0;
    let renderer = null;
    let scene = null;
    let camera = null;
    let controls = null;
    let resizeObs = null;
    let THREE_MOD = null;

    const rebuildDynamicScene = () => {
      if (!THREE_MOD || !scene || !dynamicGroupRef.current) return;
      const THREE = THREE_MOD;
      const root = dynamicGroupRef.current;

      while (root.children.length > 0) {
        const c = root.children.pop();
        if (c.geometry) c.geometry.dispose();
        if (c.material) {
          if (Array.isArray(c.material)) c.material.forEach((m) => m.dispose());
          else c.material.dispose();
        }
      }

      const spec = specRef.current;
      const nodes = spec?.nodes || [];
      const edges = spec?.edges || [];

      nodes.forEach((n) => {
        const h = n.scaleY || 0.7;
        const geo =
          n.shape === 'cylinder'
            ? new THREE.CylinderGeometry(0.42, 0.42, h, preset.segments)
            : n.shape === 'sphere'
              ? new THREE.SphereGeometry(0.42, preset.segments, preset.segments)
              : new THREE.BoxGeometry(0.75, h, 0.75);

        const mat = new THREE.MeshStandardMaterial({
          color: n.colorHex || 0x06b6d4,
          emissive: n.active ? n.colorHex || 0xf59e0b : 0x0f172a,
          emissiveIntensity: n.active ? 0.55 : 0.18,
          roughness: 0.3,
          metalness: 0.4,
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(n.pos.x, n.pos.y, n.pos.z);
        mesh.userData = { nodeId: n.id };
        root.add(mesh);
      });

      edges.forEach((e) => {
        const pts = [new THREE.Vector3(e.fromPos.x, e.fromPos.y, e.fromPos.z), new THREE.Vector3(e.toPos.x, e.toPos.y, e.toPos.z)];
        const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
        const lineMat = new THREE.LineBasicMaterial({
          color: e.colorHex || (e.active ? 0xf59e0b : 0x334155),
          transparent: true,
          opacity: e.active ? 0.95 : 0.65,
        });
        root.add(new THREE.Line(lineGeo, lineMat));
      });

      if (spec?.pulsePos) {
        const pMesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, preset.segments, preset.segments),
          new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.8 })
        );
        pMesh.position.set(spec.pulsePos.x, spec.pulsePos.y, spec.pulsePos.z);
        root.add(pMesh);
      }
    };

    const cleanup = () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (resizeObs) resizeObs.disconnect();
      if (controls) controls.dispose();
      if (scene) {
        scene.traverse((obj) => {
          if (obj.geometry) obj.geometry.dispose();
          if (obj.material) {
            if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
            else obj.material.dispose();
          }
        });
      }
      if (renderer) {
        renderer.dispose();
        if (renderer.domElement && renderer.domElement.parentNode === el) {
          el.removeChild(renderer.domElement);
        }
      }
    };

    Promise.all([import('three'), import('three/examples/jsm/controls/OrbitControls.js')]).then(
      ([THREE, { OrbitControls }]) => {
        if (disposed || !containerRef.current) return;
        THREE_MOD = THREE;

        const w = el.clientWidth || 720;
        const h = el.clientHeight || 400;

        scene = new THREE.Scene();
        scene.background = new THREE.Color(0x080d1a);

        camera = new THREE.PerspectiveCamera(44, w / h, 0.1, 100);
        camera.position.set(0, 4.8, 10.5);
        cameraRef.current = camera;

        renderer = new THREE.WebGLRenderer({ antialias: preset.antialias, powerPreference: 'high-performance' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.pixelRatioCap));
        renderer.setSize(w, h);
        el.appendChild(renderer.domElement);

        controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.dampingFactor = 0.08;
        controls.minDistance = 4;
        controls.maxDistance = 26;
        controlsRef.current = controls;

        scene.add(new THREE.AmbientLight(0xcbd5e1, 0.9));
        const dLight = new THREE.DirectionalLight(0xffffff, 1.15);
        dLight.position.set(6, 10, 7);
        scene.add(dLight);

        if (showGrid) {
          const grid = new THREE.GridHelper(18, 18, 0x1e293b, 0x0f172a);
          grid.position.y = -2.8;
          scene.add(grid);
        }

        const dyn = new THREE.Group();
        scene.add(dyn);
        dynamicGroupRef.current = dyn;
        rebuildDynamicScene();

        const onContextLost = (e) => {
          e.preventDefault();
          setContextLost(true);
        };
        const onContextRestored = () => {
          setContextLost(false);
        };
        renderer.domElement.addEventListener('webglcontextlost', onContextLost);
        renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

        const raycaster = new THREE.Raycaster();
        const pointer = new THREE.Vector2();
        const onPointerDown = (ev) => {
          if (!onSelectNode) return;
          const rect = renderer.domElement.getBoundingClientRect();
          pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
          pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
          raycaster.setFromCamera(pointer, camera);
          const hits = raycaster.intersectObjects(dyn.children, false);
          if (hits.length > 0 && hits[0].object?.userData?.nodeId) {
            onSelectNode(hits[0].object.userData.nodeId);
          }
        };
        renderer.domElement.addEventListener('pointerdown', onPointerDown);

        resizeObs = new ResizeObserver(() => {
          if (!containerRef.current || !renderer || !camera) return;
          const nw = containerRef.current.clientWidth || 720;
          const nh = containerRef.current.clientHeight || 400;
          camera.aspect = nw / nh;
          camera.updateProjectionMatrix();
          renderer.setSize(nw, nh);
        });
        resizeObs.observe(el);

        let lastSignature = '';
        let tick = 0;
        const animate = () => {
          if (disposed) return;
          rafId = window.requestAnimationFrame(animate);
          controls.update();

          const sig = JSON.stringify(specRef.current?.renderKey ?? '');
          if (sig !== lastSignature) {
            lastSignature = sig;
            rebuildDynamicScene();
          }

          tick += 1;
          if (showLabels && tick % 4 === 0) {
            const cw = el.clientWidth || 720;
            const ch = el.clientHeight || 400;
            const nodes = specRef.current?.nodes || [];
            const nextL = nodes.map((n) => {
              const v = new THREE.Vector3(n.pos.x, n.pos.y + (n.scaleY || 0.7) * 0.65 + 0.35, n.pos.z);
              v.project(camera);
              return {
                id: n.id,
                label: n.label,
                active: Boolean(n.active),
                x: (v.x * 0.5 + 0.5) * cw,
                y: (-v.y * 0.5 + 0.5) * ch,
                visible: v.z < 1,
              };
            });
            labelsRef.current = nextL;
            setProjectedLabels(nextL);
          }
          renderer.render(scene, camera);
        };
        animate();
      })
      .catch(() => {
        if (!disposed) setWebglOk(false);
      });

    return () => {
      disposed = true;
      cleanup();
    };
  }, [webglOk, force2D, quality, showGrid, showLabels, onSelectNode]);

  const resetCamera = () => {
    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.set(0, 4.8, 10.5);
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-[11px] text-slate-300">
        <div className="flex items-center gap-2">
          <span className="rounded bg-amber-500/15 px-2 py-0.5 font-bold text-amber-400">
            {webglOk && !force2D ? '3D Algorithm Engine (Three.js)' : '2D Technical Fallback'}
          </span>
          {sceneSpec?.statusTag && <span className="font-mono text-cyan-400">{sceneSpec.statusTag}</span>}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {webglOk && (
            <button
              type="button"
              onClick={() => setForce2D((f) => !f)}
              className="rounded border border-slate-700 px-2 py-1 font-semibold hover:bg-slate-800"
            >
              {force2D ? 'Switch to 3D' : 'Switch to 2D'}
            </button>
          )}
          <select
            value={quality}
            onChange={(e) => setQuality(e.target.value)}
            aria-label="3D Render Quality"
            className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px]"
          >
            <option value="low">Low</option>
            <option value="standard">Medium</option>
            <option value="high">High</option>
          </select>
          <button type="button" onClick={() => setShowGrid((g) => !g)} className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-1 hover:bg-slate-800">
            <Grid className="h-3 w-3" /> Grid
          </button>
          <button type="button" onClick={() => setShowLabels((l) => !l)} className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-1 hover:bg-slate-800">
            {showLabels ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />} Labels
          </button>
          <button type="button" onClick={resetCamera} className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-1 hover:bg-slate-800">
            <RotateCcw className="h-3 w-3" /> Reset
          </button>
        </div>
      </div>

      {!webglOk || force2D || contextLost ? (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-4">
          {fallback2D || <p className="text-xs text-[var(--text-muted)]">2D Technical Output Displayed Below.</p>}
        </div>
      ) : (
        <div className={`relative w-full touch-none overflow-hidden rounded-xl border border-slate-800 bg-slate-950 ${heightClass}`}>
          <div ref={containerRef} className="h-full w-full" />
          {showLabels &&
            projectedLabels.map(
              (lbl) =>
                lbl.visible && (
                  <button
                    key={lbl.id}
                    type="button"
                    onClick={() => onSelectNode && onSelectNode(lbl.id)}
                    style={{ left: `${lbl.x}px`, top: `${lbl.y}px` }}
                    className={`-translate-x-1/2 -translate-y-1/2 absolute whitespace-nowrap rounded px-2 py-0.5 font-mono text-[10px] font-semibold backdrop-blur-xs ${
                      lbl.active
                        ? 'bg-amber-500 text-slate-950'
                        : 'border border-slate-700 bg-slate-900/85 text-slate-200'
                    }`}
                  >
                    {lbl.label}
                  </button>
                )
            )}
        </div>
      )}
    </div>
  );
}
