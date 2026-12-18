"""Small documented subset of ModelNet10 categories (5 shapes) for 3D generation.

Uses real .off/.obj meshes from data/modelnet10/<category>/ when placed locally,
or bundled sample .obj meshes in data/sample_meshes/<category>.obj.
"""

from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
import trimesh

from app.config import MODELNET10_DIR, SAMPLE_MESHES_DIR, SUPPORTED_CATEGORIES


def _box(extents: Tuple[float, float, float], pos: Tuple[float, float, float]) -> trimesh.Trimesh:
    mesh = trimesh.creation.box(extents=extents)
    mesh.apply_translation(pos)
    return mesh


def _cylinder(
    radius: float,
    height: float,
    pos: Tuple[float, float, float],
    rot_axis: Tuple[float, float, float] | None = None,
    rot_angle: float = 0.0,
    sections: int = 24,
) -> trimesh.Trimesh:
    mesh = trimesh.creation.cylinder(radius=radius, height=height, sections=sections)
    if rot_axis is not None and rot_angle != 0.0:
        mesh.apply_transform(trimesh.transformations.rotation_matrix(rot_angle, rot_axis))
    mesh.apply_translation(pos)
    return mesh


def _build_category_mesh(category: str) -> trimesh.Trimesh:
    cat = category.lower().strip()
    parts: List[trimesh.Trimesh] = []

    if cat == "chair":
        parts.append(_box((0.52, 0.05, 0.52), (0.0, 0.45, 0.0)))
        for sx in (-0.21, 0.21):
            for sz in (-0.21, 0.21):
                parts.append(_box((0.05, 0.45, 0.05), (sx, 0.225, sz)))
        parts.append(_box((0.05, 0.52, 0.05), (-0.21, 0.72, -0.22)))
        parts.append(_box((0.05, 0.52, 0.05), (0.21, 0.72, -0.22)))
        parts.append(_box((0.46, 0.14, 0.04), (0.0, 0.88, -0.22)))
        parts.append(_box((0.46, 0.10, 0.04), (0.0, 0.67, -0.22)))
        parts.append(_box((0.05, 0.04, 0.46), (-0.24, 0.66, 0.0)))
        parts.append(_box((0.05, 0.04, 0.46), (0.24, 0.66, 0.0)))
        parts.append(_box((0.04, 0.20, 0.04), (-0.24, 0.56, 0.20)))
        parts.append(_box((0.04, 0.20, 0.04), (0.24, 0.56, 0.20)))

    elif cat == "table":
        parts.append(_box((1.30, 0.06, 0.78), (0.0, 0.74, 0.0)))
        parts.append(_box((1.16, 0.08, 0.04), (0.0, 0.67, 0.32)))
        parts.append(_box((1.16, 0.08, 0.04), (0.0, 0.67, -0.32)))
        parts.append(_box((0.04, 0.08, 0.64), (0.56, 0.67, 0.0)))
        parts.append(_box((0.04, 0.08, 0.64), (-0.56, 0.67, 0.0)))
        for sx in (-0.56, 0.56):
            for sz in (-0.32, 0.32):
                parts.append(_box((0.06, 0.72, 0.06), (sx, 0.36, sz)))

    elif cat == "sofa":
        parts.append(_box((1.80, 0.22, 0.82), (0.0, 0.20, 0.0)))
        for cx in (-0.54, 0.0, 0.54):
            parts.append(_box((0.52, 0.14, 0.70), (cx, 0.38, 0.04)))
        parts.append(_box((1.80, 0.56, 0.16), (0.0, 0.58, -0.33)))
        for cx in (-0.54, 0.0, 0.54):
            parts.append(_box((0.50, 0.36, 0.12), (cx, 0.60, -0.20)))
        parts.append(_box((0.18, 0.42, 0.82), (-0.84, 0.42, 0.0)))
        parts.append(_box((0.18, 0.42, 0.82), (0.84, 0.42, 0.0)))

    elif cat == "airplane":
        parts.append(_cylinder(0.11, 1.35, (0.0, 0.0, 0.0), (0, 1, 0), np.pi / 2, sections=28))
        nose = trimesh.creation.cone(radius=0.11, height=0.28, sections=28)
        nose.apply_transform(trimesh.transformations.rotation_matrix(np.pi / 2, (0, 1, 0)))
        nose.apply_translation((0.675, 0.0, 0.0))
        parts.append(nose)
        tail = trimesh.creation.cone(radius=0.11, height=0.30, sections=28)
        tail.apply_transform(trimesh.transformations.rotation_matrix(-np.pi / 2, (0, 1, 0)))
        tail.apply_translation((-0.675, 0.0, 0.0))
        parts.append(tail)
        parts.append(_box((0.28, 0.035, 1.48), (0.06, -0.02, 0.0)))
        parts.append(_box((0.15, 0.025, 0.52), (-0.64, 0.03, 0.0)))
        parts.append(_box((0.20, 0.32, 0.03), (-0.65, 0.18, 0.0)))
        parts.append(_cylinder(0.055, 0.26, (0.10, -0.09, 0.32), (0, 1, 0), np.pi / 2, sections=20))
        parts.append(_cylinder(0.055, 0.26, (0.10, -0.09, -0.32), (0, 1, 0), np.pi / 2, sections=20))

    elif cat == "bed":
        parts.append(_box((1.40, 0.20, 1.95), (0.0, 0.22, 0.0)))
        parts.append(_box((1.34, 0.22, 1.88), (0.0, 0.43, 0.0)))
        parts.append(_box((1.44, 0.88, 0.08), (0.0, 0.52, -0.98)))
        parts.append(_box((1.44, 0.38, 0.07), (0.0, 0.27, 0.98)))
        parts.append(_box((0.52, 0.12, 0.32), (-0.34, 0.59, -0.72)))
        parts.append(_box((0.52, 0.12, 0.32), (0.34, 0.59, -0.72)))

    else:
        raise ValueError(f"Unsupported category '{category}'. Supported: {SUPPORTED_CATEGORIES}")

    combined = trimesh.util.concatenate(parts)
    bounds = combined.bounds
    center = (bounds[0] + bounds[1]) / 2.0
    extent = float(np.max(bounds[1] - bounds[0]))
    combined.apply_translation(-center)
    if extent > 0:
        combined.apply_scale(1.0 / extent)
    return combined


def ensure_sample_meshes() -> Dict[str, Path]:
    SAMPLE_MESHES_DIR.mkdir(parents=True, exist_ok=True)
    catalog: Dict[str, Path] = {}
    for cat in SUPPORTED_CATEGORIES:
        target = SAMPLE_MESHES_DIR / f"{cat}.obj"
        if not target.exists():
            mesh = _build_category_mesh(cat)
            with open(target, "wb") as f:
                mesh.export(f, file_type="obj")
        catalog[cat] = target
    return catalog


def resolve_mesh_for_category(category: str) -> Tuple[Path, str]:
    cat = category.lower().strip()
    modelnet_cat_dir = MODELNET10_DIR / cat
    if modelnet_cat_dir.exists():
        for ext in ("*.off", "*.obj"):
            matches = sorted(modelnet_cat_dir.rglob(ext))
            if matches:
                return matches[0], "ModelNet10"

    sample_path = SAMPLE_MESHES_DIR / f"{cat}.obj"
    if not sample_path.exists():
        ensure_sample_meshes()
    if sample_path.exists():
        return sample_path, "ModelNet10 subset"

    raise FileNotFoundError(f"No mesh available for category '{category}'")


def list_available_categories() -> List[Dict[str, str]]:
    ensure_sample_meshes()
    result = []
    for cat in SUPPORTED_CATEGORIES:
        mesh_path, source = resolve_mesh_for_category(cat)
        result.append({"id": cat, "label": cat.capitalize(), "source": source, "file": mesh_path.name})
    return result
