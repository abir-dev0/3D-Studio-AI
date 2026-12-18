# Rapport Final — 3D Studio AI

**École Marocaine des Sciences de l'Ingénieur (EMSI) — Projet 6 : Génération et Reconstruction 3D**  
**Auteurs :** Aabir Hachlafi & Abderrahmane Borj  
**Version PDF complète (7 pages avec figures) :** [`report/Rapport_Final_3D_Studio_AI.pdf`](Rapport_Final_3D_Studio_AI.pdf)

---

## Résumé

**3D Studio AI** est une plateforme web full-stack de vision par ordinateur 3D réunissant :
1. **Génération 3D (ModelNet10)** : conversion de maillages normalisés (`chair`, `table`, `sofa`, `airplane`, `bed`) en grilles de **voxels** (`16³–48³`) et en **nuages de points** (`1 024–4 096` points, *Poisson-disk* et *Uniforme*) via **Open3D**, avec visualisation **Three.js** et export `.PLY` / `.OBJ`.
2. **Reconstruction 3D (Middlebury Temple)** : pipeline complet **COLMAP** + **Graphdeco INRIA 3D Gaussian Splatting** exécuté sur **Kaggle GPU T4 (≤ 12 Go VRAM)** à partir des vues 640×480 du *Temple des Dioscures* (`TempleRing` 47 vues, `Temple` 312 vues, `TempleSparseRing` 16 vues), avec affichage WebGL natif (`@mkkellogg/gaussian-splats-3d`).
3. **Compression et évaluation** : élagage par opacité (`0,15`), simplification des harmoniques sphériques (`SH 3 → 0`, -72,6 % de flottants/splat), décimation et archivage **Gzip**, avec mesures chiffrées réelles de taille, temps de traitement et fluidité (FPS).

---

## Principaux résultats mesurés

Voir le détail complet dans [`results/METRICS_TABLE.md`](../results/METRICS_TABLE.md) et le rapport PDF [`Rapport_Final_3D_Studio_AI.pdf`](Rapport_Final_3D_Studio_AI.pdf) :

- **Génération Voxels 24³ (Open3D) :** de `444` (*Avion*, `9,69 ms`) à `1 934` (*Lit*, `16,61 ms`) ; *Chaise* = `1 004` voxels en `8,41 ms`.
- **Génération Nuages 2 048 pts (Open3D) :** `7,8–21,2 ms` en échantillonnage *Uniforme*, `359–1 000 ms` en *Poisson-disk*.
- **Dataset Middlebury TempleRing :** 47 vues PNG `640×480` vérifiées, archive `11,17 Mo`, 47 caméras calibrées (focale `1 520,40 px`).
- **Compression mesurée :**
  - Nuage *Avion* (`2 048 → 1 024 pts`) : **-49,83 %** (`.ply`) et **-55,38 %** (`.ply.gz`).
  - Pipeline binaire 3DGS (`50 000 → 35 000` Gaussiennes, opacité `0,15` + `SH0`) : **-83,39 %** (`.ply`) et **-94,80 %** (`.ply.gz`) en `131,41 ms`.

---

## Figures intégrées dans le rapport PDF

- ![Vues Middlebury TempleRing](../results/figures/middlebury_temple_views.png)
- ![Exemples Open3D Voxels et Nuages](../results/figures/generation_voxels_vs_pointclouds.png)
- ![Benchmarks temps et compression](../results/figures/compression_benchmark.png)
