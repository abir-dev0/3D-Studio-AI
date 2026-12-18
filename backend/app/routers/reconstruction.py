from pathlib import Path
from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.config import MIN_RECONSTRUCTION_IMAGES
from app.database import get_db
from app.models import ModelRecord, ReconstructionPhoto, ReconstructionSession
from app.routers.generation import to_model_out
from app.schemas import (
    MiddleburyLoadRequest,
    MiddleburyVariantOut,
    ReconstructionOut,
    ReconstructionPhotoOut,
)
from app.services.reconstruction_service import (
    build_kaggle_bundle,
    import_3dgs_result,
    list_middlebury_variants,
    load_middlebury_temple,
    remove_photo,
    upload_photos,
)

router = APIRouter(prefix="/api/reconstruction", tags=["3D Reconstruction"])


def _serialize_session(db: Session, s: ReconstructionSession) -> ReconstructionOut:
    photos = sorted(s.photos, key=lambda p: p.id)
    bundle_ready = bool(s.bundle_path and Path(s.bundle_path).exists())
    model_rec = db.query(ModelRecord).filter(ModelRecord.id == s.model_id).first() if s.model_id else None

    return ReconstructionOut(
        id=s.id,
        name=s.name,
        status=s.status,
        photo_count=len(photos),
        min_required_photos=MIN_RECONSTRUCTION_IMAGES,
        can_export_bundle=len(photos) >= MIN_RECONSTRUCTION_IMAGES,
        bundle_ready=bundle_ready,
        bundle_download_url=f"/api/reconstruction/{s.id}/download-zip" if bundle_ready else None,
        photos=[
            ReconstructionPhotoOut(
                id=p.id,
                session_id=p.session_id,
                filename=p.filename,
                width=p.width,
                height=p.height,
                file_size_bytes=p.file_size_bytes,
                thumbnail_url=f"/api/reconstruction/{s.id}/photos/{p.id}",
            )
            for p in photos
        ],
        model=to_model_out(model_rec) if model_rec else None,
        psnr_db=s.psnr_db,
        ssim=s.ssim,
        created_at=s.created_at,
    )


@router.get("/middlebury/variants", response_model=List[MiddleburyVariantOut])
def get_middlebury_variants():
    return list_middlebury_variants()


@router.post("/middlebury/load", response_model=ReconstructionOut)
def load_middlebury_dataset(req: MiddleburyLoadRequest, db: Session = Depends(get_db)):
    session = load_middlebury_temple(db, req.variant)
    return _serialize_session(db, session)


@router.get("/sessions", response_model=List[ReconstructionOut])
def list_sessions(db: Session = Depends(get_db)):
    rows = db.query(ReconstructionSession).order_by(ReconstructionSession.id.desc()).all()
    return [_serialize_session(db, s) for s in rows]


@router.get("/{session_id}", response_model=ReconstructionOut)
def get_session(session_id: int, db: Session = Depends(get_db)):
    s = db.query(ReconstructionSession).filter(ReconstructionSession.id == session_id).first()
    if not s:
        raise HTTPException(status_code=404, detail="Reconstruction session not found.")
    return _serialize_session(db, s)


@router.post("/upload")
async def upload_reconstruction_photos(
    files: List[UploadFile] = File(...),
    session_id: Optional[int] = Form(None),
    name: Optional[str] = Form(None),
    db: Session = Depends(get_db),
):
    session, rejected = await upload_photos(db, files, session_id=session_id, name=name)
    return {"session": _serialize_session(db, session), "rejected": rejected}


@router.get("/{session_id}/photos/{photo_id}")
def get_photo(session_id: int, photo_id: int, db: Session = Depends(get_db)):
    photo = (
        db.query(ReconstructionPhoto)
        .filter(ReconstructionPhoto.id == photo_id, ReconstructionPhoto.session_id == session_id)
        .first()
    )
    if not photo or not Path(photo.stored_path).exists():
        raise HTTPException(status_code=404, detail="Photo not found.")
    return FileResponse(photo.stored_path, filename=photo.filename)


@router.delete("/{session_id}/photos/{photo_id}", response_model=ReconstructionOut)
def delete_photo(session_id: int, photo_id: int, db: Session = Depends(get_db)):
    session = remove_photo(db, session_id, photo_id)
    return _serialize_session(db, session)


@router.post("/{session_id}/export-zip", response_model=ReconstructionOut)
def prepare_zip(session_id: int, db: Session = Depends(get_db)):
    build_kaggle_bundle(db, session_id)
    session = db.query(ReconstructionSession).filter(ReconstructionSession.id == session_id).first()
    return _serialize_session(db, session)


@router.get("/{session_id}/download-zip")
def download_zip(session_id: int, db: Session = Depends(get_db)):
    session = db.query(ReconstructionSession).filter(ReconstructionSession.id == session_id).first()
    if not session or not session.bundle_path or not Path(session.bundle_path).exists():
        raise HTTPException(status_code=404, detail="Dataset ZIP has not been exported yet.")
    bundle = Path(session.bundle_path)
    return FileResponse(bundle, media_type="application/zip", filename=bundle.name)


@router.post("/{session_id}/import-result", response_model=ReconstructionOut)
async def import_result(
    session_id: int,
    ply_file: UploadFile = File(...),
    metrics_file: Optional[UploadFile] = File(None),
    db: Session = Depends(get_db),
):
    session, _ = await import_3dgs_result(db, session_id, ply_file, metrics_file)
    return _serialize_session(db, session)
