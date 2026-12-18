from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BASE_DIR.parent

DATA_DIR = PROJECT_ROOT / "data"
SAMPLE_MESHES_DIR = DATA_DIR / "sample_meshes"
MODELNET10_DIR = DATA_DIR / "modelnet10"
MIDDLEBURY_DIR = DATA_DIR / "middlebury"

OUTPUTS_DIR = PROJECT_ROOT / "outputs"
GENERATED_DIR = OUTPUTS_DIR / "generated"
RECONSTRUCTIONS_DIR = OUTPUTS_DIR / "reconstructions"
COMPRESSED_DIR = OUTPUTS_DIR / "compressed"

DB_PATH = BASE_DIR / "studio3d.db"
DATABASE_URL = f"sqlite:///{DB_PATH.as_posix()}"

ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png"}
MAX_IMAGE_SIZE_BYTES = 25 * 1024 * 1024  # 25 MB per photo
MAX_MODEL_SIZE_BYTES = 500 * 1024 * 1024  # 500 MB per PLY

MIN_RECONSTRUCTION_IMAGES = 5

# Official Middlebury Multi-View Stereo "Temple of the Dioskouroi" datasets
MIDDLEBURY_TEMPLE_VARIANTS = {
    "templeRing": {
        "id": "templeRing",
        "label": "TempleRing (Recommandé)",
        "views": 47,
        "size_mb": 11,
        "resolution": "640x480",
        "description": "47 vues réparties sur un anneau complet autour du Temple des Dioscures.",
        "url": "https://vision.middlebury.edu/mview/data/data/templeRing.zip",
    },
    "temple": {
        "id": "temple",
        "label": "Temple (Hémisphère complet)",
        "views": 312,
        "size_mb": 77,
        "resolution": "640x480",
        "description": "312 vues haute densité réparties sur tout l'hémisphère.",
        "url": "https://vision.middlebury.edu/mview/data/data/temple.zip",
    },
    "templeSparseRing": {
        "id": "templeSparseRing",
        "label": "TempleSparseRing (Léger)",
        "views": 16,
        "size_mb": 4,
        "resolution": "640x480",
        "description": "16 vues clairsemées sur un anneau autour de l'objet.",
        "url": "https://vision.middlebury.edu/mview/data/data/templeSparseRing.zip",
    },
}

# Small documented subset of ModelNet10 categories
SUPPORTED_CATEGORIES = [
    "chair",
    "table",
    "sofa",
    "airplane",
    "bed",
]


def ensure_directories() -> None:
    for directory in (
        DATA_DIR,
        SAMPLE_MESHES_DIR,
        MODELNET10_DIR,
        MIDDLEBURY_DIR,
        OUTPUTS_DIR,
        GENERATED_DIR,
        RECONSTRUCTIONS_DIR,
        COMPRESSED_DIR,
    ):
        directory.mkdir(parents=True, exist_ok=True)
