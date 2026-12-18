# Fiche des Données (Data Sheet) — 3D Studio AI

> **Politique Git :** aucune archive lourde (`.zip`, `.ply`, `.off` massifs) n'est versionnée dans ce dépôt. Utilisez `python data/download_data.py` pour télécharger localement les jeux de données officiels.

---

## 1. Jeu de données de génération 3D — Sous-ensemble ModelNet10

- **Source :** Princeton ModelNet10 (Wu et al., *3D ShapeNets*, CVPR 2015).
- **URL :** http://3dvision.princeton.edu/projects/2014/3DShapeNets/ModelNet10.zip
- **Sous-ensemble retenu (5 catégories) :** `chair` (Chaise), `table` (Table), `sofa` (Canapé), `airplane` (Avion), `bed` (Lit).
- **Prétraitement :** chaque maillage 3D est centré sur l'origine et normalisé dans un cube unitaire `[-0.5, 0.5]³` avant voxelisation (`16³–48³`) ou échantillonnage de nuage de points (`1 024–4 096` points).
- **Échantillons légers inclus :** 5 maillages normalisés dans `data/sample_meshes/` (< 50 Ko au total) pour permettre un lancement local immédiat sans téléchargement lourd.

---

## 2. Jeu de données de reconstruction 3D — Middlebury Temple

- **Source :** Middlebury Multi-View Stereo Evaluation (Seitz et al., *A Comparison and Evaluation of Multi-View Stereo Reconstruction Algorithms*, CVPR 2006).
- **Objet réel :** reproduction en plâtre du *Temple des Dioscures* (*Temple of the Dioskouroi*, Agrigente, Sicile).
- **Résolution des images :** `640 × 480` pixels (PNG couleur).
- **Résolution du modèle vérité terrain :** `0,00025 m` (0,25 mm).
- **Calibration fournie :** matrices intrinsèques `K` et extrinsèques `[R | t]` par vue (`*_par.txt`).

| Variante | Nombre de vues | Taille archive | Couverture | Commande de téléchargement |
| :--- | :---: | :---: | :--- | :--- |
| **`TempleRing`** *(recommandé)* | 47 | 11 Mo | Anneau complet autour de l'objet | `python data/download_data.py --temple templeRing` |
| **`Temple`** | 312 | 77 Mo | Hémisphère complet | `python data/download_data.py --temple temple` |
| **`TempleSparseRing`** | 16 | 4 Mo | Anneau clairsemé | `python data/download_data.py --temple templeSparseRing` |

### Règle stricte d'évaluation
Conformément au protocole Middlebury, **les 3 variantes ne sont jamais mélangées** : les calculs sur `TempleRing` ou `TempleSparseRing` n'utilisent ni les images ni la calibration de la variante complète `Temple`.
