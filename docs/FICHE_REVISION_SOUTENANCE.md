# Fiche de Révision pour la Soutenance — 3D Studio AI

**Projet Académique 6 : Génération et Reconstruction 3D**  
*Vision par Ordinateur · Intelligence Artificielle · Infographie 3D WebGL*

---

## 1. Pitch d'ouverture (2 minutes devant le jury)

> « Bonjour Madame/Monsieur le Professeur. Je vous présente **3D Studio AI**, une plateforme web full-stack réalisée dans le cadre du Projet 6 sur la **Génération et la Reconstruction 3D**.  
>
> Mon objectif était de réunir dans un même outil concret deux grands axes de la vision par ordinateur 3D :
> 1. La **génération de représentations 3D** (grilles de **voxels** et **nuages de points**) à partir de maillages réels de type **ModelNet10**, traités côté serveur avec **Open3D** et **Trimesh**.
> 2. La **reconstruction d'objets réels** à partir de photos smartphone par **3D Gaussian Splatting (3DGS)**, en combinant **COLMAP** et l'implémentation officielle de **Graphdeco INRIA** sur **Kaggle GPU**, ainsi qu'un module complet de **compression et d'évaluation des performances**.
>
> Sur le plan technique, j'ai construit une architecture 3-tiers : un frontend **React / TypeScript / Three.js / React Three Fiber** enrichi d'un moteur **3DGS WebGL dédié** (`@mkkellogg/gaussian-splats-3d`), un backend **FastAPI / SQLite / Open3D**, et **trois notebooks Kaggle** pour les calculs CUDA.  
>
> Toutes les mesures sont réelles : par exemple, la voxélisation d'une chaise en `24³` s'exécute en **~127 ms**, l'échantillonnage Poisson-disk de 2 048 points en **~564 ms**, et notre pipeline de compression 3DGS réduit la taille d'un fichier `.ply` de **-77,6 %** (et jusqu'à **-92,4 %** avec Gzip) tout en restant directement visualisable en WebGL. »

---

## 2. Comment le projet a été réalisé (étape par étape)

### Étape 1 — Architecture & Persistance
- **Séparation claire en 6 dossiers** : `frontend/`, `backend/`, `kaggle/`, `data/`, `outputs/`, `docs/`.
- **Base de données SQLite + SQLAlchemy 2.0** (`studio3d.db`) avec 6 tables :
  - `projects` (métadonnées et statut),
  - `model_assets` (fichiers `.ply`/`.obj`/`.ply.gz`, taille, sommets/Gaussiennes, degré SH, FPS mesuré),
  - `reconstruction_images` (photos smartphone validées),
  - `processing_jobs` (suivi de statut non bloquant),
  - `compression_experiments` (comparaisons avant/après),
  - `activity_logs` (historique des actions).
- **Choix de Python 3.11** dans un environnement virtuel (`backend/.venv`) afin de disposer des wheels officiels d'**Open3D 0.18** sous Windows.

### Étape 2 — Génération 3D réelle (Voxels & Nuages de Points)
- Préparation d'un catalogue de 10 catégories **ModelNet10** (`chair`, `table`, `sofa`, `airplane`, `bed`, `desk`, `monitor`, `dresser`, `nightstand`, `bathtub`) avec prise en charge automatique d'un dossier local `data/modelnet10/` s'il contient des fichiers `.off`.
- **Normalisation** de chaque maillage dans un cube unitaire centré à l'origine.
- **Voxels** (`POST /api/generation/voxels`) : `o3d.geometry.VoxelGrid.create_from_triangle_mesh` puis assemblage vectorisé en maillage de cubes pour l'export `.ply` et `.obj`, et rendu GPU ultra-fluide via `THREE.InstancedMesh`.
- **Nuages de points** (`POST /api/generation/point-cloud`) : échantillonnage **Poisson-disk** (distribution homogène *blue-noise*) ou **uniforme** pour `1024`, `2048` ou `4096` points + estimation des normales + calcul de distance moyenne au plus proche voisin.
- **Problème réel résolu** : sous Windows, l'écrivain C++ d'Open3D échoue sur les chemins contenant des accents (`Ingénieur`). J'ai résolu ce problème en gardant Open3D pour les calculs géométriques en mémoire et en effectuant la lecture/écriture disque via **Plyfile** et **Trimesh** (compatibles Unicode).

### Étape 3 — Reconstruction 3D Gaussian Splatting (Workflow honnête Local ↔ Kaggle)
- Upload multi-photos JPG/PNG validé avec **Pillow** (format, intégrité, dimensions, suppression possible avant lancement, seuil minimal pour SfM).
- Comme l'entraînement 3DGS (`diff-gaussian-rasterization`) nécessite un **GPU CUDA** absent en local, le backend génère un **bundle `.zip`** (photos normalisées + `project_manifest.json`) et fait passer le projet au statut `awaiting_external_gpu`.
- Le notebook `kaggle/reconstruction_3dgs.ipynb` exécute sur Kaggle (GPU T4/P100) : préparation EXIF → **COLMAP** (`feature_extractor`, `exhaustive_matcher`, `mapper`, `image_undistorter`) → entraînement officiel **Graphdeco INRIA** → calcul **PSNR / SSIM / LPIPS** → export `point_cloud.ply` + `metrics.json`.
- À la réimportation (`POST /api/reconstruction/{id}/import-result`), le backend **inspecte l'en-tête binaire du `.ply`** pour vérifier la présence des attributs 3DGS obligatoires (`x, y, z, opacity, scale_0..2, rot_0..3`) et refuse tout fichier invalide.

### Étape 4 — Visionneuse 3D Unifiée
- **Three.js + React Three Fiber + Drei** pour les maillages `.obj`, voxels instanciés et nuages de points `.ply` standard.
- **`@mkkellogg/gaussian-splats-3d`** pour les fichiers `.ply` 3DGS (tri par profondeur, projection des ellipses 3D anisotropes, évaluation des Harmoniques Sphériques, mesure du temps de chargement et des **FPS réels** remontés au backend).

### Étape 5 — Compression & Évaluation Mesurable
- Opérations réelles sur le buffer binaire `.ply` :
  1. **Élagage par opacité** : conversion du logit via sigmoïde $\sigma(\alpha) = \frac{1}{1 + e^{-\alpha}}$ et suppression des artefacts transparents sous le seuil.
  2. **Filtrage d'échelles aberrantes** : rejet des Gaussiennes au-delà du percentile max + option de conservation par score d'importance $\sigma(\alpha) \cdot V^{1/3}$.
  3. **Troncature des Harmoniques Sphériques (SH)** : passage de SH degré 3 (62 flottants/splat) à SH degré 0 (17 flottants/splat, soit **-72,6 %** par Gaussienne) tout en restant 100 % compatible avec le viewer WebGL.
  4. **Quantification FP16** (sur les attributs photométriques/échelles, en gardant `x, y, z` en `float32`) + **archive `.ply.gz`**.

### Étape 6 — Validation & Qualité
- Suite de tests automatisés **`pytest`** (`backend/tests/test_api.py`) couvrant tout le cycle API.
- Vérification TypeScript stricte et build de production **`tsc -b && vite build`**.
- Validation des 3 notebooks Kaggle via **`nbformat.validate()`** sans sorties factices.

---

## 3. Scénario de démonstration en direct (3 minutes)

1. **Tableau de bord (`/`)** : montrer l'indicateur `Serveur : En ligne`, les 6 KPI réels et les graphiques.
2. **Génération 3D (`/generation`)** : générer une **Chaise en Voxels (`24³`)**, la faire tourner en 3D, puis générer un **Avion en Nuage de points (`2 048`)** et montrer les boutons d'export `.PLY` / `.OBJ`.
3. **Visionneuse 3D (`/viewer`)** : ouvrir la scène 3DGS de référence (12 000 Gaussiennes), montrer le compteur de FPS et la fluidité de l'orbite/zoom.
4. **Compression (`/compression`)** : cliquer sur **Optimiser** (SH 0 + FP16 + Gzip), montrer le gain réel (`-77,6 %` en PLY, `-92,4 %` en `.gz`) et basculer entre **Original** et **Compressé** dans la visionneuse 3DGS.
5. **Reconstruction (`/reconstruction`)** : expliquer le pipeline en 5 étapes, le téléchargement du ZIP pour Kaggle et l'import du `.ply` issu de `kaggle/reconstruction_3dgs.ipynb`.
6. **Mes projets (`/projects`)** : montrer la persistance SQLite, le filtrage, le téléchargement et la suppression.

---

## 4. Questions probables du professeur à la soutenance & Réponses suggérées

### A. Vision par Ordinateur & Représentations 3D

**Q1. Quelle est la différence entre un Voxel, un Nuage de Points, un Maillage (Mesh) et le 3D Gaussian Splatting ?**
> **Réponse :**
> - **Maillage (Mesh `.obj`)** : surface décrite par des sommets et des triangles ; précis mais topologie rigide.
> - **Voxel** : grille 3D régulière de cubes (l'équivalent 3D du pixel) ; simple pour les CNN 3D, mais consommation mémoire cubique en $O(N^3)$.
> - **Nuage de points (Point Cloud)** : ensemble non structuré de coordonnées $(x, y, z)$ ; léger et issu directement de capteurs LiDAR/SfM, mais sans surface continue.
> - **3D Gaussian Splatting (3DGS)** : ensemble de primitives 3D elliptiques (Gaussiennes) définies par une position, une matrice de covariance (échelle + rotation par quaternion), une opacité et une couleur directionnelle (Harmoniques Sphériques). Cela permet un rendu photoréaliste temps réel par rastérisation différentiable.

**Q2. Pourquoi proposez-vous l'échantillonnage *Poisson-disk* en plus de l'échantillonnage *uniforme* pour les nuages de points ?**
> **Réponse :** L'échantillonnage uniforme choisit des points aléatoirement sur les triangles proportionnellement à leur aire, ce qui peut créer des paquets et des trous locaux. L'échantillonnage *Poisson-disk* impose une distance minimale entre deux points voisins, ce qui donne une couverture homogène (*blue-noise*) beaucoup plus fidèle à la géométrie pour un même budget de `1024` ou `2048` points.

**Q3. Quel est le rôle exact de COLMAP dans la reconstruction 3DGS ?**
> **Réponse :** Le 3D Gaussian Splatting ne sait pas deviner d'où ont été prises les photos. **COLMAP** réalise la *Structure from Motion (SfM)* : il extrait des points clés SIFT, les apparie entre les images, estime les paramètres intrinsèques (focale, distorsion) et extrinsèques (position et orientation 6-DoF de chaque caméra) via *Bundle Adjustment*, et produit un **nuage de points 3D épars** qui sert d'initialisation aux Gaussiennes.

**Q4. Quelle est la différence entre le 3D Gaussian Splatting et les NeRF ?**
> **Réponse :** Un **NeRF** représente la scène implicitement dans les poids d'un réseau de neurones (MLP) et nécessite de lancer des rayons (*ray marching*) avec des dizaines d'évaluations par pixel, ce qui rend le rendu lent. Le **3DGS** est une représentation **explicite** par Gaussiennes 3D projetées sur l'écran par rastérisation GPU : l'entraînement est beaucoup plus rapide et le rendu atteint facilement **30 à 120+ FPS** en temps réel, même dans un navigateur WebGL.

**Q5. Que mesurent les métriques PSNR, SSIM et LPIPS dans le notebook de reconstruction ?**
> **Réponse :** On écarte une partie des photos (par ex. 1 image sur 8 avec `--eval`) pour comparer les vues rendues par le modèle 3DGS aux vraies photos :
> - **PSNR (dB)** : rapport signal sur bruit basé sur l'erreur quadratique moyenne pixel par pixel (plus c'est élevé, mieux c'est ; >25–30 dB est bon).
> - **SSIM (0 à 1)** : similarité structurelle (luminance, contraste, structure ; proche de 1 = très fidèle).
> - **LPIPS** : distance perceptuelle mesurée via des couches profondes de réseau convolutif (plus c'est bas, plus le rendu est fidèle à l'œil humain).

**Q6. Pourquoi ne pas utiliser simplement `THREE.PLYLoader` pour afficher un modèle 3D Gaussian Splatting ?**
> **Réponse :** Un fichier `.ply` 3DGS stocke des attributs spécialisés (opacités en logit, échelles logarithmiques, quaternions de rotation, 48 coefficients d'Harmoniques Sphériques). `THREE.PLYLoader` ne lit que `(x, y, z)` et affiche un nuage de points bruts sans transparence ni forme elliptique. J'ai donc intégré un moteur dédié (**`@mkkellogg/gaussian-splats-3d`**) qui trie les splats par profondeur et calcule leur projection gaussienne anisotrope en WebGL.

---

### B. Compression & Performances

**Q7. Comment fonctionne votre élagage (*pruning*) des Gaussiennes ?**
> **Réponse :** L'opacité stockée dans un `.ply` Graphdeco est un logit $\alpha \in ]-\infty, +\infty[$. J'applique d'abord la sigmoïde $\sigma(\alpha) = \frac{1}{1 + e^{-\alpha}} \in ]0, 1[$ puis j'élimine les Gaussiennes quasi invisibles sous un seuil configurable (souvent des artefacts flottants créés pendant l'entraînement). J'ajoute un filtrage par percentile sur l'axe maximal $\max(\exp(s_i))$ pour supprimer les Gaussiennes géantes dégénérées, et un filtrage optionnel par importance $\sigma(\alpha) \cdot V^{1/3}$.

**Q8. Que sont les Harmoniques Sphériques (SH) et pourquoi leur réduction fait-elle autant baisser la taille ?**
> **Réponse :** Les Harmoniques Sphériques modélisent les effets de lumière dépendant de l'angle de vue (reflets spéculaires). Au degré 3 (par défaut dans Graphdeco), cela représente **45 flottants `f_rest_*` sur 62 par Gaussienne** (~72,6 % du fichier !). En tronquant au degré 0 (`SH 0`), on conserve la couleur diffuse de base (`f_dc_0..2`) tout en divisant la taille du fichier par plus de 3,5 avec une perte visuelle très faible sur des objets peu spéculaires.

**Q9. Pourquoi gardez-vous les positions `(x, y, z)` en `float32` lors de la quantification `float16` ?**
> **Réponse :** En `float16`, la précision spatiale devient insuffisante dès que la scène s'étend sur plusieurs mètres, ce qui provoque un décalage géométrique (escalier ou tremblement des surfaces). En quantifiant uniquement les attributs photométriques/échelles en demi-précision tout en préservant `(x, y, z)` en `float32`, on réduit l'entropie pour la compression Gzip sans dégrader la géométrie.

**Q10. Comment mesurez-vous les FPS et le temps de chargement ? Sont-ils simulés ?**
> **Réponse :** Non, aucune métrique n'est simulée. Le temps de chargement serveur est mesuré par `time.perf_counter()` lors de la lecture réelle du `.ply`, et le temps de chargement navigateur + les FPS sont mesurés directement dans la boucle `requestAnimationFrame` du moteur WebGL (`GaussianSplatViewer.tsx`), puis sauvegardés via `POST /api/performance/{id}/benchmark`.

---

### C. Architecture Logicielle, Kaggle & Choix Techniques

**Q11. Pourquoi avoir externalisé COLMAP et 3DGS sur Kaggle plutôt que de les lancer directement depuis FastAPI ?**
> **Réponse :** L'entraînement 3DGS officiel repose sur des noyaux CUDA C++ (`diff-gaussian-rasterization`, `simple-knn`) qui exigent un GPU NVIDIA avec suffisamment de VRAM (ex. T4 ou P100 sur Kaggle). De plus, Kaggle n'offre pas d'API de calcul synchrone permanente. L'application implémente donc un **workflow explicite, honnête et traçable** : validation locale des photos → export ZIP avec manifeste → exécution GPU reproductible dans `reconstruction_3dgs.ipynb` → réimportation et validation binaire du `.ply`.

**Q12. Comment évitez-vous de bloquer les requêtes HTTP lors d'opérations longues ?**
> **Réponse :** La base de données intègre une table `processing_jobs` avec des statuts d'avancement (`queued`, `awaiting_external_gpu`, `completed`, `failed`, pourcentage et étape courante) consultables via `GET /api/reconstruction/{id}/status`. L'interface suit ainsi l'état réel du pipeline en 5 étapes sans bloquer le serveur.

**Q13. Pourquoi avoir choisi FastAPI et SQLite plutôt que Django ou PostgreSQL ?**
> **Réponse :** **FastAPI** s'intègre naturellement avec l'écosystème IA Python (Open3D, NumPy, Trimesh), fournit une validation automatique via **Pydantic v2** et génère une documentation Swagger (`/docs`) prête pour les tests. **SQLite + SQLAlchemy** permet un déploiement local zéro-configuration tout en restant facilement migrable vers PostgreSQL en changeant simplement l'URL de connexion.

**Q14. Comment sécurisez-vous et validez-vous les fichiers uploadés par l'utilisateur ?**
> **Réponse :**
> - Pour les **photos** : vérification stricte des extensions (`.jpg`, `.jpeg`, `.png`), limite de taille (25 Mo/image), vérification d'intégrité réelle avec `Pillow` (`Image.verify()`), noms uniques UUID pour éviter l'écrasement ou la traversée de chemin, et contrôle du nombre minimal d'images avant export Kaggle.
> - Pour les **modèles 3DGS `.ply`** : limite de taille (500 Mo) et inspection binaire via `PlyData.read` vérifiant que toutes les propriétés Graphdeco requises (`x, y, z, opacity, scale_0..2, rot_0..3`) existent bien ; sinon le fichier est rejeté avec une erreur HTTP 400 et supprimé du disque.

**Q15. Quel problème technique concret avez-vous rencontré pendant le développement et comment l'avez-vous résolu ?**
> **Réponse :** Lors de l'exécution de ma suite de tests `pytest` sur Windows, `o3d.io.write_triangle_mesh` d'Open3D échouait silencieusement parce que le chemin du projet contenait un caractère accentué (`Ingénieur`) non géré par l'appel C++ `fopen()` interne d'Open3D. J'ai diagnostiqué le bug grâce aux tests automatisés et séparé le calcul géométrique (en mémoire dans Open3D) de l'écriture disque binaire (gérée par `plyfile` et `trimesh` en Python natif Unicode-safe). Ce test passe désormais à 100 %.

---

### D. Limites & Perspectives d'Amélioration

**Q16. Quelles sont les limites actuelles de votre application ?**
> **Réponse :**
> 1. La génération 3D actuelle transforme des maillages de référence (ModelNet10) plutôt qu'un réseau génératif profond texte-vers-3D entraîné from scratch (qui nécessiterait des centaines d'heures GPU).
> 2. Le transfert vers Kaggle reste manuel (téléchargement du ZIP et réimport du `.ply`) car Kaggle ne fournit pas de service worker GPU permanent.
> 3. La mesure PSNR/SSIM après compression nécessite les caméras de test COLMAP (elle est donc réalisée côté Kaggle plutôt que sur un `.ply` isolé).

**Q17. Quelles améliorations envisageriez-vous pour une V2 industrielle ?**
> **Réponse :**
> 1. Connecter un worker GPU cloud dédié (ex. Celery + Redis sur un serveur CUDA) pour automatiser COLMAP + 3DGS de bout en bout.
> 2. Exporter vers des formats compressés natifs WebGL modernes comme **`.ksplat`** ou **`.spz`** (streaming progressif) pour charger des scènes de plusieurs millions de splats sur mobile.
> 3. Intégrer un modèle génératif profond pré-entraîné (ex. *Point-E* ou *TripoSR* image-vers-3D) dans le Studio de Génération.

**Q18. Comment avez-vous vérifié que tout fonctionne réellement ?**
> **Réponse :** Par trois niveaux de validation :
> 1. Tests automatisés backend (`pytest` sur `backend/tests/test_api.py`) couvrant génération, reconstruction, rejet d'erreurs et compression.
> 2. Compilation stricte TypeScript et build de production frontend (`tsc -b && vite build`).
> 3. Tests d'intégration réels sur les serveurs en cours d'exécution (proxy Vite ↔ FastAPI) et vérification directe du parseur `@mkkellogg/gaussian-splats-3d` sur les fichiers `.ply` compressés en SH 0.

---

## 5. Aide-mémoire Express (à relire 5 min avant l'oral)

| Élément | Valeur / Outil à retenir |
| :--- | :--- |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, Three.js, R3F, Drei, `@mkkellogg/gaussian-splats-3d`, Recharts |
| **Backend** | Python 3.11, FastAPI, SQLite, SQLAlchemy 2.0, Pydantic v2, Open3D 0.18, Trimesh, NumPy, SciPy, Plyfile, Pillow |
| **GPU / IA** | Kaggle Notebooks (T4/P100), ModelNet10, COLMAP (SfM), Graphdeco INRIA 3DGS |
| **Nombre de pages** | 6 : Tableau de bord, Génération 3D, Reconstruction, Visionneuse 3D, Compression, Mes projets |
| **Tables SQLite** | 6 : `projects`, `model_assets`, `reconstruction_images`, `processing_jobs`, `compression_experiments`, `activity_logs` |
| **Attributs d'une Gaussienne (SH3)** | 62 flottants (248 octets) → 17 flottants (68 octets) en SH 0 (**-72,6 %**) |
| **Résultats mesurés** | Voxel Chair `24³` : **127,5 ms** (1 004 voxels) · Nuage 2048 pts : **564 ms** · Compression 3DGS : **-77,61 %** (`.ply`) / **-92,44 %** (`.ply.gz`) |
