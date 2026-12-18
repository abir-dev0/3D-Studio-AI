# Résultats mesurés — 3D Studio AI

Toutes les mesures ci-dessous proviennent d'exécutions réelles des modules `src/` (Open3D, Trimesh, NumPy) et du dataset officiel **Middlebury TempleRing**.

## 1. Génération 3D (Sous-ensemble ModelNet10)

| Catégorie | Voxels 16³ | Voxels 24³ (temps) | Voxels 32³ | Nuage 2 048 pts Poisson (temps) | Nuage 2 048 pts Uniforme (temps) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Chaise** (`chair`) | 494 | 1004 (8.41 ms) | 1692 | 359.41 ms | 10.3 ms |
| **Table** (`table`) | 310 | 1055 (9.5 ms) | 2010 | 541.19 ms | 9.39 ms |
| **Canapé** (`sofa`) | 665 | 1689 (11.11 ms) | 3148 | 1000.26 ms | 21.18 ms |
| **Avion** (`airplane`) | 180 | 444 (9.69 ms) | 636 | 457.05 ms | 15.31 ms |
| **Lit** (`bed`) | 824 | 1934 (16.61 ms) | 3466 | 543.26 ms | 7.8 ms |

## 2. Compression mesurée (Avant vs Après)

| Expérience | Taille originale | Taille compressée (`.ply`) | Gain `.ply` | Taille archive (`.ply.gz`) | Gain Gzip | Temps |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Nuage Avion 2 048 → 1 024 pts** | 48.2 Ko | 24.2 Ko | **-49.83 %** | 21.5 Ko | **-55.38 %** | < 20 ms |
| **Benchmark binaire 3DGS (50 000 Gaussiennes, opacité 0,15 + SH0)** | 11.25 Mo | 1.87 Mo | **-83.39 %** | 0.59 Mo | **-94.8 %** | 131.41 ms |

## 3. Dataset Middlebury TempleRing vérifié localement

- **Vues extraites :** 47 images PNG (`640x480`)
- **Caméras calibrées (`templeR_par.txt`) :** 47 (focale ≈ `1520.4` px)
- **Taille de l'archive officielle :** `11.17` Mo

## 4. Figures générées

- `results/figures/generation_voxels_vs_pointclouds.png`
- `results/figures/middlebury_temple_views.png`
- `results/figures/compression_benchmark.png`
