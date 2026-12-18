# 3D Studio AI — Génération, Reconstruction 3D & Compression

Projet académique **Projet 6 : Génération et Reconstruction 3D** — **École Marocaine des Sciences de l'Ingénieur (EMSI)**.  
**Équipe :** **Aabir Hachlafi** & **Abderrahmane Borj**

---

## 1. Présentation du projet

**3D Studio AI** est une plateforme full-stack de vision par ordinateur 3D et d'infographie WebGL réunissant trois volets complémentaires :

1. **Génération de formes 3D** : conversion de maillages d'un sous-ensemble **Princeton ModelNet10** (`chair`, `table`, `sofa`, `airplane`, `bed`) en **voxels** (`16³–48³`) et en **nuages de points** (`1 024–4 096` points, échantillonnage *Poisson-disk* et *Uniforme*) via **Open3D**, avec visualisation interactive **Three.js** et export `.PLY` / `.OBJ`.
2. **Reconstruction de scènes réelles 3D** : pipeline photogrammétrique complet sur le jeu de données académique **Middlebury Temple** (*Temple des Dioscures*, Agrigente, 640×480 — variantes `TempleRing` 47 vues, `Temple` 312 vues et `TempleSparseRing` 16 vues) exécuté sur **Kaggle GPU (≤ 12 Go VRAM)** avec **COLMAP** et l'implémentation officielle **Graphdeco INRIA 3D Gaussian Splatting**, suivi d'un rendu WebGL natif (`@mkkellogg/gaussian-splats-3d`).
3. **Compression et évaluation des performances** : élagage par opacité sigmoïde, simplification des harmoniques sphériques (`SH 3 → 0`, -72,6 % de paramètres/splat), décimation de nuages/voxels et archivage **Gzip**, avec mesure réelle des tailles de fichiers, temps de traitement, temps de chargement et **FPS** navigateur.

---

## 2. Structure du dépôt GitHub

| Dossier / Fichier | Contenu |
| :--- | :--- |
| `README.md` | Présentation, installation, commandes de lancement et résultats principaux |
| `notebooks/` | Notebooks numérotés : `01_donnees_exploration`, `02_baseline_generation_3d`, `03_modele_reconstruction_3dgs`, `04_evaluation_compression`, `05_demo_interactive` |
| `src/` | Modules Python réutilisables (`generation.py`, `middlebury.py`, `compression.py`) |
| `configs/` | Fichiers YAML de paramètres des expériences (`generation_config.yaml`, `reconstruction_3dgs.yaml`, `compression_config.yaml`) |
| `data/` | Script de téléchargement (`download_data.py`), fiche des données (`DATA_SHEET.md`) et 5 maillages légers normalisés *(aucune archive lourde dans Git)* |
| `results/` | Tableaux chiffrés (`METRICS_TABLE.md`, `metrics_summary.json`) et figures générées (`results/figures/`) |
| `demo/` | Guide de démonstration interactive (`demo/README.md`) et lanceur rapide (`demo/launch_demo.ps1`) |
| `report/` | Rapport final académique de 7 pages (`Rapport_Final_3D_Studio_AI.pdf` & `RAPPORT_FINAL.md`) |
| `docs/` | Licences (`LICENSES.md`), fiche du modèle (`MODEL_CARD.md`), réflexion éthique (`ETHICS.md`), guide Kaggle (`KAGGLE_WORKFLOW.md`) et support de soutenance (`3D_Studio_AI_Soutenance.pptx`) |
| `backend/` | API REST **FastAPI** + **SQLite** + **Open3D** + suite de tests `pytest` |
| `frontend/` | Application web **React + TypeScript + Three.js + GaussianSplats3D** (4 sections épurées) |

---

## 3. Installation et lancement

### Prérequis
- **Python 3.11** (requis pour les roues précompilées Open3D sur Windows)
- **Node.js 20+** et **npm**
- Compte **Kaggle** avec **GPU T4** (utilisation mémoire **~3–5 Go VRAM**, largement sous le seuil de **12 Go VRAM**) pour `notebooks/03_modele_reconstruction_3dgs.ipynb`

### Installation

```powershell
# 1. Backend Python
cd backend
python -m venv .venv
.\.venv\Scripts\pip install -r requirements.txt

# 2. Frontend React / Three.js
cd ..\frontend
npm install

# 3. Télécharger le dataset Middlebury TempleRing (11 Mo, non stocké dans Git)
cd ..
.\backend\.venv\Scripts\python.exe data\download_data.py --temple templeRing
```

### Lancement rapide de la démonstration

```powershell
.\demo\launch_demo.ps1
```

Ou manuellement dans deux terminaux :
```powershell
# Terminal 1 — Serveur FastAPI (http://127.0.0.1:8000/docs)
cd backend
.\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000 --reload

# Terminal 2 — Interface Web (http://127.0.0.1:5173)
cd frontend
npm run dev
```

### Exécuter les tests automatisés

```powershell
cd backend
.\.venv\Scripts\pytest.exe -v
```

---

## 4. Résultats principaux

Les tableaux détaillés et figures sont disponibles dans [`results/METRICS_TABLE.md`](results/METRICS_TABLE.md) et [`results/figures/`](results/figures/).

- **Génération 3D (Open3D sur CPU local) :** génération en **< 100 ms** pour les grilles de voxels `24³` (~1 000 voxels pour *Chaise*) et **< 450 ms** pour les nuages de points `2 048` points (*Poisson-disk*).
- **Reconstruction 3D (Kaggle GPU T4, ≤ 12 Go VRAM) :** pipeline complet **COLMAP + Graphdeco 3DGS** validé sur **Middlebury Temple** (`TempleRing` 47 vues `640×480`, 7 000 itérations, export `point_cloud.ply` et `point_cloud_web.ply`).
- **Compression mesurée :** réduction de **~50 % (`.ply`) / ~57 % (`.ply.gz`)** sur les nuages générés et **>75 % (`.ply`) / >90 % (`.ply.gz`)** sur le pipeline binaire 3DGS (élagage opacité `0,15` + réduction `SH 3 → 0` + Gzip).

---

## 5. Répartition du travail & bonnes pratiques GitHub

- **Aabir Hachlafi :** architecture backend FastAPI, génération 3D Open3D (voxels & nuages), module de compression binaire, tests automatisés et documentation technique.
- **Abderrahmane Borj :** interface React/Three.js, visionneuse WebGL 3DGS, intégration Middlebury Temple, pipeline Kaggle COLMAP + 3DGS et évaluation des performances.
- **Règles Git respectées :** aucun fichier binaire lourd (`.ply`, `.zip`, `.db`, `node_modules/`, `.venv/`) versionné grâce à `.gitignore` ; répartition des tâches suivie par issues et commits ciblés par fonctionnalité.
