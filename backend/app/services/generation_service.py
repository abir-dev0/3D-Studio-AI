"""3D Shape Generation using Open3D, Trimesh, NumPy, and Plyfile."""

import time
import uuid
from pathlib import Path
from typing import Any, Dict, Tuple

import numpy as np
import open3d as o3d
import trimesh
from plyfile import PlyData, PlyElement
from sqlalchemy.orm import Session

from app.config import GENERATED_DIR
from app.models import ModelRecord
from app.services.mesh_catalog import resolve_mesh_for_category


def _load_normalized_mesh(mesh_path: Path) -> Tuple[o3d.geometry.TriangleMesh, trimesh.Trimesh]:
    tm_mesh = trimesh.load(mesh_path, force="mesh")
    if isinstance(tm_mesh, trimesh.Scene):
        tm_mesh = trimesh.util.concatenate(tuple(tm_mesh.geometry.values()))

    bounds = tm_mesh.bounds
    center = (bounds[0] + bounds[1]) / 2.0
    extent = float(np.max(bounds[1] - bounds[0]))
    tm_mesh.apply_translation(-center)
    if extent > 0:
        tm_mesh.apply_scale(1.0 / extent)

    o3d_mesh = o3d.geometry.TriangleMesh()
    o3d_mesh.vertices = o3d.utility.Vector3dVector(np.asarray(tm_mesh.vertices, dtype=np.float64))
    o3d_mesh.triangles = o3d.utility.Vector3iVector(np.asarray(tm_mesh.faces, dtype=np.int32))
    o3d_mesh.compute_vertex_normals()
    return o3d_mesh, tm_mesh


def _height_colors(points: np.ndarray) -> np.ndarray:
    if len(points) == 0:
        return np.zeros((0, 3), dtype=np.float32)
    y = points[:, 1]
    span = max(float(np.max(y) - np.min(y)), 1e-6)
    t = np.clip((y - float(np.min(y))) / span, 0.0, 1.0)
    r = 0.22 + 0.04 * t
    g = 0.50 + 0.34 * t
    b = 0.92 - 0.14 * t
    return np.stack([r, g, b], axis=1).astype(np.float32)


def _voxels_to_mesh(centers: np.ndarray, voxel_size: float) -> trimesh.Trimesh:
    half = voxel_size * 0.495
    cube = trimesh.creation.box(extents=(half * 2, half * 2, half * 2))
    base_v = np.asarray(cube.vertices, dtype=np.float32)
    base_f = np.asarray(cube.faces, dtype=np.int32)
    n = len(centers)
    if n == 0:
        return trimesh.Trimesh()
    all_v = (centers[:, None, :].astype(np.float32) + base_v[None, :, :]).reshape(-1, 3)
    offsets = (np.arange(n, dtype=np.int32) * len(base_v))[:, None, None]
    all_f = (base_f[None, :, :] + offsets).reshape(-1, 3)
    return trimesh.Trimesh(vertices=all_v, faces=all_f, process=False)


def generate_voxels(db: Session, category: str, resolution: int) -> Tuple[ModelRecord, Dict[str, Any], float]:
    t0 = time.perf_counter()
    cat = category.lower().strip()
    mesh_path, _ = resolve_mesh_for_category(cat)
    o3d_mesh, _ = _load_normalized_mesh(mesh_path)

    voxel_size = 1.0 / float(resolution)
    voxel_grid = o3d.geometry.VoxelGrid.create_from_triangle_mesh(o3d_mesh, voxel_size=voxel_size)
    voxels = voxel_grid.get_voxels()
    if not voxels:
        raise ValueError(f"Voxelization at resolution {resolution} produced zero voxels.")

    indices = np.array([v.grid_index for v in voxels], dtype=np.int32)
    centers = np.asarray(voxel_grid.origin, dtype=np.float64) + (indices.astype(np.float64) + 0.5) * voxel_size
    centers = (centers - (centers.min(axis=0) + centers.max(axis=0)) / 2.0).astype(np.float32)
    colors = _height_colors(centers)

    GENERATED_DIR.mkdir(parents=True, exist_ok=True)
    stem = f"{cat}_voxel_{resolution}r_{uuid.uuid4().hex[:8]}"
    ply_path = GENERATED_DIR / f"{stem}.ply"
    obj_path = GENERATED_DIR / f"{stem}.obj"

    voxel_mesh = _voxels_to_mesh(centers, voxel_size)
    vert_rgb = np.clip(np.repeat(colors, 8, axis=0) * 255.0, 0, 255).astype(np.uint8)
    voxel_mesh.visual.vertex_colors = np.hstack([vert_rgb, np.full((len(vert_rgb), 1), 255, dtype=np.uint8)])

    with open(obj_path, "wb") as f_obj:
        voxel_mesh.export(f_obj, file_type="obj")
    with open(ply_path, "wb") as f_ply:
        voxel_mesh.export(f_ply, file_type="ply")

    elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)

    record = ModelRecord(
        name=f"{cat.capitalize()} — Voxels {resolution}³",
        model_type="voxel",
        category=cat,
        file_format="ply",
        file_path=str(ply_path),
        secondary_file_path=str(obj_path),
        secondary_format="obj",
        file_size_bytes=ply_path.stat().st_size,
        secondary_size_bytes=obj_path.stat().st_size,
        primitive_count=int(len(centers)),
        voxel_resolution=int(resolution),
        processing_time_ms=elapsed_ms,
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    preview = {
        "type": "voxel",
        "voxel_size": round(voxel_size, 5),
        "resolution": resolution,
        "occupied_voxels": int(len(centers)),
        "centers": np.round(centers, 4).tolist(),
        "colors": np.round(colors, 3).tolist(),
    }
    return record, preview, elapsed_ms


def generate_point_cloud(
    db: Session,
    category: str,
    num_points: int,
    sampling_method: str = "poisson_disk",
) -> Tuple[ModelRecord, Dict[str, Any], float]:
    t0 = time.perf_counter()
    cat = category.lower().strip()
    mesh_path, _ = resolve_mesh_for_category(cat)
    o3d_mesh, src_tm = _load_normalized_mesh(mesh_path)

    if sampling_method == "poisson_disk":
        pcd = o3d_mesh.sample_points_poisson_disk(number_of_points=int(num_points), init_factor=3)
    else:
        pcd = o3d_mesh.sample_points_uniformly(number_of_points=int(num_points))

    pcd.estimate_normals(search_param=o3d.geometry.KDTreeSearchParamHybrid(radius=0.15, max_nn=30))
    pts = np.asarray(pcd.points, dtype=np.float32)
    normals = np.asarray(pcd.normals, dtype=np.float32)
    colors = _height_colors(pts)

    GENERATED_DIR.mkdir(parents=True, exist_ok=True)
    stem = f"{cat}_pcd_{num_points}pts_{uuid.uuid4().hex[:8]}"
    ply_path = GENERATED_DIR / f"{stem}.ply"
    obj_path = GENERATED_DIR / f"{stem}_source.obj"

    rgb_u8 = np.clip(colors * 255.0, 0, 255).astype(np.uint8)
    pcd_arr = np.empty(
        len(pts),
        dtype=[
            ("x", "f4"), ("y", "f4"), ("z", "f4"),
            ("nx", "f4"), ("ny", "f4"), ("nz", "f4"),
            ("red", "u1"), ("green", "u1"), ("blue", "u1"),
        ],
    )
    pcd_arr["x"], pcd_arr["y"], pcd_arr["z"] = pts[:, 0], pts[:, 1], pts[:, 2]
    pcd_arr["nx"], pcd_arr["ny"], pcd_arr["nz"] = normals[:, 0], normals[:, 1], normals[:, 2]
    pcd_arr["red"], pcd_arr["green"], pcd_arr["blue"] = rgb_u8[:, 0], rgb_u8[:, 1], rgb_u8[:, 2]

    PlyData([PlyElement.describe(pcd_arr, "vertex")], text=False).write(str(ply_path))
    with open(obj_path, "wb") as f_obj:
        src_tm.export(f_obj, file_type="obj")

    elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)

    record = ModelRecord(
        name=f"{cat.capitalize()} — Nuage ({len(pts)} pts)",
        model_type="point_cloud",
        category=cat,
        file_format="ply",
        file_path=str(ply_path),
        secondary_file_path=str(obj_path),
        secondary_format="obj",
        file_size_bytes=ply_path.stat().st_size,
        secondary_size_bytes=obj_path.stat().st_size,
        primitive_count=int(len(pts)),
        processing_time_ms=elapsed_ms,
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    preview = {
        "type": "point_cloud",
        "point_count": int(len(pts)),
        "points": np.round(pts, 4).tolist(),
        "colors": np.round(colors, 3).tolist(),
    }
    return record, preview, elapsed_ms


def load_model_preview(record: ModelRecord) -> Dict[str, Any]:
    path = Path(record.file_path)
    if not path.exists():
        raise FileNotFoundError(f"Model file missing: {path}")

    if record.model_type == "point_cloud":
        ply = PlyData.read(str(path))
        v = ply["vertex"]
        pts = np.stack([v["x"], v["y"], v["z"]], axis=1).astype(np.float32)
        props = {p.name for p in v.properties}
        if {"red", "green", "blue"}.issubset(props):
            cols = np.stack([v["red"], v["green"], v["blue"]], axis=1).astype(np.float32) / 255.0
        else:
            cols = _height_colors(pts)
        return {
            "type": "point_cloud",
            "point_count": int(len(pts)),
            "points": np.round(pts, 4).tolist(),
            "colors": np.round(cols, 3).tolist(),
        }

    if record.model_type == "voxel":
        ply = PlyData.read(str(path))
        v = ply["vertex"]
        verts = np.stack([v["x"], v["y"], v["z"]], axis=1).astype(np.float32)
        if len(verts) > 0 and len(verts) % 8 == 0:
            centers = verts.reshape(-1, 8, 3).mean(axis=1)
            res = record.voxel_resolution or 24
            return {
                "type": "voxel",
                "voxel_size": round(1.0 / float(res), 5),
                "resolution": res,
                "occupied_voxels": int(len(centers)),
                "centers": np.round(centers, 4).tolist(),
                "colors": np.round(_height_colors(centers), 3).tolist(),
            }

    return {"type": record.model_type}
