import io
import json
import zipfile

import numpy as np
from fastapi.testclient import TestClient
from PIL import Image
from plyfile import PlyData, PlyElement

from app.main import app


def _make_jpeg(color: tuple[int, int, int]) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (320, 240), color=color).save(buf, format="JPEG", quality=85)
    return buf.getvalue()


def _make_test_3dgs_ply_bytes(n: int = 200) -> bytes:
    """Create a tiny in-memory Graphdeco-format binary 3DGS PLY strictly for unit tests."""
    rng = np.random.default_rng(7)
    dtype = [
        ("x", "f4"), ("y", "f4"), ("z", "f4"),
        ("f_dc_0", "f4"), ("f_dc_1", "f4"), ("f_dc_2", "f4"),
        *[(f"f_rest_{i}", "f4") for i in range(45)],
        ("opacity", "f4"),
        ("scale_0", "f4"), ("scale_1", "f4"), ("scale_2", "f4"),
        ("rot_0", "f4"), ("rot_1", "f4"), ("rot_2", "f4"), ("rot_3", "f4"),
    ]
    arr = np.zeros(n, dtype=dtype)
    arr["x"] = rng.normal(0, 0.5, n)
    arr["y"] = rng.normal(0, 0.5, n)
    arr["z"] = rng.normal(0, 0.5, n)
    # Half low-opacity (pruned at 0.15), half high-opacity (kept)
    arr["opacity"][: n // 2] = -3.5
    arr["opacity"][n // 2 :] = 2.5
    arr["scale_0"] = -3.0
    arr["scale_1"] = -3.0
    arr["scale_2"] = -3.0
    arr["rot_0"] = 1.0
    buf = io.BytesIO()
    PlyData([PlyElement.describe(arr, "vertex")], text=False).write(buf)
    return buf.getvalue()


def test_minimal_end_to_end_pipeline():
    with TestClient(app) as client:
        # 1. Health & ModelNet10 subset categories
        assert client.get("/api/health").status_code == 200
        cats = client.get("/api/generation/categories").json()
        assert {c["id"] for c in cats} == {"chair", "table", "sofa", "airplane", "bed"}

        # 2. 3D Generation: Voxels + Point Cloud
        vox = client.post("/api/generation/voxels", json={"category": "chair", "resolution": 16})
        assert vox.status_code == 200, vox.text
        vox_data = vox.json()
        assert vox_data["preview"]["occupied_voxels"] > 50
        vox_id = vox_data["model"]["id"]
        assert client.get(f"/api/models/{vox_id}/download").status_code == 200
        assert client.get(f"/api/models/{vox_id}/download?variant=secondary").status_code == 200

        pcd = client.post(
            "/api/generation/point-cloud",
            json={"category": "airplane", "num_points": 1024, "sampling_method": "poisson_disk"},
        )
        assert pcd.status_code == 200, pcd.text
        pcd_id = pcd.json()["model"]["id"]
        assert len(pcd.json()["preview"]["points"]) == 1024

        # Compress generated point cloud
        pcd_comp = client.post(
            "/api/compression/compress",
            json={"model_id": pcd_id, "keep_ratio": 0.5, "enable_gzip": True},
        )
        assert pcd_comp.status_code == 200, pcd_comp.text
        assert pcd_comp.json()["compressed_count"] == 512
        assert pcd_comp.json()["compressed_size_bytes"] < pcd_comp.json()["original_size_bytes"]

        # 3. Middlebury Temple variants metadata
        mb = client.get("/api/reconstruction/middlebury/variants")
        assert mb.status_code == 200
        assert {v["id"] for v in mb.json()} == {"temple", "templeRing", "templeSparseRing"}

        # 3b. 3D Reconstruction: Upload photos -> remove 1 -> export Kaggle ZIP -> import 3DGS PLY
        batch = [
            ("files", (f"img_{i}.jpg", _make_jpeg((30 * i, 120, 180)), "image/jpeg"))
            for i in range(1, 7)
        ]
        up = client.post("/api/reconstruction/upload", data={"name": "Test Object"}, files=batch)
        assert up.status_code == 200, up.text
        session_id = up.json()["session"]["id"]
        photo_id = up.json()["session"]["photos"][0]["id"]

        # Remove 1 photo (5 remain -> still valid)
        rm = client.delete(f"/api/reconstruction/{session_id}/photos/{photo_id}")
        assert rm.status_code == 200
        assert rm.json()["photo_count"] == 5

        # Prepare and download Kaggle ZIP
        prep = client.post(f"/api/reconstruction/{session_id}/export-zip")
        assert prep.status_code == 200
        assert prep.json()["bundle_ready"] is True
        zip_res = client.get(f"/api/reconstruction/{session_id}/download-zip")
        assert zip_res.status_code == 200
        with zipfile.ZipFile(io.BytesIO(zip_res.content)) as zf:
            assert len(zf.namelist()) == 5

        # Reject invalid PLY
        bad_ply = client.post(
            f"/api/reconstruction/{session_id}/import-result",
            files={"ply_file": ("bad.ply", b"invalid", "application/octet-stream")},
        )
        assert bad_ply.status_code == 400

        # Import valid 3DGS PLY + optional metrics.json
        ply_bytes = _make_test_3dgs_ply_bytes(200)
        metrics_bytes = json.dumps({"psnr_db": 29.1, "ssim": 0.91}).encode("utf-8")
        imp = client.post(
            f"/api/reconstruction/{session_id}/import-result",
            files={
                "ply_file": ("point_cloud.ply", ply_bytes, "application/octet-stream"),
                "metrics_file": ("metrics.json", metrics_bytes, "application/json"),
            },
        )
        assert imp.status_code == 200, imp.text
        assert imp.json()["status"] == "completed"
        splat_id = imp.json()["model"]["id"]

        # 4. Compress imported 3DGS PLY + record benchmark FPS
        comp = client.post(
            "/api/compression/compress",
            json={
                "model_id": splat_id,
                "opacity_threshold": 0.15,
                "strip_sh_rest": True,
                "enable_gzip": True,
            },
        )
        assert comp.status_code == 200, comp.text
        comp_data = comp.json()
        assert comp_data["compressed_count"] == 100
        assert comp_data["size_reduction_pct"] > 70.0
        assert comp_data["gzip_size_bytes"] < comp_data["compressed_size_bytes"]

        bench = client.post(
            f"/api/compression/results/{comp_data['id']}/benchmark",
            json={"role": "compressed", "load_time_ms": 85.4, "fps": 60.0},
        )
        assert bench.status_code == 200
        assert bench.json()["compressed_fps"] == 60.0
