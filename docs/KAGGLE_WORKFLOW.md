# Workflow Kaggle GPU — Middlebury Temple (COLMAP + 3DGS)

La reconstruction 3D utilise exclusivement le jeu de données académique **Middlebury Multi-View Stereo — Temple des Dioscures** (images 640×480) :

| Variante | Vues | Taille | Description |
| :--- | :---: | :---: | :--- |
| `templeRing` *(recommandé)* | 47 | 11 Mo | Anneau complet autour du temple |
| `temple` | 312 | 77 Mo | Hémisphère complet haute densité |
| `templeSparseRing` | 16 | 4 Mo | Anneau clairsemé |

> **Règle d'évaluation Middlebury :** ne jamais mélanger les images d'une variante dans les calculs d'une autre.

## Étapes sur Kaggle

1. Ouvrez [kaggle/reconstruction_3dgs.ipynb](../kaggle/reconstruction_3dgs.ipynb) dans Kaggle.
2. Activez **Accelerator: GPU T4 x2** (ou **P100**) et **Internet: On**.
3. Dans la cellule 1, choisissez `TEMPLE_VARIANT = "templeRing"` (ou `"temple"` / `"templeSparseRing"`).
4. Exécutez toutes les cellules :
   - Téléchargement automatique depuis `vision.middlebury.edu`
   - Reconstruction éparse **COLMAP** (avec repli automatique sur les poses calibrées `*_par.txt` + `point_triangulator` si besoin)
   - Compilation et entraînement **Graphdeco INRIA 3D Gaussian Splatting** (7 000 itérations)
   - Export direct de `point_cloud.ply`, `point_cloud_web.ply` (léger pour le web) et `metrics.json`
5. Téléchargez `point_cloud_web.ply` (ou `point_cloud.ply`) et `metrics.json`, puis importez-les dans **3D Studio AI → Reconstruction 3D**.
