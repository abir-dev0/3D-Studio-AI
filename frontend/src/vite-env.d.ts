/// <reference types="vite/client" />

declare module '@mkkellogg/gaussian-splats-3d' {
  const GaussianSplats3D: any;
  export default GaussianSplats3D;
  export const Viewer: any;
  export const SceneFormat: {
    Splat: number;
    KSplat: number;
    Ply: number;
    Spz: number;
  };
  export const LogLevel: {
    None: number;
    Info: number;
    Debug: number;
  };
}
