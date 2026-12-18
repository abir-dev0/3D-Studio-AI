# Fiche du Modèle (Model Card) — 3D Studio AI

## 1. Identification
- **Nom :** 3D Studio AI — Pipeline Génération 3D, Reconstruction 3DGS & Compression
- **Auteurs :** Aabir Hachlafi & Abderrahmane Borj (EMSI · Projet 6)
- **Date :** 2026
- **Type :** Pipeline hybride combinant traitement géométrique 3D (Open3D), photogrammétrie Structure from Motion (COLMAP) et rendu neuronal explicite (3D Gaussian Splatting).

## 2. Usages prévus et hors périmètre
- **Usage prévu :** génération pédagogique de voxels et nuages de points depuis ModelNet10, reconstruction 3D d'objets statiques (Middlebury Temple) sur GPU Kaggle, compression mesurable et visualisation WebGL.
- **Hors périmètre :** scènes dynamiques en mouvement, applications médicales ou métrologie industrielle critique, usage commercial (licence Graphdeco INRIA non commerciale).

## 3. Données utilisées
- **Génération 3D :** sous-ensemble de 5 catégories *ModelNet10* (`chair`, `table`, `sofa`, `airplane`, `bed`).
- **Reconstruction 3D :** *Middlebury Temple* (`TempleRing` 47 vues, `Temple` 312 vues, `TempleSparseRing` 16 vues, 640×480).

## 4. Ressources de calcul & contrainte VRAM (≤ 12 Go)
- **Génération & compression :** CPU local standard (< 500 Mo RAM, < 0,5 s par opération).
- **Reconstruction COLMAP + 3DGS :** Kaggle Notebook avec **GPU NVIDIA T4** (utilisation mémoire mesurée sur `TempleRing` 640×480 : **~3 à 5 Go de VRAM**, largement sous le plafond de **12 Go VRAM**).

## 5. Métriques d'évaluation
- Temps de génération serveur (`ms`) et nombre de primitives (voxels / points / Gaussiennes).
- Fidélité visuelle de reconstruction (`PSNR` en dB sur les vues de test).
- Réduction de taille disque (`.ply` compressé et `.ply.gz`) en pourcentage.
- Temps de chargement et fluidité de rendu navigateur (`FPS` mesurés en direct).

## 6. Limites connues
- Le 3DGS suppose une scène statique et une luminosité constante.
- La suppression des harmoniques sphériques (`SH 3 → 0`) réduit fortement la taille (-72,6 %) mais supprime les reflets dépendant de l'angle de vue.
- Les variantes très clairsemées (`TempleSparseRing`, 16 vues) nécessitent la calibration optique fournie pour éviter les trous géométriques.
