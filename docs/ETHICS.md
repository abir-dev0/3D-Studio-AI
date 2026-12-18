# Réflexion Éthique et Responsable — 3D Studio AI

## 1. Vie privée et consentement lors de la numérisation 3D
La reconstruction 3D à partir d'images réelles peut capturer des personnes, des lieux privés ou des objets protégés. Pour garantir un cadre respectueux :
- Ce projet s'appuie sur le jeu de données académique public **Middlebury Temple** (reproduction en plâtre d'un monument antique), évitant toute capture involontaire de données personnelles ou biométriques.
- Dans un déploiement réel avec photos personnelles, un consentement explicite des personnes visibles et le floutage automatique des visages/plaques doivent être exigés avant tout traitement.

## 2. Patrimoine culturel et propriété intellectuelle
- Le *Temple des Dioscures* (Agrigente) illustre l'intérêt positif de la 3D pour la **préservation du patrimoine culturel** et l'accessibilité éducative.
- Le respect strict des licences logicielles (notamment la licence recherche non commerciale de **Graphdeco INRIA 3DGS**) et la citation systématique des jeux de données (**ModelNet10**, **Middlebury MVS**) sont documentés dans `docs/LICENSES.md`.

## 3. Impact environnemental et sobriété numérique
- L'entraînement de modèles 3D neuronaux sur GPU consomme de l'énergie. Nos choix techniques réduisent cet impact :
  - Utilisation de `TempleRing` (47 vues en `640×480`) plutôt que des scènes 4K massives → entraînement rapide en quelques minutes et < 6 Go de VRAM.
  - **Compression explicite** (élagage par opacité + réduction SH + Gzip) réduisant de **>75 % à >90 %** le volume transféré et stocké, diminuant la bande passante et la consommation GPU côté navigateur.

## 4. Transparence et reproductibilité scientifique
- **Aucune donnée ni métrique simulée :** tous les temps, tailles, comptes de primitives et FPS affichés dans l'application et le rapport proviennent d'exécutions réelles.
- **Séparation stricte des variantes Middlebury :** aucune fuite de données entre `Temple`, `TempleRing` et `TempleSparseRing`.
