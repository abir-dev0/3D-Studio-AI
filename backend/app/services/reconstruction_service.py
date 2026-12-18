"""Minimal multi-photo reconstruction workflow: upload -> Kaggle ZIP export -> 3DGS PLY import."""

import json
import shutil
import time
import urllib.request
import uuid
import zipfile
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from fastapi import HTTPException, UploadFile
from PIL import Image, UnidentifiedImageError
from plyfile import PlyData
from sqlalchemy.orm import Session

from app.config import (
    ALLOWED_IMAGE_EXTENSIONS,
    MAX_IMAGE_SIZE_BYTES,
    MAX_MODEL_SIZE_BYTES,
    MIDDLEBURY_DIR,
    MIDDLEBURY_TEMPLE_VARIANTS,
    MIN_RECONSTRUCTION_IMAGES,
    RECONSTRUCTIONS_DIR,
)
from app.models import ModelRecord, ReconstructionPhoto, ReconstructionSession

REQUIRED_3DGS_FIELDS = {
    "x", "y", "z", "opacity", "scale_0", "scale_1", "scale_2", "rot_0", "rot_1", "rot_2", "rot_3"
}


def _session_dir(session_id: int) -> Path:
    d = RECONSTRUCTIONS_DIR / f"session_{session_id}"
    (d / "images").mkdir(parents=True, exist_ok=True)
    (d / "models").mkdir(parents=True, exist_ok=True)
    return d


def inspect_3dgs_ply(ply_path: Path) -> Dict[str, Any]:
    t0 = time.perf_counter()
    try:
        ply = PlyData.read(str(ply_path))
    except Exception as exc:
        raise ValueError(f"Invalid PLY file: {exc}") from exc

    if "vertex" not in ply:
        raise ValueError("PLY file does not contain a 'vertex' element.")

    vertex = ply["vertex"]
    prop_names = {p.name for p in vertex.properties}
    if vertex.count == 0:
        raise ValueError("PLY file contains zero Gaussians.")

    if not REQUIRED_3DGS_FIELDS.issubset(prop_names):
        raise ValueError(
            "Uploaded PLY is not a valid 3D Gaussian Splatting model "
            "(missing x, y, z, opacity, scale_0..2, rot_0..3)."
        )

    n_rest = sum(1 for name in prop_names if name.startswith("f_rest_"))
    sh_degree = 3 if n_rest >= 45 else 2 if n_rest >= 24 else 1 if n_rest >= 9 else 0
    parse_ms = round((time.perf_counter() - t0) * 1000.0, 2)

    return {
        "gaussian_count": int(vertex.count),
        "sh_degree": sh_degree,
        "file_size_bytes": ply_path.stat().st_size,
        "load_time_ms": parse_ms,
    }


async def upload_photos(
    db: Session,
    files: List[UploadFile],
    session_id: Optional[int] = None,
    name: Optional[str] = None,
) -> Tuple[ReconstructionSession, List[str]]:
    if not files:
        raise HTTPException(status_code=400, detail="No image files provided.")

    session = (
        db.query(ReconstructionSession).filter(ReconstructionSession.id == session_id).first()
        if session_id is not None
        else None
    )
    if session_id is not None and session is None:
        raise HTTPException(status_code=404, detail=f"Reconstruction session {session_id} not found.")

    if session is None:
        session = ReconstructionSession(name=(name or "Ma scène 3D").strip(), status="uploading")
        db.add(session)
        db.flush()

    images_dir = _session_dir(session.id) / "images"
    rejected: List[str] = []
    saved_count = 0

    for upload in files:
        orig_name = Path(upload.filename or "photo.jpg").name
        ext = Path(orig_name).suffix.lower()
        if ext not in ALLOWED_IMAGE_EXTENSIONS:
            rejected.append(f"{orig_name}: format non supporté (JPG/PNG uniquement).")
            continue

        content = await upload.read()
        if not content or len(content) > MAX_IMAGE_SIZE_BYTES:
            rejected.append(f"{orig_name}: taille invalide (max 25 Mo).")
            continue

        dest = images_dir / f"{uuid.uuid4().hex[:8]}_{orig_name}"
        dest.write_bytes(content)

        try:
            with Image.open(dest) as im:
                im.verify()
            with Image.open(dest) as im:
                width, height = im.size
        except (UnidentifiedImageError, Exception):
            dest.unlink(missing_ok=True)
            rejected.append(f"{orig_name}: image corrompue.")
            continue

        db.add(
            ReconstructionPhoto(
                session_id=session.id,
                filename=orig_name,
                stored_path=str(dest),
                width=int(width),
                height=int(height),
                file_size_bytes=len(content),
            )
        )
        saved_count += 1

    if saved_count == 0 and rejected:
        db.rollback()
        raise HTTPException(status_code=400, detail="; ".join(rejected))

    db.commit()
    db.refresh(session)
    return session, rejected


def remove_photo(db: Session, session_id: int, photo_id: int) -> ReconstructionSession:
    session = db.query(ReconstructionSession).filter(ReconstructionSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Reconstruction session not found.")

    photo = (
        db.query(ReconstructionPhoto)
        .filter(ReconstructionPhoto.id == photo_id, ReconstructionPhoto.session_id == session_id)
        .first()
    )
    if not photo:
        raise HTTPException(status_code=404, detail="Photo not found.")

    Path(photo.stored_path).unlink(missing_ok=True)
    db.delete(photo)
    db.commit()
    db.refresh(session)
    return session


def build_kaggle_bundle(db: Session, session_id: int) -> Path:
    session = db.query(ReconstructionSession).filter(ReconstructionSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Reconstruction session not found.")

    photos = (
        db.query(ReconstructionPhoto)
        .filter(ReconstructionPhoto.session_id == session_id)
        .order_by(ReconstructionPhoto.id.asc())
        .all()
    )
    if len(photos) < MIN_RECONSTRUCTION_IMAGES:
        raise HTTPException(
            status_code=400,
            detail=f"Au moins {MIN_RECONSTRUCTION_IMAGES} photos valides sont requises (actuellement {len(photos)}).",
        )

    bundle_path = _session_dir(session.id) / f"reconstruction_{session.id}_photos.zip"
    with zipfile.ZipFile(bundle_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for idx, photo in enumerate(photos, start=1):
            src = Path(photo.stored_path)
            if src.exists():
                ext = Path(photo.filename).suffix.lower() or ".jpg"
                zf.write(src, arcname=f"images/frame_{idx:04d}{ext}")

    session.bundle_path = str(bundle_path)
    if session.status != "completed":
        session.status = "bundle_ready"
    db.commit()
    return bundle_path


async def import_3dgs_result(
    db: Session,
    session_id: int,
    ply_file: UploadFile,
    metrics_file: Optional[UploadFile] = None,
) -> Tuple[ReconstructionSession, ModelRecord]:
    session = db.query(ReconstructionSession).filter(ReconstructionSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Reconstruction session not found.")

    orig_name = Path(ply_file.filename or "point_cloud.ply").name
    if Path(orig_name).suffix.lower() != ".ply":
        raise HTTPException(status_code=400, detail="Le fichier doit être au format .ply.")

    content = await ply_file.read()
    if not content or len(content) > MAX_MODEL_SIZE_BYTES:
        raise HTTPException(status_code=400, detail="Fichier .ply vide ou trop volumineux (max 500 Mo).")

    dest = _session_dir(session.id) / "models" / f"{uuid.uuid4().hex[:8]}_{orig_name}"
    dest.write_bytes(content)

    try:
        info = inspect_3dgs_ply(dest)
    except ValueError as exc:
        dest.unlink(missing_ok=True)
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    psnr_db = None
    ssim = None
    if metrics_file is not None:
        raw = await metrics_file.read()
        if raw:
            try:
                m = json.loads(raw.decode("utf-8"))
                if "psnr_db" in m:
                    psnr_db = float(m["psnr_db"])
                if "ssim" in m:
                    ssim = float(m["ssim"])
            except Exception as exc:
                raise HTTPException(status_code=400, detail=f"metrics.json invalide : {exc}") from exc

    record = ModelRecord(
        name=f"{session.name} (3DGS)",
        model_type="gaussian_splat",
        file_format="ply",
        file_path=str(dest),
        file_size_bytes=info["file_size_bytes"],
        primitive_count=info["gaussian_count"],
        sh_degree=info["sh_degree"],
        load_time_ms=info["load_time_ms"],
    )
    db.add(record)
    db.flush()

    session.model_id = record.id
    session.status = "completed"
    session.psnr_db = psnr_db
    session.ssim = ssim
    db.commit()
    db.refresh(session)
    db.refresh(record)
    return session, record


def list_middlebury_variants() -> List[Dict[str, Any]]:
    MIDDLEBURY_DIR.mkdir(parents=True, exist_ok=True)
    result = []
    for vid, meta in MIDDLEBURY_TEMPLE_VARIANTS.items():
        zip_file = MIDDLEBURY_DIR / f"{vid}.zip"
        result.append({**meta, "cached_locally": zip_file.exists() and zip_file.stat().st_size > 1024})
    return result


def load_middlebury_temple(db: Session, variant: str) -> ReconstructionSession:
    if variant not in MIDDLEBURY_TEMPLE_VARIANTS:
        raise HTTPException(status_code=400, detail=f"Variante Middlebury inconnue : {variant}")

    meta = MIDDLEBURY_TEMPLE_VARIANTS[variant]
    MIDDLEBURY_DIR.mkdir(parents=True, exist_ok=True)
    cached_zip = MIDDLEBURY_DIR / f"{variant}.zip"

    if not cached_zip.exists() or cached_zip.stat().st_size < 1024:
        tmp_zip = MIDDLEBURY_DIR / f"{variant}.zip.tmp"
        try:
            req = urllib.request.Request(
                meta["url"],
                headers={"User-Agent": "3DStudioAI/1.0 (Academic Project)"},
            )
            with urllib.request.urlopen(req, timeout=90) as resp, open(tmp_zip, "wb") as out:
                shutil.copyfileobj(resp, out)
            tmp_zip.replace(cached_zip)
        except Exception as exc:
            tmp_zip.unlink(missing_ok=True)
            raise HTTPException(
                status_code=502,
                detail=f"Impossible de télécharger Middlebury {variant} ({exc}).",
            ) from exc

    session = ReconstructionSession(
        name=f"Middlebury {meta['label']}",
        status="bundle_ready",
        bundle_path=str(cached_zip),
    )
    db.add(session)
    db.flush()

    images_dir = _session_dir(session.id) / "images"
    extract_tmp = _session_dir(session.id) / "_extract_tmp"
    extract_tmp.mkdir(parents=True, exist_ok=True)

    try:
        with zipfile.ZipFile(cached_zip, "r") as zf:
            zf.extractall(extract_tmp)

        png_files = sorted(
            p for p in extract_tmp.rglob("*.png") if not p.name.startswith(".")
        )
        if not png_files:
            raise HTTPException(status_code=500, detail="Aucune image PNG trouvée dans l'archive Middlebury.")

        for src in png_files:
            dest = images_dir / src.name
            shutil.copy2(src, dest)
            with Image.open(dest) as im:
                width, height = im.size
            db.add(
                ReconstructionPhoto(
                    session_id=session.id,
                    filename=src.name,
                    stored_path=str(dest),
                    width=int(width),
                    height=int(height),
                    file_size_bytes=dest.stat().st_size,
                )
            )
    finally:
        shutil.rmtree(extract_tmp, ignore_errors=True)

    db.commit()
    db.refresh(session)
    return session
