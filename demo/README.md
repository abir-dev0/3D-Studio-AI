# Démonstration Interactive — 3D Studio AI

## 1. Lancement rapide de la démonstration (Windows)

Exécutez le script depuis la racine du dépôt :

```powershell
.\demo\launch_demo.ps1
```

Ou démarrez manuellement les deux serveurs :

```powershell
# Terminal 1 — Backend FastAPI
cd backend
.\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000 --reload

# Terminal 2 — Frontend React + Three.js
cd frontend
npm run dev
```

Ouvrez ensuite **http://127.0.0.1:5173** *(ou `5174` si le port `5173` est occupé)*.

---

## 2. Scénario de démonstration en direct (60–90 secondes)

1. **Accueil (`/`)** : vue d'ensemble du projet et vérification de la connexion au serveur FastAPI.
2. **Génération 3D (`/generation`)** :
   - Générer **Chaise** en mode **Voxels (24³)** → tourner/zoomer dans Three.js.
   - Générer **Avion** en mode **Nuage de points (2 048 points, Poisson-disk)** → télécharger le `.PLY`.
3. **Reconstruction 3D (`/reconstruction`)** :
   - Charger **Middlebury TempleRing (47 vues · 11 Mo)** en un clic et parcourir les vues 640×480.
   - Importer le modèle reconstruit (`point_cloud_web.ply` ou `point_cloud.ply` + `metrics.json`) issu de Kaggle GPU et naviguer en 3D.
4. **Compression (`/compression`)** :
   - Compresser un modèle généré ou reconstruit et observer la réduction de taille (`.ply` / `.ply.gz`), le temps de traitement et les **FPS réels** mesurés dans le navigateur.

---

## 3. Courte vidéo de démonstration

Placez votre enregistrement d'écran compressé (< 15 Mo, format `.mp4`, 60–90 secondes) dans ce dossier sous le nom `demo_3d_studio_ai.mp4` (ou ajoutez le lien hébergé dans ce fichier si le fichier dépasse 20 Mo).
