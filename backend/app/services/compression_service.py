"""Measurable 3D model compression service for both generated (.ply) and 3DGS (.ply) models.

- For 3D Gaussian Splatting (.ply): opacity pruning + SH degree reduction (SH 3 -> 0) + optional gzip.
- For generated point clouds / voxels (.ply): spatial/primitive downsampling + optional gzip.
Measures exact file sizes, primitive counts, processing time, and PLY parse/load times.
"""

import gzip
import time
import uuid
from pathlib import Path
from typing import Tuple

import numpy as np
import trimesh
from fastapi import HTTPException
from plyfile import PlyData, PlyElement
from sqlalchemy.orm import Session

from app.config import COMPRESSED_DIR
from app.models import CompressionResult, ModelRecord


def _sigmoid(x: np.ndarray) -> np.ndarray:
    return 1.0 / (1.0 + np.exp(-np.clip(x, -30.0, 30.0)))


def _read_ply_timed(path: Path) -> Tuple[PlyData, float]:
    t0 = time.perf_counter()
    ply = PlyData.read(str(path))
    return ply, round((time.perf_counter() - t0) * 1000.0, 2)


def compress_model(
    db: Session,
    model_id: int,
    opacity_threshold: float = 0.15,
    strip_sh_rest: bool = True,
    keep_ratio: float = 0.5,
    enable_gzip: bool = True,
) -> Tuple[CompressionResult, ModelRecord, ModelRecord]:
    original = db.query(ModelRecord).filter(ModelRecord.id == model_id).first()
    if not original:
        raise HTTPException(status_code=404, detail=f"Model {model_id} not found.")

    orig_path = Path(original.file_path)
    if not orig_path.exists():
        raise HTTPException(status_code=404, detail="Original model file missing on disk.")

    COMPRESSED_DIR.mkdir(parents=True, exist_ok=True)
    run_id = uuid.uuid4().hex[:8]
    out_ply = COMPRESSED_DIR / f"model_{original.id}_compressed_{run_id}.ply"

    ply_in, orig_load_ms = _read_ply_timed(orig_path)
    t_proc = time.perf_counter()

    vdata = ply_in["vertex"].data
    prop_names = [p.name for p in ply_in["vertex"].properties]
    prop_set = set(prop_names)
    orig_count = int(original.primitive_count or len(vdata))
    out_sh_deg = original.sh_degree

    if original.model_type == "gaussian_splat" or "opacity" in prop_set:
        # 1. Opacity pruning for 3D Gaussian Splatting
        op_sig = _sigmoid(np.asarray(vdata["opacity"], dtype=np.float64))
        mask = op_sig >= opacity_threshold
        if int(np.sum(mask)) == 0:
            mask[: min(16, len(vdata))] = True
        filtered = vdata[mask]

        # 2. Optional SH degree reduction (remove f_rest_* bands -> SH 0)
        selected_props = [
            name for name in prop_names if not (strip_sh_rest and name.startswith("f_rest_"))
        ]
        out_arr = np.empty(len(filtered), dtype=[(n, filtered.dtype[n]) for n in selected_props])
        for name in selected_props:
            out_arr[name] = filtered[name]

        PlyData([PlyElement.describe(out_arr, "vertex")], text=False).write(str(out_ply))
        comp_count = int(len(filtered))
        out_sh_deg = 0 if strip_sh_rest else original.sh_degree
        method = "3DGS Pruning + SH0" if strip_sh_rest else "3DGS Opacity Pruning"

    elif original.model_type == "voxel" and len(vdata) % 8 == 0:
        # Downsample occupied voxel cubes evenly to keep_ratio
        cubes = np.stack([vdata["x"], vdata["y"], vdata["z"]], axis=1).reshape(-1, 8, 3)
        centers = cubes.mean(axis=1)
        target_n = max(16, int(round(len(centers) * keep_ratio)))
        stride = max(1, len(centers) // target_n)
        kept_centers = centers[::stride][:target_n]

        res = original.voxel_resolution or 24
        half = (1.0 / float(res)) * 0.495
        base_box = trimesh.creation.box(extents=(half * 2, half * 2, half * 2))
        bv = np.asarray(base_box.vertices, dtype=np.float32)
        bf = np.asarray(base_box.faces, dtype=np.int32)
        all_v = (kept_centers[:, None, :].astype(np.float32) + bv[None, :, :]).reshape(-1, 3)
        offsets = (np.arange(len(kept_centers), dtype=np.int32) * len(bv))[:, None, None]
        all_f = (bf[None, :, :] + offsets).reshape(-1, 3)
        mesh = trimesh.Trimesh(vertices=all_v, faces=all_f, process=False)
        with open(out_ply, "wb") as f_out:
            mesh.export(f_out, file_type="ply")
        comp_count = int(len(kept_centers))
        method = f"Voxel Downsampling ({int(keep_ratio * 100)}%)"

    else:
        # Point cloud decimation to keep_ratio
        target_n = max(64, int(round(len(vdata) * keep_ratio)))
        rng = np.random.default_rng(42)
        indices = np.sort(rng.choice(len(vdata), size=min(target_n, len(vdata)), replace=False))
        filtered = vdata[indices]
        PlyData([PlyElement.describe(filtered, "vertex")], text=False).write(str(out_ply))
        comp_count = int(len(filtered))
        method = f"Point Cloud Decimation ({int(keep_ratio * 100)}%)"

    gzip_path = None
    gzip_size = None
    if enable_gzip:
        gzip_path = COMPRESSED_DIR / f"model_{original.id}_compressed_{run_id}.ply.gz"
        with open(out_ply, "rb") as f_in, gzip.open(gzip_path, "wb", compresslevel=6) as f_out:
            f_out.write(f_in.read())
        gzip_size = gzip_path.stat().st_size

    proc_ms = round((time.perf_counter() - t_proc) * 1000.0, 2)
    _, comp_load_ms = _read_ply_timed(out_ply)

    orig_size = orig_path.stat().st_size
    comp_size = out_ply.stat().st_size
    size_reduction_pct = round((1.0 - comp_size / max(orig_size, 1)) * 100.0, 2)
    count_reduction_pct = round((1.0 - comp_count / max(orig_count, 1)) * 100.0, 2)

    comp_record = ModelRecord(
        name=f"{original.name} (Compressé)",
        model_type=original.model_type,
        category=original.category,
        file_format="ply",
        file_path=str(out_ply),
        secondary_file_path=str(gzip_path) if gzip_path else None,
        secondary_format="ply.gz" if gzip_path else None,
        file_size_bytes=comp_size,
        secondary_size_bytes=gzip_size,
        primitive_count=comp_count,
        voxel_resolution=original.voxel_resolution,
        sh_degree=out_sh_deg,
        is_compressed=True,
        parent_model_id=original.id,
        processing_time_ms=proc_ms,
        load_time_ms=comp_load_ms,
    )
    db.add(comp_record)
    db.flush()

    original.load_time_ms = orig_load_ms

    result = CompressionResult(
        original_model_id=original.id,
        compressed_model_id=comp_record.id,
        method=method,
        original_size_bytes=orig_size,
        compressed_size_bytes=comp_size,
        gzip_size_bytes=gzip_size,
        original_count=orig_count,
        compressed_count=comp_count,
        size_reduction_pct=size_reduction_pct,
        count_reduction_pct=count_reduction_pct,
        processing_time_ms=proc_ms,
        original_load_time_ms=orig_load_ms,
        compressed_load_time_ms=comp_load_ms,
        original_fps=original.measured_fps,
        compressed_fps=None,
    )
    db.add(result)
    db.commit()
    db.refresh(result)
    db.refresh(comp_record)
    db.refresh(original)
    return result, original, comp_record
