export interface ModelRecord {
  id: number;
  name: string;
  model_type: 'voxel' | 'point_cloud' | 'gaussian_splat' | string;
  category?: string | null;
  file_format: string;
  file_size_bytes: number;
  secondary_format?: string | null;
  secondary_size_bytes?: number | null;
  primitive_count: number;
  voxel_resolution?: number | null;
  sh_degree?: number | null;
  is_compressed: boolean;
  parent_model_id?: number | null;
  processing_time_ms?: number | null;
  load_time_ms?: number | null;
  measured_fps?: number | null;
  download_url: string;
  secondary_download_url?: string | null;
  created_at: string;
}

export interface CategoryInfo {
  id: string;
  label: string;
  source: string;
  file: string;
}

export interface VoxelPreview {
  type: 'voxel';
  voxel_size: number;
  resolution: number;
  occupied_voxels: number;
  centers: [number, number, number][];
  colors: [number, number, number][];
}

export interface PointCloudPreview {
  type: 'point_cloud';
  point_count: number;
  points: [number, number, number][];
  colors: [number, number, number][];
}

export type GeometryPreview = VoxelPreview | PointCloudPreview;

export interface GenerationResponse {
  model: ModelRecord;
  preview: GeometryPreview;
  processing_time_ms: number;
}

export interface ReconstructionPhoto {
  id: number;
  session_id: number;
  filename: string;
  width: number;
  height: number;
  file_size_bytes: number;
  thumbnail_url: string;
}

export interface MiddleburyVariant {
  id: 'templeRing' | 'temple' | 'templeSparseRing';
  label: string;
  views: number;
  size_mb: number;
  resolution: string;
  description: string;
  url: string;
  cached_locally: boolean;
}

export interface ReconstructionSession {
  id: number;
  name: string;
  status: 'uploading' | 'bundle_ready' | 'completed' | string;
  photo_count: number;
  min_required_photos: number;
  can_export_bundle: boolean;
  bundle_ready: boolean;
  bundle_download_url?: string | null;
  photos: ReconstructionPhoto[];
  model?: ModelRecord | null;
  psnr_db?: number | null;
  ssim?: number | null;
  created_at: string;
}

export interface CompressionResult {
  id: number;
  original_model_id: number;
  compressed_model_id: number;
  original_name: string;
  compressed_name: string;
  model_type: string;
  method: string;
  original_size_bytes: number;
  compressed_size_bytes: number;
  gzip_size_bytes?: number | null;
  original_count: number;
  compressed_count: number;
  size_reduction_pct: number;
  gzip_reduction_pct?: number | null;
  count_reduction_pct: number;
  processing_time_ms: number;
  original_load_time_ms?: number | null;
  compressed_load_time_ms?: number | null;
  original_fps?: number | null;
  compressed_fps?: number | null;
  original_download_url: string;
  compressed_download_url: string;
  gzip_download_url?: string | null;
  created_at: string;
}
