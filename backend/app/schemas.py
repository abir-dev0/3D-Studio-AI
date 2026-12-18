from datetime import datetime
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field


class ModelOut(BaseModel):
    id: int
    name: str
    model_type: str
    category: Optional[str] = None
    file_format: str
    file_size_bytes: int
    secondary_format: Optional[str] = None
    secondary_size_bytes: Optional[int] = None
    primitive_count: int
    voxel_resolution: Optional[int] = None
    sh_degree: Optional[int] = None
    is_compressed: bool = False
    parent_model_id: Optional[int] = None
    processing_time_ms: Optional[float] = None
    load_time_ms: Optional[float] = None
    measured_fps: Optional[float] = None
    download_url: str
    secondary_download_url: Optional[str] = None
    created_at: datetime


class VoxelRequest(BaseModel):
    category: str = Field(..., min_length=1, max_length=80)
    resolution: int = Field(24, ge=8, le=48)


class PointCloudRequest(BaseModel):
    category: str = Field(..., min_length=1, max_length=80)
    num_points: int = Field(2048, ge=256, le=8192)
    sampling_method: Literal["poisson_disk", "uniform"] = "poisson_disk"


class GenerationResponse(BaseModel):
    model: ModelOut
    preview: Dict[str, Any]
    processing_time_ms: float


class ReconstructionPhotoOut(BaseModel):
    id: int
    session_id: int
    filename: str
    width: int
    height: int
    file_size_bytes: int
    thumbnail_url: str


class MiddleburyVariantOut(BaseModel):
    id: str
    label: str
    views: int
    size_mb: int
    resolution: str
    description: str
    url: str
    cached_locally: bool = False


class MiddleburyLoadRequest(BaseModel):
    variant: Literal["templeRing", "temple", "templeSparseRing"] = "templeRing"


class ReconstructionOut(BaseModel):
    id: int
    name: str
    status: str
    photo_count: int
    min_required_photos: int
    can_export_bundle: bool
    bundle_ready: bool
    bundle_download_url: Optional[str] = None
    photos: List[ReconstructionPhotoOut] = Field(default_factory=list)
    model: Optional[ModelOut] = None
    psnr_db: Optional[float] = None
    ssim: Optional[float] = None
    created_at: datetime


class CompressRequest(BaseModel):
    model_id: int
    # Used for 3DGS .ply models
    opacity_threshold: float = Field(0.15, ge=0.0, le=0.9)
    strip_sh_rest: bool = True
    # Used for point cloud / voxel .ply models (fraction of primitives to keep)
    keep_ratio: float = Field(0.5, ge=0.1, le=0.95)
    enable_gzip: bool = True


class CompressionOut(BaseModel):
    id: int
    original_model_id: int
    compressed_model_id: int
    original_name: str
    compressed_name: str
    model_type: str
    method: str
    original_size_bytes: int
    compressed_size_bytes: int
    gzip_size_bytes: Optional[int] = None
    original_count: int
    compressed_count: int
    size_reduction_pct: float
    gzip_reduction_pct: Optional[float] = None
    count_reduction_pct: float
    processing_time_ms: float
    original_load_time_ms: Optional[float] = None
    compressed_load_time_ms: Optional[float] = None
    original_fps: Optional[float] = None
    compressed_fps: Optional[float] = None
    original_download_url: str
    compressed_download_url: str
    gzip_download_url: Optional[str] = None
    created_at: datetime


class BenchmarkRequest(BaseModel):
    role: Literal["original", "compressed"]
    load_time_ms: float = Field(..., ge=0.0)
    fps: float = Field(..., ge=0.0)
