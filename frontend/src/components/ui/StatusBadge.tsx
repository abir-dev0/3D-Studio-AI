import React from 'react';

const STYLES: Record<string, string> = {
  completed: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  bundle_ready: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  uploading: 'border-slate-600/60 bg-slate-800/70 text-slate-300',
};

const LABELS: Record<string, string> = {
  completed: 'Terminé',
  bundle_ready: 'ZIP prêt pour Kaggle',
  uploading: 'Photos en attente',
};

export const StatusBadge: React.FC<{ status: string }> = ({ status }) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
      STYLES[status] ?? 'border-slate-700 bg-slate-800 text-slate-300'
    }`}
  >
    <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
    {LABELS[status] ?? status}
  </span>
);
