"""Utilitaires réutilisables de génération 3D (Voxels et Nuages de points avec Open3D)."""

import time
from pathlib import Path
from typing import Dict, Literal

import numpy as np
import open3d as o3d
import trimesh


def load_normalized_mesh(mesh_path: Path) -> o3d.geometry.TriangleMesh:
    """Charge un maillage (.obj/.off) et le normalise dans [-0.5, 0.5]^3."""
    tm = trimesh.load(str(mesh_path), force="mesh")
    if isinstance(tm, trimesh.Scene):
        tm = trimesh.util.concatenate(tuple(tm.geometry.values()))
    bounds = tm.bounds
    center = (bounds[0] + bounds[1]) / 2.0
    extent = float(np.max(bounds[1] - bounds[0]))
    tm.apply_translation(-center)
    if extent > 0:
        tm.apply_scale(1.0 / extent)

    mesh = o3d.geometry.TriangleMesh()
    mesh.vertices = o3d.utility.Vector3dVector(np.asarray(tm.vertices, dtype=np.float64))
    mesh.triangles = o3d.utility.Vector3iVector(np.asarray(tm.faces, dtype=np.int32))
    mesh.compute_vertex_normals()
    return mesh


def generate_voxels(mesh_path: Path, resolution: int = 24) -> Dict[str, object]:
    """Convertit un maillage normalisé en grille de voxels via Open3D."""
    t0 = time.perf_counter()
    mesh = load_normalized_mesh(mesh_path)
    voxel_size = 1.0 / float(resolution)
    vg = o3d.geometry.VoxelGrid.create_from_triangle_mesh(mesh, voxel_size=voxel_size)
    voxels = vg.get_voxels()
    indices = np.array([v.grid_index for v in voxels], dtype=np.float64)
    centers = np.asarray(vg.origin) + (indices + 0.5) * voxel_size
    elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)
    return {
        "resolution": resolution,
        "voxel_size": voxel_size,
        "occupied_voxels": int(len(centers)),
        "centers": centers,
        "processing_time_ms": elapsed_ms,
    }


def generate_point_cloud(
    mesh_path: Path,
    num_points: int = 2048,
    method: Literal["poisson_disk", "uniform"] = "poisson_disk",
) -> Dict[str, object]:
    """Échantillonne un nuage de points sur la surface du maillage."""
    t0 = time.perf_counter()
    mesh = load_normalized_mesh(mesh_path)
    if method == "poisson_disk":
        pcd = mesh.sample_points_poisson_disk(number_of_points=num_points, init_factor=3)
    else:
        pcd = mesh.sample_points_uniformly(number_of_points=num_points)
    pcd.estimate_normals(
        search_param=o3d.geometry.KDTreeSearchParamHybrid(radius=0.12, max_nn=30)
    )
    points = np.asarray(pcd.points, dtype=np.float64)
    normals = np.asarray(pcd.normals, dtype=np.float64)
    elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)
    return {
        "num_points": int(len(points)),
        "method": method,
        "points": points,
        "normals": normals,
        "processing_time_ms": elapsed_ms,
    }
