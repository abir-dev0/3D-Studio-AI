import React, { useEffect, useRef, useState } from 'react';
import * as GaussianSplats3D from '@mkkellogg/gaussian-splats-3d';
import { Loader2, Maximize2, Minimize2, RotateCcw } from 'lucide-react';

export interface SplatViewerMetrics {
  loadTimeMs: number;
  fps: number;
  splatCount?: number;
}

interface GaussianSplatViewerProps {
  url: string;
  heightClass?: string;
  label?: string;
  onMetrics?: (metrics: SplatViewerMetrics) => void;
}

export const GaussianSplatViewer: React.FC<GaussianSplatViewerProps> = ({
  url,
  heightClass = 'h-[480px]',
  label,
  onMetrics,
}) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<any>(null);
  const onMetricsRef = useRef(onMetrics);
  onMetricsRef.current = onMetrics;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fps, setFps] = useState<number>(0);
  const [loadTimeMs, setLoadTimeMs] = useState<number | null>(null);
  const [splatCount, setSplatCount] = useState<number | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || !url) return;

    let cancelled = false;
    let rafId = 0;
    let viewer: any = null;

    setLoading(true);
    setError(null);
    setLoadTimeMs(null);
    setFps(0);
    container.innerHTML = '';

    const init = async () => {
      const t0 = performance.now();
      try {
        viewer = new GaussianSplats3D.Viewer({
          rootElement: container,
          selfDrivenMode: false,
          useBuiltInControls: true,
          sharedMemoryForWorkers: false,
          gpuAcceleratedSort: false,
          enableSIMDInSort: false,
          antialiased: true,
          cameraUp: [0, 1, 0],
          initialCameraPosition: [0, 0.85, 2.35],
          initialCameraLookAt: [0, 0.25, 0],
          dynamicScene: false,
          logLevel: GaussianSplats3D.LogLevel.None,
        });
        viewerRef.current = viewer;

        // Explicitly specify PLY format so extensionless API download URLs work reliably
        await viewer.addSplatScene(url, {
          format: GaussianSplats3D.SceneFormat.Ply,
          splatAlphaRemovalThreshold: 1,
          showLoadingUI: false,
          progressiveLoad: false,
        });

        if (cancelled) {
          await viewer.dispose();
          return;
        }

        const elapsed = Math.round((performance.now() - t0) * 100) / 100;
        const count = viewer.splatMesh?.getSplatCount?.() ?? null;
        setLoadTimeMs(elapsed);
        setSplatCount(count);
        setLoading(false);

        let frames = 0;
        let lastFpsStamp = performance.now();
        let reported = false;

        const tick = () => {
          if (cancelled) return;
          try {
            viewer.update();
            viewer.render();
          } catch {
            // Ignore transient resize frame errors
          }

          frames += 1;
          const now = performance.now();
          const dt = now - lastFpsStamp;
          if (dt >= 800) {
            const measuredFps = Math.round(((frames * 1000) / dt) * 10) / 10;
            setFps(measuredFps);
            if (!reported && onMetricsRef.current) {
              reported = true;
              onMetricsRef.current({
                loadTimeMs: elapsed,
                fps: measuredFps,
                splatCount: count ?? undefined,
              });
            }
            frames = 0;
            lastFpsStamp = now;
          }
          rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
      } catch (err) {
        if (!cancelled) {
          setLoading(false);
          setError(
            err instanceof Error
              ? `Erreur du moteur 3DGS : ${err.message}`
              : `Erreur du moteur 3DGS : ${String(err)}`
          );
        }
      }
    };

    init();

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (viewerRef.current) {
        const v = viewerRef.current;
        viewerRef.current = null;
        try {
          v.dispose?.();
        } catch {
          // Best-effort cleanup
        }
      }
      if (container) container.innerHTML = '';
    };
  }, [url]);

  const resetCamera = () => {
    const v = viewerRef.current;
    if (!v) return;
    if (v.camera) {
      v.camera.position.set(0, 0.85, 2.35);
      v.camera.up.set(0, 1, 0);
    }
    if (v.controls) {
      v.controls.target.set(0, 0.25, 0);
      v.controls.update();
    }
  };

  const toggleFullscreen = async () => {
    if (!wrapperRef.current) return;
    if (!document.fullscreenElement) {
      await wrapperRef.current.requestFullscreen();
    } else {
      await document.exitFullscreen();
    }
  };

  return (
    <div
      ref={wrapperRef}
      className={`relative w-full ${isFullscreen ? 'h-screen' : heightClass} overflow-hidden rounded-xl border border-slate-800 bg-[#05080f]`}
    >
      <div ref={mountRef} className="h-full w-full" />

      {/* Top-left HUD */}
      <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap items-center gap-2">
        {label && (
          <span className="rounded-md border border-sky-500/35 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-200 backdrop-blur">
            {label}
          </span>
        )}
        <span className="rounded-md border border-slate-800 bg-obsidian-950/85 px-2.5 py-1 font-mono text-[11px] text-emerald-300 backdrop-blur">
          {fps > 0 ? `${fps} FPS` : '...'}
        </span>
        {splatCount !== null && (
          <span className="rounded-md border border-slate-800 bg-obsidian-950/85 px-2.5 py-1 font-mono text-[11px] text-slate-300 backdrop-blur">
            {splatCount.toLocaleString('fr-FR')} Gaussiennes
          </span>
        )}
      </div>

      {/* Top-right controls */}
      <div className="absolute right-3 top-3 flex items-center gap-1.5">
        <button
          type="button"
          onClick={resetCamera}
          className="rounded-lg border border-slate-800 bg-obsidian-950/85 p-1.5 text-slate-300 backdrop-blur hover:bg-obsidian-800"
          title="Réinitialiser la vue"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={toggleFullscreen}
          className="rounded-lg border border-slate-800 bg-obsidian-950/85 p-1.5 text-slate-300 backdrop-blur hover:bg-obsidian-800"
          title="Plein écran"
        >
          {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </button>
      </div>

      <div className="pointer-events-none absolute bottom-3 left-3 rounded-md border border-slate-800/80 bg-obsidian-950/75 px-2.5 py-1 text-[11px] text-slate-400 backdrop-blur">
        Clic gauche : pivoter · Clic droit : déplacer · Molette : zoomer
      </div>

      {loading && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-obsidian-950/80 backdrop-blur-sm">
          <Loader2 className="h-6 w-6 animate-spin text-sky-400" />
          <p className="text-xs text-slate-300">Chargement du modèle 3DGS…</p>
        </div>
      )}

      {error && (
        <div className="absolute inset-0 flex items-center justify-center bg-obsidian-950/90 p-6 text-center">
          <div className="max-w-md rounded-lg border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
            {error}
          </div>
        </div>
      )}
    </div>
  );
};
