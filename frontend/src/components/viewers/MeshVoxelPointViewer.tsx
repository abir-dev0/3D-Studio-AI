import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Grid, OrbitControls } from '@react-three/drei';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { PLYLoader } from 'three/examples/jsm/loaders/PLYLoader.js';
import { Grid3x3, Maximize2, Minimize2, RotateCcw, Sparkles } from 'lucide-react';
import type { GeometryPreview, PointCloudPreview, VoxelPreview } from '../../types';

interface ViewerMetrics {
  loadTimeMs: number;
  fps: number;
}

interface MeshVoxelPointViewerProps {
  preview?: GeometryPreview | null;
  fileUrl?: string | null;
  fileFormat?: 'obj' | 'ply' | string;
  heightClass?: string;
  onMetrics?: (metrics: ViewerMetrics) => void;
}

const FpsTracker: React.FC<{ onFps: (fps: number) => void }> = ({ onFps }) => {
  const frames = useRef(0);
  const lastTime = useRef(performance.now());

  useFrame(() => {
    frames.current += 1;
    const now = performance.now();
    const dt = now - lastTime.current;
    if (dt >= 750) {
      const fps = Math.round((frames.current * 1000) / dt);
      onFps(fps);
      frames.current = 0;
      lastTime.current = now;
    }
  });
  return null;
};

const InstancedVoxels: React.FC<{ data: VoxelPreview; wireframe: boolean }> = ({
  data,
  wireframe,
}) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const count = data.centers.length;

  useEffect(() => {
    const inst = meshRef.current;
    if (!inst || count === 0) return;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const scale = data.voxel_size * 0.94;

    for (let i = 0; i < count; i++) {
      const [x, y, z] = data.centers[i];
      dummy.position.set(x, y, z);
      dummy.scale.set(scale, scale, scale);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);

      const [r, g, b] = data.colors[i] ?? [0.22, 0.74, 0.97];
      color.setRGB(r, g, b);
      inst.setColorAt(i, color);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  }, [data, count]);

  if (count === 0) return null;

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial
        roughness={0.35}
        metalness={0.18}
        wireframe={wireframe}
      />
    </instancedMesh>
  );
};

const PointCloudObject: React.FC<{ data: PointCloudPreview; pointSize: number }> = ({
  data,
  pointSize,
}) => {
  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const n = data.points.length;
    const positions = new Float32Array(n * 3);
    const colors = new Float32Array(n * 3);

    for (let i = 0; i < n; i++) {
      positions[i * 3] = data.points[i][0];
      positions[i * 3 + 1] = data.points[i][1];
      positions[i * 3 + 2] = data.points[i][2];
      const c = data.colors[i] ?? [0.22, 0.74, 0.97];
      colors[i * 3] = c[0];
      colors[i * 3 + 1] = c[1];
      colors[i * 3 + 2] = c[2];
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeBoundingSphere();
    return geo;
  }, [data]);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  return (
    <points geometry={geometry}>
      <pointsMaterial
        size={pointSize}
        vertexColors
        sizeAttenuation
        transparent
        opacity={0.95}
      />
    </points>
  );
};

const RemoteObjOrPly: React.FC<{
  url: string;
  format: string;
  wireframe: boolean;
  pointSize: number;
  onLoaded: (loadTimeMs: number) => void;
  onError: (msg: string) => void;
}> = ({ url, format, wireframe, pointSize, onLoaded, onError }) => {
  const [objGroup, setObjGroup] = useState<THREE.Object3D | null>(null);
  const [plyGeometry, setPlyGeometry] = useState<THREE.BufferGeometry | null>(null);
  const [plyHasFaces, setPlyHasFaces] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const t0 = performance.now();
    setObjGroup(null);
    setPlyGeometry(null);

    if (format === 'obj') {
      const loader = new OBJLoader();
      loader.load(
        url,
        (group) => {
          if (cancelled) return;
          const box = new THREE.Box3().setFromObject(group);
          const center = box.getCenter(new THREE.Vector3());
          const size = box.getSize(new THREE.Vector3());
          const maxDim = Math.max(size.x, size.y, size.z, 1e-4);
          group.position.sub(center);
          group.scale.setScalar(1.1 / maxDim);
          group.traverse((child) => {
            if ((child as THREE.Mesh).isMesh) {
              (child as THREE.Mesh).material = new THREE.MeshStandardMaterial({
                color: new THREE.Color('#38bdf8'),
                roughness: 0.42,
                metalness: 0.2,
                wireframe,
                side: THREE.DoubleSide,
              });
            }
          });
          setObjGroup(group);
          onLoaded(Math.round((performance.now() - t0) * 100) / 100);
        },
        undefined,
        (err) => {
          if (!cancelled) onError(`Impossible de charger le modèle OBJ.`);
        }
      );
    } else {
      const loader = new PLYLoader();
      loader.load(
        url,
        (geometry) => {
          if (cancelled) return;
          geometry.computeBoundingBox();
          if (geometry.boundingBox) {
            const center = geometry.boundingBox.getCenter(new THREE.Vector3());
            const size = geometry.boundingBox.getSize(new THREE.Vector3());
            const maxDim = Math.max(size.x, size.y, size.z, 1e-4);
            geometry.translate(-center.x, -center.y, -center.z);
            geometry.scale(1.1 / maxDim, 1.1 / maxDim, 1.1 / maxDim);
          }
          const hasFaces = geometry.index !== null && geometry.index.count > 0;
          if (hasFaces) {
            geometry.computeVertexNormals();
          }
          setPlyHasFaces(hasFaces);
          setPlyGeometry(geometry);
          onLoaded(Math.round((performance.now() - t0) * 100) / 100);
        },
        undefined,
        (err) => {
          if (!cancelled) onError(`Impossible de charger le modèle PLY.`);
        }
      );
    }

    return () => {
      cancelled = true;
    };
  }, [url, format]);

  useEffect(() => {
    if (!objGroup) return;
    objGroup.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
        if (mat) mat.wireframe = wireframe;
      }
    });
  }, [objGroup, wireframe]);

  useEffect(() => {
    return () => {
      plyGeometry?.dispose();
    };
  }, [plyGeometry]);

  if (objGroup) {
    return <primitive object={objGroup} />;
  }

  if (plyGeometry) {
    const hasColors = Boolean(plyGeometry.getAttribute('color'));
    if (plyHasFaces) {
      return (
        <mesh geometry={plyGeometry}>
          <meshStandardMaterial
            color={hasColors ? '#ffffff' : '#38bdf8'}
            vertexColors={hasColors}
            roughness={0.38}
            metalness={0.18}
            wireframe={wireframe}
            side={THREE.DoubleSide}
          />
        </mesh>
      );
    }
    return (
      <points geometry={plyGeometry}>
        <pointsMaterial
          size={pointSize}
          color={hasColors ? '#ffffff' : '#38bdf8'}
          vertexColors={hasColors}
          sizeAttenuation
        />
      </points>
    );
  }

  return null;
};

const CameraController: React.FC<{ resetTick: number }> = ({ resetTick }) => {
  const { camera } = useThree();
  const controlsRef = useRef<any>(null);

  useEffect(() => {
    if (resetTick === 0) return;
    camera.position.set(1.55, 1.15, 1.55);
    camera.lookAt(0, 0, 0);
    if (controlsRef.current) {
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
    }
  }, [resetTick, camera]);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.07}
      minDistance={0.3}
      maxDistance={12}
    />
  );
};

export const MeshVoxelPointViewer: React.FC<MeshVoxelPointViewerProps> = ({
  preview,
  fileUrl,
  fileFormat = 'ply',
  heightClass = 'h-[480px]',
  onMetrics,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [wireframe, setWireframe] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [pointSize, setPointSize] = useState(0.022);
  const [fps, setFps] = useState<number>(0);
  const [loadTimeMs, setLoadTimeMs] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [resetTick, setResetTick] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    setError(null);
    if (preview) {
      setLoadTimeMs(12);
    }
  }, [preview, fileUrl]);

  useEffect(() => {
    if (loadTimeMs !== null && fps > 0 && onMetrics) {
      onMetrics({ loadTimeMs, fps });
    }
  }, [fps, loadTimeMs, onMetrics]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      await containerRef.current.requestFullscreen();
    } else {
      await document.exitFullscreen();
    }
  };

  const isPointMode =
    preview?.type === 'point_cloud' || (!preview && fileFormat === 'ply');

  return (
    <div
      ref={containerRef}
      className={`relative w-full ${isFullscreen ? 'h-screen' : heightClass} overflow-hidden rounded-xl border border-slate-800 bg-[#060911]`}
    >
      <Canvas
        camera={{ position: [1.55, 1.15, 1.55], fov: 45, near: 0.01, far: 100 }}
        dpr={[1, 2]}
      >
        <color attach="background" args={['#060911']} />
        <ambientLight intensity={0.65} />
        <directionalLight position={[4, 6, 5]} intensity={1.25} />
        <directionalLight position={[-4, -2, -4]} intensity={0.45} color="#7dd3fc" />

        {showGrid && (
          <Grid
            position={[0, -0.6, 0]}
            args={[6, 6]}
            cellSize={0.25}
            cellThickness={0.5}
            cellColor="#172033"
            sectionSize={1}
            sectionThickness={1}
            sectionColor="#24324d"
            fadeDistance={9}
            fadeStrength={1.5}
          />
        )}

        {preview?.type === 'voxel' && (
          <InstancedVoxels data={preview} wireframe={wireframe} />
        )}
        {preview?.type === 'point_cloud' && (
          <PointCloudObject data={preview} pointSize={pointSize} />
        )}
        {!preview && fileUrl && (
          <RemoteObjOrPly
            url={fileUrl}
            format={fileFormat}
            wireframe={wireframe}
            pointSize={pointSize}
            onLoaded={(ms) => setLoadTimeMs(ms)}
            onError={(msg) => setError(msg)}
          />
        )}

        <CameraController resetTick={resetTick} />
        <FpsTracker onFps={setFps} />
      </Canvas>

      {/* Top-left Telemetry HUD */}
      <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap items-center gap-2">
        <span className="rounded-md border border-slate-800 bg-obsidian-950/85 px-2.5 py-1 font-mono text-[11px] text-slate-300 backdrop-blur">
          {fps > 0 ? `${fps} FPS` : '...'}
        </span>
      </div>

      {/* Top-right Controls */}
      <div className="absolute right-3 top-3 flex items-center gap-1.5">
        {isPointMode && (
          <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-obsidian-950/85 px-2.5 py-1 text-[11px] text-slate-300 backdrop-blur">
            <Sparkles className="h-3.5 w-3.5 text-sky-400" />
            <span>Taille</span>
            <input
              type="range"
              min={0.008}
              max={0.05}
              step={0.002}
              value={pointSize}
              onChange={(e) => setPointSize(parseFloat(e.target.value))}
              className="w-16 accent-sky-400"
            />
          </div>
        )}
        {!isPointMode && (
          <button
            type="button"
            onClick={() => setWireframe((v) => !v)}
            className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium backdrop-blur transition-colors ${
              wireframe
                ? 'border-sky-500/40 bg-sky-500/20 text-sky-200'
                : 'border-slate-800 bg-obsidian-950/85 text-slate-300 hover:bg-obsidian-800'
            }`}
            title="Mode filaire"
          >
            Filaire
          </button>
        )}
        <button
          type="button"
          onClick={() => setShowGrid((v) => !v)}
          className={`rounded-lg border p-1.5 backdrop-blur transition-colors ${
            showGrid
              ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
              : 'border-slate-800 bg-obsidian-950/85 text-slate-400 hover:text-slate-200'
          }`}
          title="Afficher / masquer la grille"
        >
          <Grid3x3 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setResetTick((v) => v + 1)}
          className="rounded-lg border border-slate-800 bg-obsidian-950/85 p-1.5 text-slate-300 backdrop-blur hover:bg-obsidian-800"
          title="Réinitialiser la vue"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={toggleFullscreen}
          className="rounded-lg border border-slate-800 bg-obsidian-950/85 p-1.5 text-slate-300 backdrop-blur hover:bg-obsidian-800"
          title="Plein écran"
        >
          {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </button>
      </div>

      {/* Bottom Controls Hint */}
      <div className="pointer-events-none absolute bottom-3 left-3 rounded-md border border-slate-800/80 bg-obsidian-950/75 px-2.5 py-1 text-[11px] text-slate-400 backdrop-blur">
        Clic gauche : pivoter · Clic droit : déplacer · Molette : zoomer
      </div>

      {error && (
        <div className="absolute inset-0 flex items-center justify-center bg-obsidian-950/90 p-6 text-center">
          <div className="max-w-md rounded-lg border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
            {error}
          </div>
        </div>
      )}
    </div>
  );
};
