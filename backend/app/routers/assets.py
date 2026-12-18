from pathlib import Path
from typing import Any, Dict, List

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import ModelRecord
from app.routers.generation import to_model_out
from app.schemas import ModelOut
from app.services.generation_service import load_model_preview

router = APIRouter(prefix="/api/models", tags=["Models"])


@router.get("", response_model=List[ModelOut])
def list_models(include_compressed: bool = Query(False), db: Session = Depends(get_db)):
    q = db.query(ModelRecord)
    if not include_compressed:
        q = q.filter(ModelRecord.is_compressed == False)  # noqa: E712
    return [to_model_out(m) for m in q.order_by(ModelRecord.id.desc()).all()]


@router.get("/{model_id}/preview")
def get_preview(model_id: int, db: Session = Depends(get_db)) -> Dict[str, Any]:
    record = db.query(ModelRecord).filter(ModelRecord.id == model_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Model not found.")
    try:
        return load_model_preview(record)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/{model_id}/download")
def download_model(
    model_id: int,
    variant: str = Query("primary", pattern="^(primary|secondary)$"),
    db: Session = Depends(get_db),
):
    record = db.query(ModelRecord).filter(ModelRecord.id == model_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Model not found.")

    path_str = record.secondary_file_path if variant == "secondary" else record.file_path
    if not path_str or not Path(path_str).exists():
        raise HTTPException(status_code=404, detail="Requested model file not found.")

    path = Path(path_str)
    media_type = "application/gzip" if path.suffix.lower() == ".gz" else "application/octet-stream"
    return FileResponse(path, media_type=media_type, filename=path.name)
