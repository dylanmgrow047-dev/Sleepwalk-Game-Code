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
  | 'iron_chandelier'
  | 'wooden_barrel'
  | 'wooden_crate'
  | 'scholar_desk'
  | 'pulpit_lectern'
  | 'wall_torch'
  | 'relic_chest'
  | 'dream_egg'
  | 'floor_mouth'
  | 'wooden_exit_door'
  | 'thunderbolt_item'
  | 'candle_item'
  | 'golden_sword'
  | 'angel_statuette'
  | 'key_item'
  | 'glass_eye_item'
  | 'spirit_bell'
  | 'monster_eye_spider'
  | 'monster_cloud_man'
  | 'monster_black_slug'
  | 'monster_the_listener'
  | 'monster_long_man'
  | 'monster_lantern_ghost'
  | 'monster_umbrella_spirit'
  | 'monster_hollow_monk'
  | 'monster_kappa_stalker'
  | 'neutral_dream_creature'
  | 'painting_item'
  | 'rusted_compass'
  | 'distraction_bell'
  | 'crown_of_eyes'
  | 'door_dark_cloud'
  | 'door_beetle'
  | 'door_stone_wall'
  | 'door_trap_door'
  | 'door_symbol'
  | 'symbol_rune_tablet'
  | 'castle_wall_segment'
  | 'castle_archway'
  | 'castle_column'
  | 'castle_stair_grand'
  | 'castle_stair_spiral'
  | 'castle_egg_altar'
  | 'castle_dungeon_bars'
  | 'castle_cloud_viaduct'
  | 'apartment_bed'
  | 'apartment_tv'
  | 'apartment_bathtub'
  | 'apartment_toilet'
  | 'apartment_lamp'
  | 'apartment_chair'
  | 'apartment_fridge'
  | 'apartment_kitchen_counter'
  | 'apartment_bathroom_vanity'
  | 'apartment_mirror'
  | 'apartment_ceiling_fan'
  | 'apartment_nightstand'
  | 'apartment_closet'
  | 'apartment_drawer'
  | 'apartment_player_guy'
  | 'meadow_tree'
  | 'meadow_shop_pedestal'
  | 'meadow_wake_archway'
  | 'meadow_terrain_island'
  | 'zen_torii_gate'
  | 'zen_pavilion'
  | 'zen_stone_lantern'
  | 'zen_stepping_stones';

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
  'wooden_barrel',
  'wooden_crate',
  'scholar_desk',
  'pulpit_lectern',
  'wall_torch',
  'relic_chest',
  'dream_egg',
  'floor_mouth',
  'wooden_exit_door',
  'thunderbolt_item',
  'candle_item',
  'golden_sword',
  'angel_statuette',
  'key_item',
  'glass_eye_item',
  'spirit_bell',
  'monster_eye_spider',
  'monster_cloud_man',
  'monster_black_slug',
  'monster_the_listener',
  'monster_long_man',
  'monster_lantern_ghost',
  'monster_umbrella_spirit',
  'apartment_bed',
  'apartment_tv',
  'apartment_bathtub',
  'apartment_toilet',
  'apartment_lamp',
  'apartment_chair',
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

    // 1. Strip accidental stray black plate meshes ("Bowl.001") before computing bounds
    const toRemove: THREE.Object3D[] = [];
    clone.traverse((obj) => {
      if (obj.name === 'Bowl.001' || /^Bowl\.00\d+$/.test(obj.name)) {
        toRemove.push(obj);
      }
    });
    for (const obj of toRemove) {
      obj.parent?.remove(obj);
    }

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

    // 2. Render all faces DoubleSide (fixes concave plates/cups & flipped Blender normals)
    //    and disable frustum culling on normalized children so models never vanish at oblique angles
    clone.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.frustumCulled = false;
        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((m) => {
            const cm = m.clone();
            cm.side = THREE.DoubleSide;
            return cm;
          });
        } else if (mesh.material) {
          const cm = mesh.material.clone();
          cm.side = THREE.DoubleSide;
          mesh.material = cm;
        }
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

function RawGlbSceneInner({
  relativePath,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
}: {
  relativePath: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
}) {
  const { scene } = useGLTF(`${BASE}${relativePath}`);

  const prepared = useMemo(() => {
    const clone = scene.clone(true);
    const toRemove: THREE.Object3D[] = [];
    clone.traverse((obj) => {
      if (obj.name === 'Bowl.001' || /^Bowl\.00\d+$/.test(obj.name)) {
        toRemove.push(obj);
      }
    });
    for (const obj of toRemove) {
      obj.parent?.remove(obj);
    }
    clone.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.frustumCulled = false;
        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((m) => {
            const cm = m.clone();
            cm.side = THREE.DoubleSide;
            return cm;
          });
        } else if (mesh.material) {
          const cm = mesh.material.clone();
          cm.side = THREE.DoubleSide;
          mesh.material = cm;
        }
      }
    });
    return clone;
  }, [scene]);

  return <primitive object={prepared} position={position} rotation={rotation} />;
}

/**
 * Loads a room or full-scene .glb prefab at EXACT 1:1 Blender world meters (scale 1, origin 0,0,0).
 * Adding tall objects or off-center props in Blender will NEVER shrink or shift the room/scene!
 */
export function RawGlbScene({
  relativePath,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
}: {
  relativePath: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
}) {
  return (
    <Suspense fallback={null}>
      <RawGlbSceneInner relativePath={relativePath} position={position} rotation={rotation} />
    </Suspense>
  );
}
