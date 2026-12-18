"""Utilitaires réutilisables pour le dataset Middlebury Temple et la conversion COLMAP."""

from pathlib import Path
from typing import Dict, List

import numpy as np

MIDDLEBURY_TEMPLE_URLS: Dict[str, str] = {
    "templeRing": "https://vision.middlebury.edu/mview/data/data/templeRing.zip",
    "temple": "https://vision.middlebury.edu/mview/data/data/temple.zip",
    "templeSparseRing": "https://vision.middlebury.edu/mview/data/data/templeSparseRing.zip",
}


def rotmat_to_colmap_qvec(rot: np.ndarray) -> np.ndarray:
    """Convertit une matrice de rotation 3x3 en quaternion COLMAP (qw, qx, qy, qz)."""
    rxx, ryx, rzx, rxy, ryy, rzy, rxz, ryz, rzz = rot.flat
    k_mat = (
        np.array(
            [
                [rxx - ryy - rzz, 0.0, 0.0, 0.0],
                [ryx + rxy, ryy - rxx - rzz, 0.0, 0.0],
                [rzx + rxz, rzy + ryz, rzz - rxx - ryy, 0.0],
                [ryz - rzy, rzx - rxz, rxy - ryx, rxx + ryy + rzz],
            ]
        )
        / 3.0
    )
    eigvals, eigvecs = np.linalg.eigh(k_mat)
    qvec = eigvecs[[3, 0, 1, 2], np.argmax(eigvals)]
    if qvec[0] < 0:
        qvec = -qvec
    return qvec


def parse_middlebury_cameras(par_file: Path) -> List[Dict[str, object]]:
    """Lit un fichier de calibration Middlebury (*_par.txt) et renvoie K, R, t par vue."""
    lines = [ln.strip() for ln in par_file.read_text(encoding="utf-8").splitlines() if ln.strip()]
    cameras: List[Dict[str, object]] = []
    for line in lines[1:]:
        parts = line.split()
        vals = list(map(float, parts[1:]))
        cameras.append(
            {
                "filename": parts[0],
                "K": np.array(vals[0:9], dtype=np.float64).reshape(3, 3),
                "R": np.array(vals[9:18], dtype=np.float64).reshape(3, 3),
                "t": np.array(vals[18:21], dtype=np.float64),
            }
        )
    return cameras
