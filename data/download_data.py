"""Script officiel de téléchargement des données pour 3D Studio AI.

Usage :
    python data/download_data.py --temple templeRing
    python data/download_data.py --temple temple
    python data/download_data.py --temple templeSparseRing
    python data/download_data.py --modelnet10
"""

import argparse
import shutil
import urllib.request
import zipfile
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent

MIDDLEBURY_URLS = {
    "templeRing": "https://vision.middlebury.edu/mview/data/data/templeRing.zip",
    "temple": "https://vision.middlebury.edu/mview/data/data/temple.zip",
    "templeSparseRing": "https://vision.middlebury.edu/mview/data/data/templeSparseRing.zip",
}
MODELNET10_URL = "http://3dvision.princeton.edu/projects/2014/3DShapeNets/ModelNet10.zip"


def download_file(url: str, dest: Path, referer: str | None = None) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) 3DStudioAI/1.0"}
    if referer:
        headers["Referer"] = referer
    req = urllib.request.Request(url, headers=headers)
    print(f"Téléchargement : {url} -> {dest}")
    with urllib.request.urlopen(req, timeout=120) as resp, open(dest, "wb") as out:
        shutil.copyfileobj(resp, out)
    size_mb = dest.stat().st_size / (1024 * 1024)
    print(f"Terminé ({size_mb:.2f} Mo).")


def download_middlebury(variant: str) -> None:
    if variant not in MIDDLEBURY_URLS:
        raise ValueError(f"Variante inconnue : {variant}")
    out_dir = DATA_DIR / "middlebury"
    zip_path = out_dir / f"{variant}.zip"
    if not zip_path.exists():
        download_file(
            MIDDLEBURY_URLS[variant],
            zip_path,
            referer="https://vision.middlebury.edu/mview/data/",
        )
    else:
        print(f"Déjà en cache : {zip_path}")

    extract_dir = out_dir / variant
    if not extract_dir.exists():
        with zipfile.ZipFile(zip_path, "r") as zf:
            zf.extractall(out_dir)
    png_count = len(list(out_dir.rglob(f"{variant}*/*.png"))) or len(list(extract_dir.rglob("*.png")))
    print(f"Middlebury '{variant}' prêt dans {out_dir} ({png_count} vues PNG).")


def download_modelnet10() -> None:
    out_dir = DATA_DIR / "modelnet10"
    zip_path = out_dir / "ModelNet10.zip"
    if not zip_path.exists():
        download_file(MODELNET10_URL, zip_path)
    with zipfile.ZipFile(zip_path, "r") as zf:
        zf.extractall(out_dir)
    print(f"ModelNet10 extrait dans {out_dir}.")


def main() -> None:
    parser = argparse.ArgumentParser(description="Téléchargement des datasets 3D Studio AI")
    parser.add_argument(
        "--temple",
        choices=list(MIDDLEBURY_URLS.keys()),
        help="Télécharger une variante Middlebury Temple (templeRing, temple, templeSparseRing)",
    )
    parser.add_argument(
        "--modelnet10",
        action="store_true",
        help="Télécharger le benchmark complet Princeton ModelNet10",
    )
    args = parser.parse_args()

    if not args.temple and not args.modelnet10:
        download_middlebury("templeRing")
        return

    if args.temple:
        download_middlebury(args.temple)
    if args.modelnet10:
        download_modelnet10()


if __name__ == "__main__":
    main()
