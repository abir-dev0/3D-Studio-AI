import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowDownRight, Download, Gauge, Loader2, Sliders, Zap } from 'lucide-react';
import { api, resolveApiUrl } from '../api/client';
import { GaussianSplatViewer } from '../components/viewers/GaussianSplatViewer';
import { MeshVoxelPointViewer } from '../components/viewers/MeshVoxelPointViewer';
import type { CompressionResult, GeometryPreview, ModelRecord } from '../types';
import { formatBytes, formatModelType, formatNumber } from '../utils/format';

export const CompressionPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [models, setModels] = useState<ModelRecord[]>([]);
  const [selectedModelId, setSelectedModelId] = useState<number | null>(null);
  const [results, setResults] = useState<CompressionResult[]>([]);
  const [active, setActive] = useState<CompressionResult | null>(null);

  const [opacityThreshold, setOpacityThreshold] = useState(0.15);
  const [stripShRest, setStripShRest] = useState(true);
  const [keepRatio, setKeepRatio] = useState(0.5);
  const [enableGzip, setEnableGzip] = useState(true);

  const [viewRole, setViewRole] = useState<'original' | 'compressed'>('compressed');
  const [nonSplatPreview, setNonSplatPreview] = useState<GeometryPreview | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const init = async () => {
      try {
        const [mList, rList] = await Promise.all([
          api.listModels(),
          api.listCompressionResults(),
        ]);
        setModels(mList);
        setResults(rList);

        const paramId = searchParams.get('modelId');
        if (paramId && mList.some((m) => m.id === Number(paramId))) {
          setSelectedModelId(Number(paramId));
        } else if (mList.length > 0) {
          setSelectedModelId(mList[0].id);
        }

        if (rList.length > 0) {
          setActive(rList[0]);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erreur de chargement');
      }
    };
    init();
  }, [searchParams]);

  // Load geometry preview when inspecting a non-3DGS (voxel/point_cloud) comparison
  useEffect(() => {
    if (!active || active.model_type === 'gaussian_splat') {
      setNonSplatPreview(null);
      return;
    }
    const targetId = viewRole === 'original' ? active.original_model_id : active.compressed_model_id;
    api
      .getModelPreview(targetId)
      .then((prev) => setNonSplatPreview(prev))
      .catch(() => setNonSplatPreview(null));
  }, [active, viewRole]);

  const selectedModel = models.find((m) => m.id === selectedModelId) ?? null;
  const isSplatSelected = selectedModel?.model_type === 'gaussian_splat';

  const handleCompress = async () => {
    if (!selectedModelId) return;
    setRunning(true);
    setError(null);
    try {
      const res = await api.compressModel({
        model_id: selectedModelId,
        opacity_threshold: opacityThreshold,
        strip_sh_rest: stripShRest,
        keep_ratio: keepRatio,
        enable_gzip: enableGzip,
      });
      setActive(res);
      setViewRole('compressed');
      setResults(await api.listCompressionResults());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de compression');
    } finally {
      setRunning(false);
    }
  };

  const handleMetrics = async (
    role: 'original' | 'compressed',
    m: { loadTimeMs: number; fps: number }
  ) => {
    if (!active) return;
    try {
      const updated = await api.saveBenchmark(active.id, {
        role,
        load_time_ms: m.loadTimeMs,
        fps: m.fps,
      });
      setActive(updated);
      setResults((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    } catch {
      // Non-blocking telemetry
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-100">
          Compression &amp; Évaluation
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Compressez un modèle 3D généré ou reconstruit et comparez la taille, le temps de traitement et les FPS.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Controls */}
        <div className="space-y-5 xl:col-span-4">
          <div className="studio-card p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-800 pb-3 text-sm font-semibold text-slate-100">
              <Sliders className="h-4 w-4 text-sky-400" />
              Paramètres de compression
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Modèle 3D à compresser
              </label>
              {models.length === 0 ? (
                <p className="rounded-lg border border-slate-800 bg-obsidian-950 p-3 text-xs text-slate-500">
                  Aucun modèle disponible. Générez une forme 3D ou importez une scène reconstruite d’abord.
                </p>
              ) : (
                <select
                  value={selectedModelId ?? ''}
                  onChange={(e) => setSelectedModelId(Number(e.target.value))}
                  className="studio-input"
                >
                  {models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({formatBytes(m.file_size_bytes)})
                    </option>
                  ))}
                </select>
              )}
            </div>

            {isSplatSelected ? (
              <>
                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="text-slate-300">Seuil d’opacité (élagage)</span>
                    <span className="font-mono text-sky-300">{opacityThreshold.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.02}
                    max={0.5}
                    step={0.01}
                    value={opacityThreshold}
                    onChange={(e) => setOpacityThreshold(parseFloat(e.target.value))}
                    className="w-full accent-sky-400"
                  />
                </div>
                <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer">
                  <span>Réduire les Harmoniques Sphériques (SH → 0)</span>
                  <input
                    type="checkbox"
                    checked={stripShRest}
                    onChange={(e) => setStripShRest(e.target.checked)}
                    className="accent-sky-400"
                  />
                </label>
              </>
            ) : (
              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-slate-300">Primitives conservées</span>
                  <span className="font-mono text-sky-300">{Math.round(keepRatio * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={0.9}
                  step={0.05}
                  value={keepRatio}
                  onChange={(e) => setKeepRatio(parseFloat(e.target.value))}
                  className="w-full accent-sky-400"
                />
              </div>
            )}

            <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer">
              <span>Créer aussi une archive Gzip (.ply.gz)</span>
              <input
                type="checkbox"
                checked={enableGzip}
                onChange={(e) => setEnableGzip(e.target.checked)}
                className="accent-sky-400"
              />
            </label>

            <button
              type="button"
              disabled={!selectedModelId || running}
              onClick={handleCompress}
              className="studio-btn-primary w-full py-2.5"
            >
              {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
              {running ? 'Compression…' : 'Compresser et mesurer'}
            </button>
          </div>

          {results.length > 0 && (
            <div className="studio-card p-5 space-y-3">
              <h2 className="text-sm font-semibold text-slate-100">
                Comparaisons ({results.length})
              </h2>
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {results.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setActive(r)}
                    className={`w-full rounded-lg border p-3 text-left transition-colors ${
                      active?.id === r.id
                        ? 'border-sky-500/50 bg-sky-500/10'
                        : 'border-slate-800 bg-obsidian-950/70 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-medium text-slate-200">
                        {r.original_name}
                      </span>
                      <span className="font-mono text-xs text-emerald-400">
                        -{r.size_reduction_pct}%
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-500">{r.method}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Comparison & Viewer */}
        <div className="space-y-5 xl:col-span-8">
          {!active ? (
            <div className="studio-card flex h-[460px] flex-col items-center justify-center p-8 text-center">
              <Gauge className="h-10 w-10 text-slate-600" />
              <p className="mt-3 text-sm text-slate-400">
                Sélectionnez un modèle à gauche et cliquez sur <strong>Compresser et mesurer</strong>.
              </p>
            </div>
          ) : (
            <>
              {/* Metrics Comparison Cards */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="studio-card p-4">
                  <div className="text-xs text-slate-400">Taille .PLY</div>
                  <div className="mt-1.5 flex items-baseline gap-1 font-mono text-xl font-semibold text-emerald-400">
                    <ArrowDownRight className="h-4 w-4" />
                    {active.size_reduction_pct}%
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-slate-400">
                    {formatBytes(active.original_size_bytes)} → {formatBytes(active.compressed_size_bytes)}
                  </div>
                  {active.gzip_size_bytes && (
                    <div className="mt-0.5 font-mono text-[11px] text-sky-400">
                      Gzip : {formatBytes(active.gzip_size_bytes)} (-{active.gzip_reduction_pct}%)
                    </div>
                  )}
                </div>

                <div className="studio-card p-4">
                  <div className="text-xs text-slate-400">
                    {active.model_type === 'gaussian_splat'
                      ? 'Gaussiennes'
                      : active.model_type === 'voxel'
                        ? 'Voxels'
                        : 'Points'}
                  </div>
                  <div className="mt-1.5 font-mono text-xl font-semibold text-sky-300">
                    -{active.count_reduction_pct}%
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-slate-400">
                    {formatNumber(active.original_count)} → {formatNumber(active.compressed_count)}
                  </div>
                </div>

                <div className="studio-card p-4">
                  <div className="text-xs text-slate-400">Temps de traitement</div>
                  <div className="mt-1.5 font-mono text-xl font-semibold text-slate-100">
                    {active.processing_time_ms} ms
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-slate-400">
                    Chargement : {active.original_load_time_ms ?? '—'} → {active.compressed_load_time_ms ?? '—'} ms
                  </div>
                </div>

                <div className="studio-card p-4">
                  <div className="text-xs text-slate-400">Rendu WebGL (FPS)</div>
                  <div className="mt-1.5 font-mono text-xl font-semibold text-cyan-300">
                    {active.compressed_fps ? `${active.compressed_fps} FPS` : '—'}
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-slate-400">
                    Original : {active.original_fps ? `${active.original_fps} FPS` : 'Basculer ci-dessous'}
                  </div>
                </div>
              </div>

              {/* Simple Size Bar Comparison */}
              <div className="studio-card p-5 space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Comparaison des tailles ({formatModelType(active.model_type)} · {active.method})</span>
                  <div className="flex gap-2">
                    <a href={resolveApiUrl(active.compressed_download_url)} download className="studio-btn-secondary px-2.5 py-1 text-xs">
                      <Download className="h-3.5 w-3.5" /> .PLY
                    </a>
                    {active.gzip_download_url && (
                      <a href={resolveApiUrl(active.gzip_download_url)} download className="studio-btn-secondary px-2.5 py-1 text-xs">
                        <Download className="h-3.5 w-3.5" /> .PLY.GZ
                      </a>
                    )}
                  </div>
                </div>
                {[
                  { label: 'Original (.ply)', bytes: active.original_size_bytes, color: 'bg-slate-500' },
                  { label: 'Compressé (.ply)', bytes: active.compressed_size_bytes, color: 'bg-emerald-500' },
                  ...(active.gzip_size_bytes
                    ? [{ label: 'Archive (.ply.gz)', bytes: active.gzip_size_bytes, color: 'bg-sky-500' }]
                    : []),
                ].map((row) => {
                  const pct = Math.max(
                    3,
                    Math.round((row.bytes / Math.max(active.original_size_bytes, 1)) * 100)
                  );
                  return (
                    <div key={row.label} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-300">{row.label}</span>
                        <span className="font-mono text-slate-300">{formatBytes(row.bytes)}</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-obsidian-950 overflow-hidden">
                        <div className={`h-full rounded-full ${row.color}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Interactive Before / After 3D Viewer */}
              <div className="studio-card p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-sm font-semibold text-slate-100">
                    Visualisation avant / après
                  </h2>
                  <div className="inline-flex rounded-lg border border-slate-800 bg-obsidian-950 p-1">
                    <button
                      type="button"
                      onClick={() => setViewRole('original')}
                      className={`rounded-md px-3 py-1 text-xs font-medium ${
                        viewRole === 'original'
                          ? 'bg-slate-700 text-slate-100'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Original ({formatNumber(active.original_count)})
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewRole('compressed')}
                      className={`rounded-md px-3 py-1 text-xs font-medium ${
                        viewRole === 'compressed'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Compressé ({formatNumber(active.compressed_count)})
                    </button>
                  </div>
                </div>

                {active.model_type === 'gaussian_splat' ? (
                  <GaussianSplatViewer
                    key={`${active.id}-${viewRole}`}
                    url={resolveApiUrl(
                      viewRole === 'original'
                        ? active.original_download_url
                        : active.compressed_download_url
                    )}
                    heightClass="h-[420px]"
                    label={viewRole === 'original' ? 'Original' : 'Compressé'}
                    onMetrics={(m) => handleMetrics(viewRole, m)}
                  />
                ) : (
                  <MeshVoxelPointViewer
                    key={`${active.id}-${viewRole}`}
                    preview={nonSplatPreview}
                    fileUrl={resolveApiUrl(
                      viewRole === 'original'
                        ? active.original_download_url
                        : active.compressed_download_url
                    )}
                    fileFormat="ply"
                    heightClass="h-[420px]"
                    onMetrics={(m) => handleMetrics(viewRole, m)}
                  />
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
