from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String
from sqlalchemy.orm import relationship

from app.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class ModelRecord(Base):
    """Stores generated (voxel, point_cloud), reconstructed (gaussian_splat), and compressed 3D models."""

    __tablename__ = "models"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    model_type = Column(String(40), nullable=False)  # voxel | point_cloud | gaussian_splat
    category = Column(String(80), nullable=True)
    file_format = Column(String(20), nullable=False, default="ply")
    file_path = Column(String(500), nullable=False)
    secondary_file_path = Column(String(500), nullable=True)  # .obj or .ply.gz
    secondary_format = Column(String(20), nullable=True)
    file_size_bytes = Column(Integer, nullable=False, default=0)
    secondary_size_bytes = Column(Integer, nullable=True)
    primitive_count = Column(Integer, nullable=False, default=0)  # voxels, points, or Gaussians
    voxel_resolution = Column(Integer, nullable=True)
    sh_degree = Column(Integer, nullable=True)
    is_compressed = Column(Boolean, default=False)
    parent_model_id = Column(Integer, ForeignKey("models.id", ondelete="SET NULL"), nullable=True)
    processing_time_ms = Column(Float, nullable=True)
    load_time_ms = Column(Float, nullable=True)
    measured_fps = Column(Float, nullable=True)
    created_at = Column(DateTime, default=utcnow, nullable=False)


class ReconstructionSession(Base):
    """Minimal storage for a multi-photo reconstruction workflow (upload -> Kaggle ZIP -> PLY import)."""

    __tablename__ = "reconstructions"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    status = Column(String(40), nullable=False, default="uploading")  # uploading | bundle_ready | completed
    bundle_path = Column(String(500), nullable=True)
    model_id = Column(Integer, ForeignKey("models.id", ondelete="SET NULL"), nullable=True)
    psnr_db = Column(Float, nullable=True)
    ssim = Column(Float, nullable=True)
    created_at = Column(DateTime, default=utcnow, nullable=False)

    photos = relationship("ReconstructionPhoto", back_populates="session", cascade="all, delete-orphan")


class ReconstructionPhoto(Base):
    __tablename__ = "reconstruction_photos"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(Integer, ForeignKey("reconstructions.id", ondelete="CASCADE"), nullable=False, index=True)
    filename = Column(String(255), nullable=False)
    stored_path = Column(String(500), nullable=False)
    width = Column(Integer, nullable=False)
    height = Column(Integer, nullable=False)
    file_size_bytes = Column(Integer, nullable=False)

    session = relationship("ReconstructionSession", back_populates="photos")


class CompressionResult(Base):
    """Stores measurable before/after compression metrics and measured rendering performance."""

    __tablename__ = "compression_results"

    id = Column(Integer, primary_key=True, index=True)
    original_model_id = Column(Integer, ForeignKey("models.id", ondelete="CASCADE"), nullable=False)
    compressed_model_id = Column(Integer, ForeignKey("models.id", ondelete="CASCADE"), nullable=False)
    method = Column(String(80), nullable=False)
    original_size_bytes = Column(Integer, nullable=False)
    compressed_size_bytes = Column(Integer, nullable=False)
    gzip_size_bytes = Column(Integer, nullable=True)
    original_count = Column(Integer, nullable=False)
    compressed_count = Column(Integer, nullable=False)
    size_reduction_pct = Column(Float, nullable=False)
    count_reduction_pct = Column(Float, nullable=False)
    processing_time_ms = Column(Float, nullable=False)
    original_load_time_ms = Column(Float, nullable=True)
    compressed_load_time_ms = Column(Float, nullable=True)
    original_fps = Column(Float, nullable=True)
    compressed_fps = Column(Float, nullable=True)
    created_at = Column(DateTime, default=utcnow, nullable=False)
