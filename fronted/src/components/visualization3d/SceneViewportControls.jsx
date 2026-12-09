import {
  Crosshair,
  Eye,
  EyeOff,
  GitBranch,
  Grid,
  Info,
  Pause,
  Play,
  RotateCcw,
  Route,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

export default function SceneViewportControls({
  quality,
  onChangeQuality,
  showGrid,
  onToggleGrid,
  showConnections,
  onToggleConnections,
  showTrails,
  onToggleTrails,
  showLabels,
  onToggleLabels,
  showPacketBadge,
  onTogglePacketBadge,
  paused,
  onTogglePaused,
  selectedDeviceId,
  onFocusSelected,
  onZoomIn,
  onZoomOut,
  onResetCamera,
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-[11px] text-slate-300">
      <div className="flex items-center gap-2">
        <span className="rounded bg-cyan-500/15 px-2 py-0.5 font-bold text-cyan-400">
          3D WebGL Simulator
        </span>
        <span className="hidden md:inline text-slate-400">
          Drag to orbit &bull; Scroll/Pinch to zoom &bull; Click node or packet to inspect
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <select
          value={quality}
          onChange={(e) => onChangeQuality(e.target.value)}
          aria-label="3D Graphics Quality"
          className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px]"
        >
          <option value="low">Low</option>
          <option value="standard">Standard</option>
          <option value="high">High</option>
        </select>

        <button
          type="button"
          onClick={onToggleGrid}
          title="Toggle reference ground grid"
          aria-pressed={showGrid}
          className={`inline-flex items-center gap-1 rounded border px-2 py-1 transition-colors ${
            showGrid
              ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300'
              : 'border-slate-700 text-slate-400 hover:bg-slate-800'
          }`}
        >
          <Grid className="h-3 w-3" />
          <span className="hidden sm:inline">Grid</span>
        </button>

        <button
          type="button"
          onClick={onToggleConnections}
          title="Show/hide connection links"
          aria-pressed={showConnections}
          className={`inline-flex items-center gap-1 rounded border px-2 py-1 transition-colors ${
            showConnections
              ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300'
              : 'border-slate-700 text-slate-400 hover:bg-slate-800'
          }`}
        >
          <GitBranch className="h-3 w-3" />
          <span className="hidden sm:inline">Links</span>
        </button>

        <button
          type="button"
          onClick={onToggleTrails}
          title="Show/hide packet paths & trails"
          aria-pressed={showTrails}
          className={`inline-flex items-center gap-1 rounded border px-2 py-1 transition-colors ${
            showTrails
              ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300'
              : 'border-slate-700 text-slate-400 hover:bg-slate-800'
          }`}
        >
          <Route className="h-3 w-3" />
          <span className="hidden sm:inline">Paths</span>
        </button>

        <button
          type="button"
          onClick={onToggleLabels}
          title="Show/hide device labels"
          aria-pressed={showLabels}
          className={`inline-flex items-center gap-1 rounded border px-2 py-1 transition-colors ${
            showLabels
              ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300'
              : 'border-slate-700 text-slate-400 hover:bg-slate-800'
          }`}
        >
          {showLabels ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
          <span className="hidden sm:inline">Labels</span>
        </button>

        <button
          type="button"
          onClick={onTogglePacketBadge}
          title="Toggle floating packet info badge"
          aria-pressed={showPacketBadge}
          className={`inline-flex items-center gap-1 rounded border px-2 py-1 transition-colors ${
            showPacketBadge
              ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300'
              : 'border-slate-700 text-slate-400 hover:bg-slate-800'
          }`}
        >
          <Info className="h-3 w-3" />
          <span className="hidden sm:inline">Pkt Info</span>
        </button>

        <div className="flex items-center rounded border border-slate-700 bg-slate-900/70">
          <button
            type="button"
            onClick={onZoomIn}
            aria-label="Zoom in 3D view"
            title="Zoom In"
            className="p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onZoomOut}
            aria-label="Zoom out 3D view"
            title="Zoom Out"
            className="border-l border-slate-700 p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={!selectedDeviceId}
            onClick={onFocusSelected}
            aria-label="Focus selected device"
            title={selectedDeviceId ? 'Focus selected device' : 'Select a device first'}
            className="border-l border-slate-700 p-1 text-slate-300 hover:bg-slate-800 hover:text-white disabled:opacity-35"
          >
            <Crosshair className="h-3.5 w-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={onTogglePaused}
          title={paused ? 'Resume 3D render loop' : 'Pause 3D render loop'}
          className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-1 hover:bg-slate-800"
        >
          {paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
          <span className="hidden sm:inline">{paused ? 'Resume' : 'Pause'}</span>
        </button>

        <button
          type="button"
          onClick={onResetCamera}
          title="Reset & auto-fit camera"
          className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-1 hover:bg-slate-800"
        >
          <RotateCcw className="h-3 w-3" />
          <span className="hidden sm:inline">Reset</span>
        </button>
      </div>
    </div>
  );
}
