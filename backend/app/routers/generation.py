from typing import Dict, List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import ModelRecord
from app.schemas import GenerationResponse, ModelOut, PointCloudRequest, VoxelRequest
from app.services.generation_service import generate_point_cloud, generate_voxels
from app.services.mesh_catalog import list_available_categories

router = APIRouter(prefix="/api/generation", tags=["3D Generation"])


def to_model_out(m: ModelRecord) -> ModelOut:
    return ModelOut(
        id=m.id,
        name=m.name,
        model_type=m.model_type,
        category=m.category,
        file_format=m.file_format,
        file_size_bytes=m.file_size_bytes,
        secondary_format=m.secondary_format,
        secondary_size_bytes=m.secondary_size_bytes,
        primitive_count=m.primitive_count,
        voxel_resolution=m.voxel_resolution,
        sh_degree=m.sh_degree,
        is_compressed=bool(m.is_compressed),
        parent_model_id=m.parent_model_id,
        processing_time_ms=m.processing_time_ms,
        load_time_ms=m.load_time_ms,
        measured_fps=m.measured_fps,
        download_url=f"/api/models/{m.id}/download",
        secondary_download_url=(
            f"/api/models/{m.id}/download?variant=secondary" if m.secondary_file_path else None
        ),
        created_at=m.created_at,
    )


@router.get("/categories")
def get_categories() -> List[Dict[str, str]]:
    return list_available_categories()


@router.post("/voxels", response_model=GenerationResponse)
def create_voxels(payload: VoxelRequest, db: Session = Depends(get_db)):
    try:
        record, preview, elapsed_ms = generate_voxels(db, payload.category, payload.resolution)
    except (FileNotFoundError, ValueError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return GenerationResponse(model=to_model_out(record), preview=preview, processing_time_ms=elapsed_ms)


@router.post("/point-cloud", response_model=GenerationResponse)
def create_point_cloud(payload: PointCloudRequest, db: Session = Depends(get_db)):
    try:
        record, preview, elapsed_ms = generate_point_cloud(
            db, payload.category, payload.num_points, payload.sampling_method
        )
    except (FileNotFoundError, ValueError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return GenerationResponse(model=to_model_out(record), preview=preview, processing_time_ms=elapsed_ms)


@router.get("/models", response_model=List[ModelOut])
def list_generated_models(db: Session = Depends(get_db)):
    rows = (
        db.query(ModelRecord)
        .filter(ModelRecord.model_type.in_(["voxel", "point_cloud"]), ModelRecord.is_compressed == False)  # noqa: E712
        .order_by(ModelRecord.id.desc())
        .all()
    )
    return [to_model_out(m) for m in rows]
