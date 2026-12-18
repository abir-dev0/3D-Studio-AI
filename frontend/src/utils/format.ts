export function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || Number.isNaN(bytes)) return '—';
  if (bytes === 0) return '0 o';
  const units = ['o', 'Ko', 'Mo', 'Go'];
  let val = bytes;
  let idx = 0;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val.toFixed(idx === 0 ? 0 : 2)} ${units[idx]}`;
}

export function formatNumber(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  return n.toLocaleString('fr-FR');
}

export function formatModelType(modelType: string): string {
  switch (modelType) {
    case 'voxel':
      return 'Voxels';
    case 'point_cloud':
      return 'Nuage de points';
    case 'gaussian_splat':
      return '3D Gaussian Splatting';
    default:
      return modelType;
  }
}

const CATEGORY_LABELS: Record<string, string> = {
  chair: 'Chaise',
  table: 'Table',
  sofa: 'Canapé',
  airplane: 'Avion',
  bed: 'Lit',
};

export function formatCategory(cat: string): string {
  return CATEGORY_LABELS[cat.toLowerCase()] ?? cat;
}
