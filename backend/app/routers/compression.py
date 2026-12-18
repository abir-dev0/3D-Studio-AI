from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import CompressionResult, ModelRecord
from app.schemas import BenchmarkRequest, CompressionOut, CompressRequest
from app.services.compression_service import compress_model

router = APIRouter(prefix="/api/compression", tags=["Compression & Evaluation"])


def _serialize_result(res: CompressionResult, orig: ModelRecord, comp: ModelRecord) -> CompressionOut:
    gzip_pct = None
    gzip_url = None
    if res.gzip_size_bytes and res.original_size_bytes > 0:
        gzip_pct = round((1.0 - res.gzip_size_bytes / res.original_size_bytes) * 100.0, 2)
        if comp.secondary_format == "ply.gz":
            gzip_url = f"/api/models/{comp.id}/download?variant=secondary"

    return CompressionOut(
        id=res.id,
        original_model_id=orig.id,
        compressed_model_id=comp.id,
        original_name=orig.name,
        compressed_name=comp.name,
        model_type=orig.model_type,
        method=res.method,
        original_size_bytes=res.original_size_bytes,
        compressed_size_bytes=res.compressed_size_bytes,
        gzip_size_bytes=res.gzip_size_bytes,
        original_count=res.original_count,
        compressed_count=res.compressed_count,
        size_reduction_pct=round(res.size_reduction_pct, 2),
        gzip_reduction_pct=gzip_pct,
        count_reduction_pct=round(res.count_reduction_pct, 2),
        processing_time_ms=round(res.processing_time_ms, 2),
        original_load_time_ms=res.original_load_time_ms,
        compressed_load_time_ms=res.compressed_load_time_ms,
        original_fps=res.original_fps,
        compressed_fps=res.compressed_fps,
        original_download_url=f"/api/models/{orig.id}/download",
        compressed_download_url=f"/api/models/{comp.id}/download",
        gzip_download_url=gzip_url,
        created_at=res.created_at,
    )


@router.post("/compress", response_model=CompressionOut)
def run_compression(payload: CompressRequest, db: Session = Depends(get_db)):
    res, orig, comp = compress_model(
        db=db,
        model_id=payload.model_id,
        opacity_threshold=payload.opacity_threshold,
        strip_sh_rest=payload.strip_sh_rest,
        keep_ratio=payload.keep_ratio,
        enable_gzip=payload.enable_gzip,
    )
    return _serialize_result(res, orig, comp)


@router.get("/results", response_model=List[CompressionOut])
def list_results(db: Session = Depends(get_db)):
    rows = db.query(CompressionResult).order_by(CompressionResult.id.desc()).all()
    out: List[CompressionOut] = []
    for r in rows:
        orig = db.query(ModelRecord).filter(ModelRecord.id == r.original_model_id).first()
        comp = db.query(ModelRecord).filter(ModelRecord.id == r.compressed_model_id).first()
        if orig and comp:
            out.append(_serialize_result(r, orig, comp))
    return out


@router.post("/results/{result_id}/benchmark", response_model=CompressionOut)
def save_benchmark(result_id: int, payload: BenchmarkRequest, db: Session = Depends(get_db)):
    res = db.query(CompressionResult).filter(CompressionResult.id == result_id).first()
    if not res:
        raise HTTPException(status_code=404, detail="Compression result not found.")
    orig = db.query(ModelRecord).filter(ModelRecord.id == res.original_model_id).first()
    comp = db.query(ModelRecord).filter(ModelRecord.id == res.compressed_model_id).first()
    if not orig or not comp:
        raise HTTPException(status_code=404, detail="Associated models missing.")

    if payload.role == "original":
        res.original_load_time_ms = round(payload.load_time_ms, 2)
        res.original_fps = round(payload.fps, 1)
        orig.load_time_ms = round(payload.load_time_ms, 2)
        orig.measured_fps = round(payload.fps, 1)
    else:
        res.compressed_load_time_ms = round(payload.load_time_ms, 2)
        res.compressed_fps = round(payload.fps, 1)
        comp.load_time_ms = round(payload.load_time_ms, 2)
        comp.measured_fps = round(payload.fps, 1)

    db.commit()
    db.refresh(res)
    return _serialize_result(res, orig, comp)
