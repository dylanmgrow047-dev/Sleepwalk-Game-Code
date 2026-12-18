import { Suspense, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

export type ImportedModelName =
  | 'bookshelf'
  | 'barrel'
  | 'crate'
  | 'table_long'
  | 'desk'
  | 'chair'
  | 'candelabra'
  | 'torch'
  | 'chest'
  | 'banner'
  | 'pillar'
  | 'key';

const BASE = import.meta.env.BASE_URL ?? '/';

function modelUrl(name: ImportedModelName) {
  return `${BASE}models/${name}.glb`;
}

// Preload all 12 lightweight CC0 glb models in the background for instant room transitions
const ALL_MODELS: ImportedModelName[] = [
  'bookshelf',
  'barrel',
  'crate',
  'table_long',
  'desk',
  'chair',
  'candelabra',
  'torch',
  'chest',
  'banner',
  'pillar',
  'key',
];
for (const m of ALL_MODELS) {
  useGLTF.preload(modelUrl(m));
}

function GlbModelInner({
  name,
  position,
  rotation,
  scale = 1,
}: {
  name: ImportedModelName;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
}) {
  const { scene } = useGLTF(modelUrl(name));
  const cloned = useMemo(() => {
    const c = scene.clone(true);
    c.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.frustumCulled = true;
      }
    });
    return c;
  }, [scene]);

  return <primitive object={cloned} position={position} rotation={rotation} scale={scale} />;
}

/**
 * Renders an imported CC0 .glb 3D model cleanly with Suspense so the castle never stalls while loading.
 */
export function ImportedModel({
  name,
  position,
  rotation,
  scale = 1,
}: {
  name: ImportedModelName;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
}) {
  return (
    <Suspense fallback={null}>
      <GlbModelInner name={name} position={position} rotation={rotation} scale={scale} />
    </Suspense>
  );
}
