"""Compression rapide binaire NumPy pour les modèles 3D Gaussian Splatting (.ply)."""

import gzip
import time
from pathlib import Path
from typing import Dict

import numpy as np

PLY_DTYPES = {
    "float": "<f4",
    "float32": "<f4",
    "double": "<f8",
    "uchar": "u1",
    "int": "<i4",
}


def compress_3dgs_ply_fast(
    src_ply: Path,
    dst_ply: Path,
    opacity_threshold: float = 0.15,
    strip_sh_rest: bool = True,
    enable_gzip: bool = True,
) -> Dict[str, object]:
    """Applique l'élagage par opacité + réduction SH (3 -> 0) + Gzip en NumPy pur."""
    t0 = time.perf_counter()
    props = []
    n_verts = 0
    in_vertex = False

    with open(src_ply, "rb") as f:
        while True:
            line = f.readline().decode("ascii").strip()
            if line.startswith("element vertex "):
                n_verts = int(line.split()[-1])
                in_vertex = True
            elif line.startswith("element "):
                in_vertex = False
            elif in_vertex and line.startswith("property "):
                _, ptype, pname = line.split()
                props.append((pname, ptype, PLY_DTYPES[ptype]))
            elif line == "end_header":
                break
        raw = np.fromfile(
            f,
            dtype=np.dtype([(name, dt) for name, _, dt in props]),
            count=n_verts,
        )

    op = np.asarray(raw["opacity"], dtype=np.float64)
    op_sig = 1.0 / (1.0 + np.exp(-np.clip(op, -30.0, 30.0)))
    filtered = raw[op_sig >= opacity_threshold]
    if len(filtered) == 0:
        filtered = raw

    keep = [
        (name, ptype, dt)
        for name, ptype, dt in props
        if not (strip_sh_rest and name.startswith("f_rest_"))
    ]
    out_arr = np.empty(len(filtered), dtype=np.dtype([(name, dt) for name, _, dt in keep]))
    for name, _, _ in keep:
        out_arr[name] = filtered[name]

    dst_ply.parent.mkdir(parents=True, exist_ok=True)
    header = [
        "ply",
        "format binary_little_endian 1.0",
        f"element vertex {len(out_arr)}",
        *[f"property {ptype} {name}" for name, ptype, _ in keep],
        "end_header\n",
    ]
    with open(dst_ply, "wb") as f:
        f.write("\n".join(header).encode("ascii"))
        out_arr.tofile(f)

    gz_bytes = None
    if enable_gzip:
        gz_path = Path(f"{dst_ply}.gz")
        with open(dst_ply, "rb") as f_in, gzip.open(gz_path, "wb", compresslevel=6) as f_out:
            f_out.write(f_in.read())
        gz_bytes = gz_path.stat().st_size

    elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)
    orig_bytes = src_ply.stat().st_size
    comp_bytes = dst_ply.stat().st_size

    return {
        "original_gaussians": int(n_verts),
        "compressed_gaussians": int(len(out_arr)),
        "original_size_bytes": int(orig_bytes),
        "compressed_size_bytes": int(comp_bytes),
        "gzip_size_bytes": int(gz_bytes) if gz_bytes is not None else None,
        "ply_reduction_pct": round((1.0 - comp_bytes / orig_bytes) * 100.0, 2),
        "gzip_reduction_pct": round((1.0 - gz_bytes / orig_bytes) * 100.0, 2) if gz_bytes else None,
        "processing_time_ms": elapsed_ms,
    }
