import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Box, Camera, Gauge } from 'lucide-react';

const MODULES = [
  {
    to: '/generation',
    title: '1. Génération 3D',
    description:
      'Générez des formes 3D en voxels ou en nuages de points à partir d’un sous-ensemble ModelNet10, visualisez-les en 3D et exportez en .PLY / .OBJ.',
    icon: Box,
    accent: 'text-sky-400',
    cta: 'Ouvrir Génération 3D',
  },
  {
    to: '/reconstruction',
    title: '2. Reconstruction 3D',
    description:
      'Chargez le jeu de données multi-vues Middlebury Temple, lancez COLMAP + 3D Gaussian Splatting sur Kaggle GPU puis visualisez la scène reconstruite.',
    icon: Camera,
    accent: 'text-emerald-400',
    cta: 'Ouvrir Reconstruction 3D',
  },
  {
    to: '/compression',
    title: '3. Compression & Évaluation',
    description:
      'Compressez un modèle 3D généré ou reconstruit, puis comparez la taille des fichiers, le temps de traitement et les FPS de rendu.',
    icon: Gauge,
    accent: 'text-amber-400',
    cta: 'Ouvrir Compression',
  },
];

export const HomePage: React.FC = () => {
  return (
    <div className="space-y-8 py-2">
      <div className="studio-card p-6 sm:p-8">
        <span className="inline-block rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-300">
          Projet 6 · Génération et Reconstruction 3D
        </span>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-100">
          3D Studio AI
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-400">
          Plateforme dédiée à la génération de formes 3D (voxels et nuages de points avec Open3D),
          à la reconstruction de scènes réelles par COLMAP et 3D Gaussian Splatting, et à
          l’évaluation de la compression et des performances de rendu WebGL.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {MODULES.map(({ to, title, description, icon: Icon, accent, cta }) => (
          <Link
            key={to}
            to={to}
            className="studio-card group flex flex-col justify-between p-6 transition-colors hover:border-sky-500/40"
          >
            <div>
              <div className={`inline-flex rounded-lg border border-slate-800 bg-obsidian-950 p-2.5 ${accent}`}>
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-slate-100">{title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{description}</p>
            </div>
            <div className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-sky-400 group-hover:text-sky-300">
              {cta}
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
};
