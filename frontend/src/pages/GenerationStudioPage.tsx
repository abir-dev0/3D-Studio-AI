import React, { useEffect, useState } from 'react';
import { Box, Download, Layers, Loader2, Play, Sparkles } from 'lucide-react';
import { api, resolveApiUrl } from '../api/client';
import { MeshVoxelPointViewer } from '../components/viewers/MeshVoxelPointViewer';
import type { CategoryInfo, GeometryPreview, ModelRecord } from '../types';
import { formatBytes, formatCategory, formatModelType, formatNumber } from '../utils/format';

export const GenerationStudioPage: React.FC = () => {
  const [categories, setCategories] = useState<CategoryInfo[]>([]);
  const [models, setModels] = useState<ModelRecord[]>([]);
  const [category, setCategory] = useState('chair');
  const [mode, setMode] = useState<'voxel' | 'point_cloud'>('voxel');
  const [resolution, setResolution] = useState(24);
  const [numPoints, setNumPoints] = useState(2048);
  const [samplingMethod, setSamplingMethod] = useState<'poisson_disk' | 'uniform'>('poisson_disk');

  const [generating, setGenerating] = useState(false);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [activeModel, setActiveModel] = useState<ModelRecord | null>(null);
  const [preview, setPreview] = useState<GeometryPreview | null>(null);

  useEffect(() => {
    const init = async () => {
      try {
        const [cats, existing] = await Promise.all([
          api.getCategories(),
          api.listGeneratedModels(),
        ]);
        setCategories(cats);
        setModels(existing);
        if (existing.length > 0) {
          await selectModel(existing[0]);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erreur de chargement');
      }
    };
    init();
  }, []);

  const selectModel = async (m: ModelRecord) => {
    setLoadingPreview(true);
    setError(null);
    try {
      const prev = await api.getModelPreview(m.id);
      setActiveModel(m);
      setPreview(prev);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de charger le modèle');
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    setError(null);
    try {
      const res =
        mode === 'voxel'
          ? await api.generateVoxels({ category, resolution })
          : await api.generatePointCloud({
              category,
              num_points: numPoints,
              sampling_method: samplingMethod,
            });
      setActiveModel(res.model);
      setPreview(res.preview);
      setModels(await api.listGeneratedModels());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de génération');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-100">Génération 3D</h1>
        <p className="mt-1 text-sm text-slate-400">
          Générez une forme 3D en voxels ou en nuage de points (sous-ensemble ModelNet10).
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <form onSubmit={handleGenerate} className="studio-card p-5 space-y-5 xl:col-span-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">Catégorie</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="studio-input"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {formatCategory(c.id)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">Représentation</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMode('voxel')}
                className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium ${
                  mode === 'voxel'
                    ? 'border-sky-500/50 bg-sky-500/15 text-sky-200'
                    : 'border-slate-800 bg-obsidian-950 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Box className="h-4 w-4" />
                Voxels
              </button>
              <button
                type="button"
                onClick={() => setMode('point_cloud')}
                className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium ${
                  mode === 'point_cloud'
                    ? 'border-sky-500/50 bg-sky-500/15 text-sky-200'
                    : 'border-slate-800 bg-obsidian-950 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Sparkles className="h-4 w-4" />
                Nuage de points
              </button>
            </div>
          </div>

          {mode === 'voxel' ? (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Résolution de la grille
              </label>
              <div className="grid grid-cols-4 gap-2">
                {[16, 24, 32, 48].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setResolution(r)}
                    className={`rounded-lg border py-2 font-mono text-xs ${
                      resolution === r
                        ? 'border-sky-500/50 bg-sky-500/15 text-sky-200'
                        : 'border-slate-800 bg-obsidian-950 text-slate-400'
                    }`}
                  >
                    {r}³
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Nombre de points
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[1024, 2048, 4096].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setNumPoints(n)}
                      className={`rounded-lg border py-2 font-mono text-xs ${
                        numPoints === n
                          ? 'border-sky-500/50 bg-sky-500/15 text-sky-200'
                          : 'border-slate-800 bg-obsidian-950 text-slate-400'
                      }`}
                    >
                      {n.toLocaleString('fr-FR')}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Échantillonnage
                </label>
                <select
                  value={samplingMethod}
                  onChange={(e) => setSamplingMethod(e.target.value as 'poisson_disk' | 'uniform')}
                  className="studio-input"
                >
                  <option value="poisson_disk">Poisson-disk</option>
                  <option value="uniform">Uniforme</option>
                </select>
              </div>
            </div>
          )}

          <button type="submit" disabled={generating} className="studio-btn-primary w-full py-2.5">
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            {generating ? 'Génération…' : 'Générer'}
          </button>

          {activeModel && (
            <div className="space-y-3 border-t border-slate-800 pt-4">
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-lg border border-slate-800 bg-obsidian-950 p-2.5">
                  <div className="text-slate-500">Type</div>
                  <div className="mt-0.5 font-medium text-slate-200">
                    {formatModelType(activeModel.model_type)}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-obsidian-950 p-2.5">
                  <div className="text-slate-500">Taille</div>
                  <div className="mt-0.5 font-mono text-slate-200">
                    {formatBytes(activeModel.file_size_bytes)}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-obsidian-950 p-2.5">
                  <div className="text-slate-500">
                    {activeModel.model_type === 'voxel' ? 'Voxels' : 'Points'}
                  </div>
                  <div className="mt-0.5 font-mono text-sky-300">
                    {formatNumber(activeModel.primitive_count)}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-obsidian-950 p-2.5">
                  <div className="text-slate-500">Temps</div>
                  <div className="mt-0.5 font-mono text-emerald-300">
                    {activeModel.processing_time_ms ? `${activeModel.processing_time_ms} ms` : '—'}
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                <a
                  href={resolveApiUrl(activeModel.download_url)}
                  download
                  className="studio-btn-secondary flex-1 text-xs"
                >
                  <Download className="h-3.5 w-3.5" />
                  .PLY
                </a>
                {activeModel.secondary_download_url && activeModel.secondary_format && (
                  <a
                    href={resolveApiUrl(activeModel.secondary_download_url)}
                    download
                    className="studio-btn-secondary flex-1 text-xs"
                  >
                    <Download className="h-3.5 w-3.5" />
                    .{activeModel.secondary_format.toUpperCase()}
                  </a>
                )}
              </div>
            </div>
          )}
        </form>

        <div className="xl:col-span-8 space-y-5">
          {preview ? (
            <MeshVoxelPointViewer preview={preview} heightClass="h-[500px]" />
          ) : (
            <div className="studio-card flex h-[500px] flex-col items-center justify-center p-8 text-center">
              {loadingPreview ? (
                <Loader2 className="h-7 w-7 animate-spin text-sky-400" />
              ) : (
                <>
                  <Layers className="h-9 w-9 text-slate-600" />
                  <p className="mt-3 text-sm text-slate-400">
                    Choisissez une forme et cliquez sur <strong>Générer</strong>.
                  </p>
                </>
              )}
            </div>
          )}

          {models.length > 0 && (
            <div className="studio-card p-5">
              <h2 className="mb-3 text-sm font-semibold text-slate-100">
                Modèles générés ({models.length})
              </h2>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {models.slice(0, 6).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => selectModel(m)}
                    className={`rounded-lg border p-3 text-left transition-colors ${
                      activeModel?.id === m.id
                        ? 'border-sky-500/50 bg-sky-500/10'
                        : 'border-slate-800 bg-obsidian-950/70 hover:border-slate-700'
                    }`}
                  >
                    <div className="truncate text-xs font-medium text-slate-200">{m.name}</div>
                    <div className="mt-1 flex justify-between font-mono text-[11px] text-slate-500">
                      <span>{formatNumber(m.primitive_count)}</span>
                      <span>{formatBytes(m.file_size_bytes)}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
