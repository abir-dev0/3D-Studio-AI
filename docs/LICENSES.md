# Licences et attributions — 3D Studio AI

## 1. Code du projet 3D Studio AI
- **Auteurs :** Aabir Hachlafi & Abderrahmane Borj (EMSI — Projet 6).
- **Usage :** Projet académique open-source (licence MIT pour le code source original du projet, sous réserve des licences des dépendances ci-dessous).

## 2. Bibliothèques et outils tiers

| Composant | Licence | Usage dans le projet |
| :--- | :--- | :--- |
| **React / TypeScript / Tailwind CSS** | MIT | Interface web interactive |
| **Three.js / React Three Fiber / Drei** | MIT | Visualisation 3D WebGL (voxels, nuages, maillages) |
| **@mkkellogg/gaussian-splats-3d** | MIT | Rendu WebGL natif des scènes 3DGS |
| **FastAPI / SQLAlchemy / Pydantic** | MIT | Serveur API REST et base SQLite |
| **Open3D / Trimesh / NumPy / Pillow / Plyfile** | MIT / BSD / GPLv3 (plyfile) | Traitement 3D, images et compression binaire PLY |
| **COLMAP** | BSD 3-Clause | Estimation de poses caméra (Structure from Motion) |
| **Graphdeco INRIA 3D Gaussian Splatting** | **Inria / MPII Non-Commercial Research License** | Entraînement 3DGS sur Kaggle GPU (**usage recherche et académique uniquement**) |

## 3. Jeux de données

- **Princeton ModelNet10 :** usage académique et recherche (Wu et al., CVPR 2015).
- **Middlebury Multi-View Stereo — Temple :** usage académique et évaluation scientifique (Seitz et al., CVPR 2006 — *vision.middlebury.edu/mview*).
