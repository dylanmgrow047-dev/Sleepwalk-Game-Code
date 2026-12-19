import { Suspense, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

export type CustomModelName =
  | 'astrolabe'
  | 'banquet_table'
  | 'brazier'
  | 'cathedral_pew'
  | 'decorative_statue'
  | 'distant_gothic_spire'
  | 'floor_candelabra'
  | 'gibbet_cage'
  | 'gothic_bookshelf'
  | 'iron_chandelier';

const BASE = import.meta.env.BASE_URL ?? '/';

function customModelUrl(name: CustomModelName) {
  return `${BASE}models/${name}.glb`;
}

const ALL_CUSTOM_MODELS: CustomModelName[] = [
  'astrolabe',
  'banquet_table',
  'brazier',
  'cathedral_pew',
  'decorative_statue',
  'distant_gothic_spire',
  'floor_candelabra',
  'gibbet_cage',
  'gothic_bookshelf',
  'iron_chandelier',
];

for (const name of ALL_CUSTOM_MODELS) {
  useGLTF.preload(customModelUrl(name));
}

function CustomModelInner({
  name,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  targetHeight,
  anchor = 'bottom',
}: {
  name: CustomModelName;
  position?: [number, number, number];
  rotation?: [number, number, number];
  targetHeight: number;
  anchor?: 'bottom' | 'center' | 'top';
}) {
  const { scene } = useGLTF(customModelUrl(name));

  const normalized = useMemo(() => {
    const clone = scene.clone(true);
    clone.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const h = Math.max(size.y, 0.001);
    const scale = targetHeight / h;

    const wrapper = new THREE.Group();
    clone.scale.setScalar(scale);

    // Center X and Z on pivot, and align Y cleanly to bottom / center / top anchor
    const yOffset =
      anchor === 'bottom'
        ? -box.min.y * scale
        : anchor === 'top'
          ? -box.max.y * scale
          : -center.y * scale;

    clone.position.set(-center.x * scale, yOffset, -center.z * scale);
    clone.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).frustumCulled = true;
      }
    });
    wrapper.add(clone);
    return wrapper;
  }, [scene, targetHeight, anchor]);

  return <primitive object={normalized} position={position} rotation={rotation} />;
}

/**
 * Loads one of the user's custom Blender-sculpted .glb models with automatic bounding-box
 * height scaling and floor/ceiling anchoring so every asset mounts flush without clipping.
 */
export function CustomModel({
  name,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  targetHeight,
  anchor = 'bottom',
}: {
  name: CustomModelName;
  position?: [number, number, number];
  rotation?: [number, number, number];
  targetHeight: number;
  anchor?: 'bottom' | 'center' | 'top';
}) {
  return (
    <Suspense fallback={null}>
      <CustomModelInner
        name={name}
        position={position}
        rotation={rotation}
        targetHeight={targetHeight}
        anchor={anchor}
      />
    </Suspense>
  );
}
