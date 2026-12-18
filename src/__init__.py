"""3D Studio AI — Modules réutilisables (génération 3D, Middlebury Temple, compression)."""

from .compression import compress_3dgs_ply_fast
from .generation import generate_point_cloud, generate_voxels, load_normalized_mesh
from .middlebury import MIDDLEBURY_TEMPLE_URLS, parse_middlebury_cameras, rotmat_to_colmap_qvec

__all__ = [
    "load_normalized_mesh",
    "generate_voxels",
    "generate_point_cloud",
    "MIDDLEBURY_TEMPLE_URLS",
    "parse_middlebury_cameras",
    "rotmat_to_colmap_qvec",
    "compress_3dgs_ply_fast",
]
