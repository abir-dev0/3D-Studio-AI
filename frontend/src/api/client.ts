import type {
  CategoryInfo,
  CompressionResult,
  GenerationResponse,
  GeometryPreview,
  MiddleburyVariant,
  ModelRecord,
  ReconstructionSession,
} from '../types';

export const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '';

export function resolveApiUrl(path: string): string {
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${API_BASE}${path}`;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(resolveApiUrl(path), init);
  if (!res.ok) {
    let detail = `Erreur (${res.status})`;
    try {
      const body = await res.json();
      if (typeof body?.detail === 'string') detail = body.detail;
    } catch {
      const text = await res.text();
      if (text) detail = text;
    }
    throw new Error(detail);
  }
  return (await res.json()) as T;
}

export const api = {
  getHealth: () => request<{ status: string; service: string }>('/api/health'),

  // 3D Generation
  getCategories: () => request<CategoryInfo[]>('/api/generation/categories'),
  listGeneratedModels: () => request<ModelRecord[]>('/api/generation/models'),
  generateVoxels: (payload: { category: string; resolution: number }) =>
    request<GenerationResponse>('/api/generation/voxels', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  generatePointCloud: (payload: {
    category: string;
    num_points: number;
    sampling_method: 'poisson_disk' | 'uniform';
  }) =>
    request<GenerationResponse>('/api/generation/point-cloud', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  // Models
  listModels: () => request<ModelRecord[]>('/api/models'),
  getModelPreview: (id: number) => request<GeometryPreview>(`/api/models/${id}/preview`),

  // 3D Reconstruction (Middlebury Temple)
  getMiddleburyVariants: () =>
    request<MiddleburyVariant[]>('/api/reconstruction/middlebury/variants'),
  loadMiddleburyVariant: (variant: 'templeRing' | 'temple' | 'templeSparseRing') =>
    request<ReconstructionSession>('/api/reconstruction/middlebury/load', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ variant }),
    }),
  listReconstructions: () => request<ReconstructionSession[]>('/api/reconstruction/sessions'),
  uploadPhotos: (params: { files: File[]; sessionId?: number; name?: string }) => {
    const fd = new FormData();
    params.files.forEach((f) => fd.append('files', f));
    if (params.sessionId !== undefined) fd.append('session_id', String(params.sessionId));
    if (params.name) fd.append('name', params.name);
    return request<{ session: ReconstructionSession; rejected: string[] }>(
      '/api/reconstruction/upload',
      { method: 'POST', body: fd }
    );
  },
  deletePhoto: (sessionId: number, photoId: number) =>
    request<ReconstructionSession>(`/api/reconstruction/${sessionId}/photos/${photoId}`, {
      method: 'DELETE',
    }),
  exportKaggleZip: (sessionId: number) =>
    request<ReconstructionSession>(`/api/reconstruction/${sessionId}/export-zip`, {
      method: 'POST',
    }),
  importResult: (sessionId: number, plyFile: File, metricsFile?: File | null) => {
    const fd = new FormData();
    fd.append('ply_file', plyFile);
    if (metricsFile) fd.append('metrics_file', metricsFile);
    return request<ReconstructionSession>(`/api/reconstruction/${sessionId}/import-result`, {
      method: 'POST',
      body: fd,
    });
  },

  // Compression & Evaluation
  compressModel: (payload: {
    model_id: number;
    opacity_threshold: number;
    strip_sh_rest: boolean;
    keep_ratio: number;
    enable_gzip: boolean;
  }) =>
    request<CompressionResult>('/api/compression/compress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  listCompressionResults: () => request<CompressionResult[]>('/api/compression/results'),
  saveBenchmark: (
    resultId: number,
    payload: { role: 'original' | 'compressed'; load_time_ms: number; fps: number }
  ) =>
    request<CompressionResult>(`/api/compression/results/${resultId}/benchmark`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
};
