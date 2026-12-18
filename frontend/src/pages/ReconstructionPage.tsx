import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  CloudUpload,
  Database,
  Download,
  ExternalLink,
  Images,
  Loader2,
  Package,
} from 'lucide-react';
import { api, resolveApiUrl } from '../api/client';
import { StatusBadge } from '../components/ui/StatusBadge';
import { GaussianSplatViewer } from '../components/viewers/GaussianSplatViewer';
import type { MiddleburyVariant, ReconstructionSession } from '../types';
import { formatBytes, formatNumber } from '../utils/format';

export const ReconstructionPage: React.FC = () => {
  const [variants, setVariants] = useState<MiddleburyVariant[]>([]);
  const [selectedVariant, setSelectedVariant] =
    useState<'templeRing' | 'temple' | 'templeSparseRing'>('templeRing');
  const [sessions, setSessions] = useState<ReconstructionSession[]>([]);
  const [active, setActive] = useState<ReconstructionSession | null>(null);
  const [showAllViews, setShowAllViews] = useState(false);

  const [loadingDataset, setLoadingDataset] = useState(false);
  const [importing, setImporting] = useState(false);
  const [plyFile, setPlyFile] = useState<File | null>(null);
  const [metricsFile, setMetricsFile] = useState<File | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadInitial = async (selectId?: number) => {
    const [variantList, sessionList] = await Promise.all([
      api.getMiddleburyVariants(),
      api.listReconstructions(),
    ]);
    setVariants(variantList);
    setSessions(sessionList);
    const target =
      (selectId ? sessionList.find((s) => s.id === selectId) : null) ??
      (active ? sessionList.find((s) => s.id === active.id) : null) ??
      sessionList[0] ??
      null;
    setActive(target);
  };

  useEffect(() => {
    loadInitial().catch((err) =>
      setError(err instanceof Error ? err.message : 'Erreur de chargement')
    );
  }, []);

  const handleLoadMiddlebury = async () => {
    setLoadingDataset(true);
    setError(null);
    setNotice(null);
    setShowAllViews(false);
    try {
      const session = await api.loadMiddleburyVariant(selectedVariant);
      await loadInitial(session.id);
      setNotice(
        `Dataset ${session.name} chargé (${session.photo_count} vues 640×480). Exécutez maintenant kaggle/reconstruction_3dgs.ipynb sur Kaggle GPU puis importez le fichier .ply.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de charger le dataset Middlebury');
    } finally {
      setLoadingDataset(false);
    }
  };

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!active || !plyFile) return;
    setImporting(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await api.importResult(active.id, plyFile, metricsFile);
      setPlyFile(null);
      setMetricsFile(null);
      setActive(updated);
      setSessions((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      setNotice('Scène 3D Gaussian Splatting importée et validée.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fichier .ply invalide');
    } finally {
      setImporting(false);
    }
  };

  const visiblePhotos = active
    ? showAllViews
      ? active.photos
      : active.photos.slice(0, 20)
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-100">
          Reconstruction 3D — Dataset Middlebury Temple
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Reconstruction du Temple des Dioscures (Agrigente, 640×480) par COLMAP et 3D Gaussian Splatting sur Kaggle GPU.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="flex items-start gap-2.5 rounded-lg border border-sky-500/30 bg-sky-500/10 px-4 py-3 text-sm text-sky-200">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Middlebury Temple Selector + Sessions */}
        <div className="space-y-5 xl:col-span-4">
          <div className="studio-card p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <Database className="h-4 w-4 text-emerald-400" />
              Choisir la variante Middlebury Temple
            </div>

            <div className="space-y-2">
              {variants.map((v) => {
                const isSelected = selectedVariant === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedVariant(v.id)}
                    className={`w-full rounded-lg border p-3 text-left transition-colors ${
                      isSelected
                        ? 'border-emerald-500/60 bg-emerald-500/10'
                        : 'border-slate-800 bg-obsidian-950/70 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-slate-100">{v.label}</span>
                      <span className="font-mono text-[11px] text-sky-300">
                        {v.views} vues · {v.size_mb} Mo
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">{v.description}</p>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleLoadMiddlebury}
              disabled={loadingDataset}
              className="studio-btn-primary w-full"
            >
              {loadingDataset ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              {loadingDataset ? 'Téléchargement et préparation…' : 'Charger le dataset Temple'}
            </button>
          </div>

          <div className="studio-card p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-100">
              Sessions ({sessions.length})
            </h2>
            {sessions.length === 0 ? (
              <p className="py-5 text-center text-xs text-slate-500">
                Chargez une variante Middlebury Temple ci-dessus pour démarrer.
              </p>
            ) : (
              <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {sessions.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setActive(s);
                      setShowAllViews(false);
                      setError(null);
                      setNotice(null);
                    }}
                    className={`w-full rounded-lg border p-3 text-left transition-colors ${
                      active?.id === s.id
                        ? 'border-sky-500/50 bg-sky-500/10'
                        : 'border-slate-800 bg-obsidian-950/70 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium text-slate-200">{s.name}</span>
                      <StatusBadge status={s.status} />
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-slate-500">
                      {s.photo_count} vue(s) · 640×480
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Views preview, Kaggle step, Import & Viewer */}
        <div className="space-y-5 xl:col-span-8">
          {!active ? (
            <div className="studio-card flex h-80 flex-col items-center justify-center p-8 text-center">
              <Images className="h-8 w-8 text-slate-600" />
              <p className="mt-3 text-sm text-slate-400">
                Sélectionnez <strong className="text-slate-200">TempleRing (47 vues)</strong>,{' '}
                <strong className="text-slate-200">Temple (312 vues)</strong> ou{' '}
                <strong className="text-slate-200">TempleSparseRing (16 vues)</strong> à gauche pour charger les vues officielles.
              </p>
            </div>
          ) : (
            <>
              {/* 1. Dataset views */}
              <div className="studio-card p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-100">
                      1. Vues du dataset — {active.name} ({active.photo_count} images)
                    </h2>
                    <p className="text-xs text-slate-400">
                      Reproduction en plâtre du Temple des Dioscures (Agrigente) · Résolution 640×480.
                    </p>
                  </div>
                  {active.photos.length > 20 && (
                    <button
                      type="button"
                      onClick={() => setShowAllViews((v) => !v)}
                      className="studio-btn-secondary text-xs"
                    >
                      {showAllViews
                        ? 'Réduire l’aperçu'
                        : `Afficher les ${active.photos.length} vues`}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5">
                  {visiblePhotos.map((p) => (
                    <div
                      key={p.id}
                      className="overflow-hidden rounded-lg border border-slate-800 bg-obsidian-950"
                    >
                      <img
                        src={resolveApiUrl(p.thumbnail_url)}
                        alt={p.filename}
                        className="h-24 w-full object-cover"
                        loading="lazy"
                      />
                      <div className="truncate px-2 py-1 font-mono text-[10px] text-slate-400">
                        {p.filename}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 2. Kaggle COLMAP + 3DGS & 3. Import PLY */}
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <div className="studio-card p-5 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                    <Package className="h-4 w-4 text-amber-400" />
                    2. Reconstruction sur Kaggle GPU (COLMAP + 3DGS)
                  </div>
                  <p className="text-xs leading-relaxed text-slate-400">
                    Ouvrez le notebook{' '}
                    <code className="font-mono text-sky-300">kaggle/reconstruction_3dgs.ipynb</code>{' '}
                    avec le GPU T4 et Internet activés : il télécharge automatiquement Middlebury Temple, exécute COLMAP puis entraîne 3D Gaussian Splatting.
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {active.bundle_ready && active.bundle_download_url && (
                      <a
                        href={resolveApiUrl(active.bundle_download_url)}
                        download
                        className="studio-btn-secondary text-xs"
                      >
                        <Download className="h-4 w-4" />
                        Archive ZIP locale
                      </a>
                    )}
                    <a
                      href="https://www.kaggle.com/code"
                      target="_blank"
                      rel="noreferrer"
                      className="studio-btn-primary text-xs"
                    >
                      <ExternalLink className="h-4 w-4" />
                      Ouvrir Kaggle
                    </a>
                  </div>
                </div>

                <form onSubmit={handleImport} className="studio-card p-5 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                    <CloudUpload className="h-4 w-4 text-emerald-400" />
                    3. Importer le résultat 3DGS (.ply)
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">
                      point_cloud_web.ply ou point_cloud.ply *
                    </label>
                    <input
                      type="file"
                      accept=".ply"
                      onChange={(e) => setPlyFile(e.target.files?.[0] ?? null)}
                      className="block w-full text-xs text-slate-400 file:mr-3 file:rounded-md file:border file:border-slate-700 file:bg-obsidian-800 file:px-3 file:py-1.5 file:text-xs file:text-slate-200"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">
                      metrics.json (optionnel)
                    </label>
                    <input
                      type="file"
                      accept=".json,application/json"
                      onChange={(e) => setMetricsFile(e.target.files?.[0] ?? null)}
                      className="block w-full text-xs text-slate-400 file:mr-3 file:rounded-md file:border file:border-slate-700 file:bg-obsidian-800 file:px-3 file:py-1.5 file:text-xs file:text-slate-200"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={!plyFile || importing}
                    className="studio-btn-primary w-full text-xs"
                  >
                    {importing ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <CloudUpload className="h-4 w-4" />
                    )}
                    Importer et visualiser en 3D
                  </button>
                </form>
              </div>

              {/* 4. Reconstructed 3DGS Viewer */}
              {active.model && (
                <div className="studio-card p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-semibold text-slate-100">
                        4. Scène 3D reconstruite — {active.name}
                      </h2>
                      <p className="font-mono text-xs text-slate-400">
                        {formatNumber(active.model.primitive_count)} Gaussiennes ·{' '}
                        {formatBytes(active.model.file_size_bytes)}
                        {active.psnr_db ? ` · PSNR ${active.psnr_db.toFixed(2)} dB` : ''}
                        {active.ssim ? ` · SSIM ${active.ssim.toFixed(3)}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <a
                        href={resolveApiUrl(active.model.download_url)}
                        download
                        className="studio-btn-secondary text-xs"
                      >
                        <Download className="h-3.5 w-3.5" />
                        .PLY
                      </a>
                      <Link
                        to={`/compression?modelId=${active.model.id}`}
                        className="studio-btn-primary text-xs"
                      >
                        Compresser et évaluer
                      </Link>
                    </div>
                  </div>

                  <GaussianSplatViewer
                    url={resolveApiUrl(active.model.download_url)}
                    heightClass="h-[460px]"
                    label={active.model.name}
                  />
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
