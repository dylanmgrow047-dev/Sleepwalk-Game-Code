import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore, ITEM_CATALOG } from './store';
import { FloorMouthMesh, GlassEyeBeacons, ActiveUtilityProps } from './FloorMouthMesh';
import { CastleChunkMesh, createCastleMaterials, type CastleMaterials } from './CastleAssets';
import { CELL_SIZE, DOORWAY_WIDTH, WALL_HEIGHT, WALL_THICKNESS } from './proceduralGenerator';
import { createMonasteryStoneTexture } from './textures';
import type {
  DreamChest,
  DreamDoor,
  DreamMouth,
  DreamNeutralCreature,
  DreamPickup,
  DreamRoom,
  SymbolClue,
} from './types';

function lerpColorTo(target: THREE.Color, a: string, b: string, t: number) {
  target.set(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, t)));
}

interface SharedDreamMaterials {
  stone: THREE.MeshStandardMaterial;
  wallStone: THREE.MeshStandardMaterial;
  stoneTrim: THREE.MeshStandardMaterial;
  floor: THREE.MeshStandardMaterial;
  floorAccent: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  cloud: THREE.MeshStandardMaterial;
  stainedGlass: THREE.MeshStandardMaterial;
  mouthFlesh: THREE.MeshStandardMaterial;
  mouthFed: THREE.MeshStandardMaterial;
  horrorEyeWhite: THREE.MeshStandardMaterial;
  horrorArm: THREE.MeshStandardMaterial;
  distantTower: THREE.MeshStandardMaterial;
}

/**
 * Single imperative controller for ALL Terror-driven visuals (Sky, Fog, Lighting, Shared Materials,
 * Looming Sky Silhouette, and Wall Horrors). Zero React re-renders per frame -> silky 60 FPS!
 */
function TerrorAtmosphereAndMaterials({
  mats,
  castleMats,
  loomingRef,
  horrorGroupRef,
}: {
  mats: SharedDreamMaterials;
  castleMats: CastleMaterials;
  loomingRef: React.RefObject<THREE.Group | null>;
  horrorGroupRef: React.RefObject<THREE.Group | null>;
}) {
  const bgRef = useRef<THREE.Color>(null);
  const fogRef = useRef<THREE.Fog>(null);
  const dirLightRef = useRef<THREE.DirectionalLight>(null);
  const ambLightRef = useRef<THREE.AmbientLight>(null);

  const tmpSky = useMemo(() => new THREE.Color(), []);
  const tmpLight = useMemo(() => new THREE.Color(), []);

  useFrame(({ clock }) => {
    const terror = useGameStore.getState().terror;
    const t = terror / 100;
    const elapsed = clock.getElapsedTime();

    let fogNear = 28;
    let fogFar = 95;

    if (t < 0.25) {
      const k = t / 0.25;
      lerpColorTo(tmpSky, '#bdd8ee', '#98a6cc', k);
      lerpColorTo(tmpLight, '#fff4d6', '#e6dcf5', k);
      fogNear = 30 - k * 4;
      fogFar = 98 - k * 14;
    } else if (t < 0.5) {
      const k = (t - 0.25) / 0.25;
      lerpColorTo(tmpSky, '#98a6cc', '#4b3354', k);
      lerpColorTo(tmpLight, '#e6dcf5', '#d9988c', k);
      fogNear = 26 - k * 8;
      fogFar = 84 - k * 24;
    } else if (t < 0.75) {
      const k = (t - 0.5) / 0.25;
      lerpColorTo(tmpSky, '#4b3354', '#3b1018', k);
      lerpColorTo(tmpLight, '#d9988c', '#e05348', k);
      fogNear = 18 - k * 7;
      fogFar = 60 - k * 22;
    } else {
      const k = (t - 0.75) / 0.25;
      lerpColorTo(tmpSky, '#3b1018', '#6e050b', k);
      lerpColorTo(tmpLight, '#e05348', '#ff2424', k);
      fogNear = 11 - k * 4;
      fogFar = 38 - k * 14;
    }

    if (bgRef.current) bgRef.current.copy(tmpSky);
    if (fogRef.current) {
      fogRef.current.color.copy(tmpSky);
      fogRef.current.near = fogNear;
      fogRef.current.far = fogFar;
    }
    if (dirLightRef.current) {
      dirLightRef.current.color.copy(tmpLight);
      dirLightRef.current.intensity = 1.25 - t * 0.35;
    }
    if (ambLightRef.current) {
      ambLightRef.current.color.copy(tmpLight);
      ambLightRef.current.intensity = 0.7 - t * 0.15;
    }

    // Imperatively shift shared architecture + brand-new gothic castle materials (0 React re-renders!)
    const shift = Math.max(0, (t - 0.2) * 1.25);
    lerpColorTo(mats.stone.color, '#e6dfd2', '#6b4348', shift);
    lerpColorTo(mats.wallStone.color, '#e6dfd2', '#6b4348', shift);
    lerpColorTo(mats.stoneTrim.color, '#c8beae', '#4a2b30', shift);
    lerpColorTo(mats.floor.color, '#d8d0c2', '#57363b', shift);
    lerpColorTo(mats.cloud.color, '#f2f6fb', '#61252d', Math.max(0, (t - 0.25) * 1.35));
    lerpColorTo(mats.stainedGlass.emissive, '#a8c9eb', '#c9242d', Math.max(0, (t - 0.2) * 1.3));
    mats.stainedGlass.emissiveIntensity = 0.45 + t * 0.55;

    lerpColorTo(castleMats.ashlarWall.color, '#b8b0a4', '#6b3a40', shift);
    lerpColorTo(castleMats.carvedTrim.color, '#9c9284', '#522c33', shift);
    lerpColorTo(castleMats.flagstoneFloor.color, '#a8a29c', '#543339', shift);
    lerpColorTo(castleMats.cloud.color, '#ddd5e8', '#61252d', Math.max(0, (t - 0.25) * 1.35));
    lerpColorTo(castleMats.lancetGlass.emissive, '#c8925a', '#cc202a', Math.max(0, (t - 0.2) * 1.3));
    castleMats.lancetGlass.emissiveIntensity = 0.55 + t * 0.6;

    // Mouth shifts from pale stone -> crimson living flesh
    const fleshT = Math.max(0, Math.min(1, (terror - 15) / 60));
    lerpColorTo(mats.mouthFlesh.color, '#bfb8ae', '#9e2632', fleshT);

    // Wall horrors fade in smoothly past 25% Terror
    if (horrorGroupRef.current) {
      const visible = terror >= 24;
      horrorGroupRef.current.visible = visible;
      if (visible) {
        const s = Math.min(1, (terror - 24) / 40);
        mats.horrorEyeWhite.opacity = s;
        mats.horrorArm.opacity = Math.max(0, Math.min(1, (terror - 35) / 35));
        horrorGroupRef.current.position.y = Math.sin(elapsed * (1.2 + t * 3)) * (0.04 + t * 0.08);
      }
    }

    // Giant looming figure in the sky above 55% Terror
    if (loomingRef.current) {
      const showLoom = terror > 55;
      loomingRef.current.visible = showLoom;
      if (showLoom) {
        const s = 1 + (terror - 55) / 55;
        loomingRef.current.scale.setScalar(s);
      }
    }
  });

  return (
    <>
      <color ref={bgRef} attach="background" args={['#bdd8ee']} />
      <fog ref={fogRef} attach="fog" args={['#bdd8ee', 30, 98]} />
      <ambientLight ref={ambLightRef} intensity={0.7} color="#fff4d6" />
      <directionalLight ref={dirLightRef} position={[28, 48, 20]} intensity={1.25} color="#fff4d6" />
      <hemisphereLight args={['#e4effa', '#7a6c5e', 0.48]} />
    </>
  );
}

/**
 * Soaring Cloud Sea + Distant Floating Monastery Spires & Ruined Arches
 * Gives the Cloud Monastery epic scale and surreal vertical world-building!
 */
function CloudSeaAndSpireHorizon({
  mats,
  loomingRef,
  rooms,
}: {
  mats: SharedDreamMaterials;
  loomingRef: React.RefObject<THREE.Group | null>;
  rooms: DreamRoom[];
}) {
  const { clouds, spires, loomingPos } = useMemo(() => {
    // Compute exact world bounding box of the ENTIRE multi-cell castle so NO tower or cloud ever overlaps inside!
    let minX = -20;
    let maxX = 20;
    let minZ = -20;
    let maxZ = 20;
    for (const r of rooms) {
      const halfW = (r.size?.x ?? 16) / 2;
      const halfD = (r.size?.z ?? 16) / 2;
      minX = Math.min(minX, r.center.x - halfW);
      maxX = Math.max(maxX, r.center.x + halfW);
      minZ = Math.min(minZ, r.center.z - halfD);
      maxZ = Math.max(maxZ, r.center.z + halfD);
    }
    const midX = (minX + maxX) / 2;
    const midZ = (minZ + maxZ) / 2;
    const outerR = Math.hypot((maxX - minX) / 2, (maxZ - minZ) / 2);

    const cloudArr: { x: number; y: number; z: number; sx: number; sy: number; sz: number }[] = [];
    // 1. Deep cloud sea strictly BELOW the castle foundation skirt (y <= -13m -> zero clipping!)
    for (let i = 0; i < 22; i++) {
      const ang = (i / 22) * Math.PI * 2 + (i % 5) * 0.25;
      const dist = 12 + ((i * 23.7) % Math.max(40, outerR + 30));
      cloudArr.push({
        x: midX + Math.cos(ang) * dist,
        y: -13.5 - (i % 4) * 2.2,
        z: midZ + Math.sin(ang) * dist,
        sx: 11 + (i % 5) * 3.2,
        sy: 2.2 + (i % 3) * 0.8,
        sz: 9 + (i % 4) * 2.8,
      });
    }
    // 2. High horizon clouds strictly OUTSIDE the castle perimeter (outerR + 38m+)
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2 + 0.14;
      const dist = outerR + 40 + (i % 3) * 18;
      cloudArr.push({
        x: midX + Math.cos(ang) * dist,
        y: 6 + (i % 4) * 5.5,
        z: midZ + Math.sin(ang) * dist,
        sx: 14 + (i % 4) * 3.5,
        sy: 3.0 + (i % 3) * 1.0,
        sz: 12 + (i % 3) * 3.0,
      });
    }

    // Distant floating gothic spires strictly OUTSIDE the castle perimeter (outerR + 50m+ clearance -> NEVER inside!)
    const spireArr: { x: number; y: number; z: number; h: number; w: number; rot: number }[] = [];
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2 + 0.18;
      const dist = outerR + 52 + (i % 3) * 20;
      spireArr.push({
        x: midX + Math.cos(ang) * dist,
        y: 8 + (i % 4) * 6,
        z: midZ + Math.sin(ang) * dist,
        h: 22 + (i % 4) * 9,
        w: 5.0 + (i % 3) * 2.0,
        rot: ang,
      });
    }
    return {
      clouds: cloudArr,
      spires: spireArr,
      loomingPos: [midX, 24, midZ - outerR - 55] as [number, number, number],
    };
  }, [rooms]);

  return (
    <group>
      {/* Billowing cloud sea below */}
      {clouds.map((c, i) => (
        <mesh key={i} position={[c.x, c.y, c.z]} scale={[c.sx, c.sy, c.sz]} material={mats.cloud}>
          <dodecahedronGeometry args={[1, 0]} />
        </mesh>
      ))}

      {/* Distant multi-tier gothic castle spires & belfry towers */}
      {spires.map((s, i) => (
        <group key={i} position={[s.x, s.y, s.z]} rotation={[0, s.rot, 0]}>
          {/* Main gothic tower shaft + 4 corner buttresses */}
          <mesh material={mats.distantTower}>
            <boxGeometry args={[s.w, s.h, s.w]} />
          </mesh>
          {[
            [-s.w * 0.48, -s.w * 0.48],
            [s.w * 0.48, -s.w * 0.48],
            [-s.w * 0.48, s.w * 0.48],
            [s.w * 0.48, s.w * 0.48],
          ].map(([bx, bz], bi) => (
            <mesh key={bi} position={[bx, -s.h * 0.1, bz]} material={mats.stoneTrim}>
              <boxGeometry args={[s.w * 0.22, s.h * 0.85, s.w * 0.22]} />
            </mesh>
          ))}
          {/* Upper belfry cornice & recessed lantern tier */}
          <mesh position={[0, s.h / 2 + 1.1, 0]} material={mats.stoneTrim}>
            <boxGeometry args={[s.w * 1.14, 0.8, s.w * 1.14]} />
          </mesh>
          <mesh position={[0, s.h / 2 + 3.2, 0]} material={mats.distantTower}>
            <boxGeometry args={[s.w * 0.78, 3.6, s.w * 0.78]} />
          </mesh>
          {/* Tall pointed gothic steeple spire */}
          <mesh position={[0, s.h / 2 + 9.2, 0]} material={mats.stoneTrim}>
            <coneGeometry args={[s.w * 0.58, 9.5, 4]} />
          </mesh>
          {/* Floating broken base beneath tower */}
          <mesh position={[0, -s.h / 2 - 2.2, 0]} material={mats.cloud}>
            <dodecahedronGeometry args={[s.w * 0.9, 0]} />
          </mesh>
          {/* Glowing high belfry lancet window */}
          <mesh position={[0, s.h / 2 + 3.2, s.w * 0.4]} material={mats.stainedGlass}>
            <planeGeometry args={[s.w * 0.28, 2.4]} />
          </mesh>
        </group>
      ))}

      {/* Surreal Floating Exterior Cloud Beings (Lantern Sky-Whales & Haloed Bell-Jellyfish drifting peacefully outside!) */}
      <SurrealCloudDrifters rooms={rooms} mats={mats} />

      {/* Colossal surreal crooked cartoon-horror silhouette in the sky above 55% Terror */}
      <group ref={loomingRef} position={loomingPos} visible={false}>
        {/* Hunched tattered robe torso */}
        <mesh rotation={[0.08, 0, -0.05]}>
          <cylinderGeometry args={[3.4, 6.2, 30, 10]} />
          <meshBasicMaterial color="#1a0407" transparent opacity={0.85} />
        </mesh>
        {/* Exaggerated broad hunched shoulders */}
        <mesh position={[-5.2, 12.5, 0]} scale={[1.2, 0.8, 0.9]}>
          <sphereGeometry args={[3.6, 10, 8]} />
          <meshBasicMaterial color="#1a0407" transparent opacity={0.85} />
        </mesh>
        <mesh position={[5.2, 12.5, 0]} scale={[1.2, 0.8, 0.9]}>
          <sphereGeometry args={[3.6, 10, 8]} />
          <meshBasicMaterial color="#1a0407" transparent opacity={0.85} />
        </mesh>
        {/* Tilted oversized head with two piercing crimson eyes */}
        <group position={[0, 17.8, 0.5]} rotation={[0.08, 0, 0.12]}>
          <mesh scale={[1.0, 1.2, 0.95]}>
            <sphereGeometry args={[4.4, 12, 10]} />
            <meshBasicMaterial color="#1a0407" transparent opacity={0.88} />
          </mesh>
          <mesh position={[-1.4, 0.4, 3.9]}>
            <sphereGeometry args={[0.95, 8, 8]} />
            <meshBasicMaterial color="#ff2a2a" />
          </mesh>
          <mesh position={[1.4, 0.4, 3.9]}>
            <sphereGeometry args={[0.95, 8, 8]} />
            <meshBasicMaterial color="#ff2a2a" />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/**
 * Bloodborne Chalice Dungeon × Greek Meteora Monastery Modular Level Chunks.
 * Every chunk snaps cleanly onto the 3D grid with zero overlapping/clipping geometry:
 * - Rock spires ONLY spawn when `!hasRoomBelow` (never piercing lower rooms)
 * - Terracotta roofs / open skylights ONLY spawn when `!hasRoomAbove` (never poking through upper floors)
 * - Covered chunks always have clean solid stone ceilings (except open stairwell shafts)
 * - Each chunk archetype has its own distinct architectural silhouette, walls, ceiling, and centerpiece.
 */
function ChaliceChunkMesh({
  room,
  mats,
  hasRoomAbove,
  hasRoomBelow,
}: {
  room: DreamRoom;
  mats: SharedDreamMaterials;
  hasRoomAbove: boolean;
  hasRoomBelow: boolean;
}) {
  const half = CELL_SIZE / 2;
  const segW = (CELL_SIZE - DOORWAY_WIDTH) / 2;
  const sideOffset = (DOORWAY_WIDTH + segW) / 2;
  const isStair = !!(room.connections.up || room.connections.down);
  const isCatacomb = room.type === 'catacomb' || room.gridY === 0;
  const isBelfry = room.type === 'belfry';

  // Cloud Bridge Chunk — open-air cliffside sky causeway
  if (room.isCloud) {
    const ledgeLen = half - 5.1;
    const ledgeCenter = 5.1 + ledgeLen / 2;
    return (
      <group position={[room.center.x, room.center.y, room.center.z]}>
        <mesh position={[0, -0.45, 0]} material={mats.cloud}>
          <boxGeometry args={[6.4, 0.9, 6.4]} />
        </mesh>
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.gold}>
          <ringGeometry args={[1.5, 2.0, 12]} />
        </mesh>
        {[
          [-2.8, -0.5, -2.8],
          [2.8, -0.5, -2.8],
          [-2.8, -0.5, 2.8],
          [2.8, -0.5, 2.8],
        ].map(([cx, cy, cz], i) => (
          <mesh key={i} position={[cx, cy, cz]} material={mats.cloud}>
            <dodecahedronGeometry args={[1.45, 0]} />
          </mesh>
        ))}
        {[
          [-2.7, -2.7, 3.2],
          [2.7, -2.7, 4.4],
          [-2.7, 2.7, 2.7],
          [2.7, 2.7, 3.9],
        ].map(([px, pz, ph], i) => (
          <mesh key={i} position={[px, ph / 2, pz]} material={mats.stone}>
            <cylinderGeometry args={[0.28, 0.34, ph, 7]} />
          </mesh>
        ))}
        {room.connections.north && (
          <mesh position={[0, -0.35, -ledgeCenter]} material={mats.stoneTrim}>
            <boxGeometry args={[4.2, 0.7, ledgeLen]} />
          </mesh>
        )}
        {room.connections.south && (
          <mesh position={[0, -0.35, ledgeCenter]} material={mats.stoneTrim}>
            <boxGeometry args={[4.2, 0.7, ledgeLen]} />
          </mesh>
        )}
        {room.connections.east && (
          <mesh position={[ledgeCenter, -0.35, 0]} material={mats.stoneTrim}>
            <boxGeometry args={[ledgeLen, 0.7, 4.2]} />
          </mesh>
        )}
        {room.connections.west && (
          <mesh position={[-ledgeCenter, -0.35, 0]} material={mats.stoneTrim}>
            <boxGeometry args={[ledgeLen, 0.7, 4.2]} />
          </mesh>
        )}
      </group>
    );
  }

  // Modular Chalice-Dungeon Wall Renderer tailored to each chunk type
  const renderChunkWall = (dir: 'north' | 'south' | 'east' | 'west', hasConn: boolean) => {
    const isNS = dir === 'north' || dir === 'south';
    const pos: [number, number, number] = isNS
      ? [0, WALL_HEIGHT / 2, dir === 'north' ? -half : half]
      : [dir === 'west' ? -half : half, WALL_HEIGHT / 2, 0];
    const innerSign = dir === 'north' || dir === 'west' ? 1 : -1;
    const faceRot: [number, number, number] = isNS
      ? [0, dir === 'north' ? 0 : Math.PI, 0]
      : [0, dir === 'west' ? Math.PI / 2 : -Math.PI / 2, 0];
    const innerOffset = WALL_THICKNESS / 2 + 0.08;
    const facePos: [number, number, number] = isNS
      ? [0, 0, pos[2] + innerSign * innerOffset]
      : [pos[0] + innerSign * innerOffset, 0, 0];

    if (!hasConn) {
      // Belfry chunks get open Byzantine arched cliffside overlook windows!
      if (isBelfry) {
        const winW = 4.2;
        const sideW = (CELL_SIZE - winW) / 2;
        const off = (winW + sideW) / 2;
        return (
          <group key={dir}>
            {/* Low stone parapet */}
            <mesh position={isNS ? [0, 0.7, pos[2]] : [pos[0], 0.7, 0]} material={mats.stoneTrim}>
              <boxGeometry args={isNS ? [CELL_SIZE, 1.4, WALL_THICKNESS] : [WALL_THICKNESS, 1.4, CELL_SIZE]} />
            </mesh>
            {/* Upper lintel */}
            <mesh position={isNS ? [0, WALL_HEIGHT - 0.65, pos[2]] : [pos[0], WALL_HEIGHT - 0.65, 0]} material={mats.stoneTrim}>
              <boxGeometry args={isNS ? [CELL_SIZE, 1.3, WALL_THICKNESS] : [WALL_THICKNESS, 1.3, CELL_SIZE]} />
            </mesh>
            {/* Flanking masonry piers */}
            <mesh position={isNS ? [-off, WALL_HEIGHT / 2, pos[2]] : [pos[0], WALL_HEIGHT / 2, -off]} material={mats.wallStone}>
              <boxGeometry args={isNS ? [sideW, WALL_HEIGHT, WALL_THICKNESS] : [WALL_THICKNESS, WALL_HEIGHT, sideW]} />
            </mesh>
            <mesh position={isNS ? [off, WALL_HEIGHT / 2, pos[2]] : [pos[0], WALL_HEIGHT / 2, off]} material={mats.wallStone}>
              <boxGeometry args={isNS ? [sideW, WALL_HEIGHT, WALL_THICKNESS] : [WALL_THICKNESS, WALL_HEIGHT, sideW]} />
            </mesh>
          </group>
        );
      }

      // Solid Chalice Dungeon stone wall with archetype-specific architectural relief
      return (
        <group key={dir}>
          <mesh position={pos} material={mats.wallStone}>
            <boxGeometry args={isNS ? [CELL_SIZE, WALL_HEIGHT, WALL_THICKNESS] : [WALL_THICKNESS, WALL_HEIGHT, CELL_SIZE]} />
          </mesh>
          {/* Heavy stone plinth baseboard */}
          <mesh
            position={isNS ? [0, 0.35, pos[2] + innerSign * 0.36] : [pos[0] + innerSign * 0.36, 0.35, 0]}
            material={mats.stoneTrim}
          >
            <boxGeometry args={isNS ? [CELL_SIZE - 0.8, 0.7, 0.2] : [0.2, 0.7, CELL_SIZE - 0.8]} />
          </mesh>

          {/* Archetype-specific wall detail (zero clutter in stairwells!) */}
          {!isStair && (
            <group position={facePos} rotation={faceRot}>
              {/* Twin gothic stone pilasters */}
              {[-3.4, 3.4].map((px, pi) => (
                <mesh key={pi} position={[px, WALL_HEIGHT / 2, 0.12]} material={mats.stoneTrim}>
                  <boxGeometry args={[0.55, WALL_HEIGHT - 0.4, 0.32]} />
                </mesh>
              ))}

              {/* Catacomb: Recessed Stone Tomb Sarcophagus & flickering iron sconce */}
              {isCatacomb && (
                <group>
                  <mesh position={[0, 0.95, 0.38]} material={mats.stone}>
                    <boxGeometry args={[3.2, 1.1, 0.72]} />
                  </mesh>
                  <mesh position={[0, 1.56, 0.38]} material={mats.stoneTrim}>
                    <boxGeometry args={[3.45, 0.18, 0.82]} />
                  </mesh>
                  {/* Warm iron torch sconce above tomb */}
                  <mesh position={[0, 3.1, 0.22]}>
                    <cylinderGeometry args={[0.14, 0.08, 0.42, 6]} />
                    <meshStandardMaterial color="#2a2420" roughness={0.6} metalness={0.5} />
                  </mesh>
                  <mesh position={[0, 3.42, 0.22]}>
                    <sphereGeometry args={[0.16, 7, 7]} />
                    <meshBasicMaterial color="#ffb85c" />
                  </mesh>
                </group>
              )}

              {/* Upper floors (Floor 1 & 2): Tall recessed Byzantine gothic blind arch + warm wall lantern */}
              {!isCatacomb && (
                <group>
                  <mesh position={[0, 3.2, 0.06]} material={mats.stoneTrim}>
                    <boxGeometry args={[2.8, 3.8, 0.14]} />
                  </mesh>
                  <mesh position={[0, 3.1, 0.15]}>
                    <boxGeometry args={[2.1, 3.2, 0.06]} />
                    <meshStandardMaterial color="#2a242e" roughness={0.92} />
                  </mesh>
                  {/* Wall lantern */}
                  <mesh position={[0, 2.7, 0.26]}>
                    <boxGeometry args={[0.24, 0.36, 0.24]} />
                    <meshBasicMaterial color="#ffd98a" />
                  </mesh>
                </group>
              )}
            </group>
          )}
        </group>
      );
    }

    // Connected Chalice Dungeon Archway between adjacent chunks
    return (
      <group key={dir}>
        <mesh
          position={isNS ? [-sideOffset, WALL_HEIGHT / 2, pos[2]] : [pos[0], WALL_HEIGHT / 2, -sideOffset]}
          material={mats.wallStone}
        >
          <boxGeometry args={isNS ? [segW, WALL_HEIGHT, WALL_THICKNESS] : [WALL_THICKNESS, WALL_HEIGHT, segW]} />
        </mesh>
        <mesh
          position={isNS ? [sideOffset, WALL_HEIGHT / 2, pos[2]] : [pos[0], WALL_HEIGHT / 2, sideOffset]}
          material={mats.wallStone}
        >
          <boxGeometry args={isNS ? [segW, WALL_HEIGHT, WALL_THICKNESS] : [WALL_THICKNESS, WALL_HEIGHT, segW]} />
        </mesh>
        {/* Heavy Chalice stone lintel */}
        <mesh
          position={isNS ? [0, WALL_HEIGHT - 0.9, pos[2]] : [pos[0], WALL_HEIGHT - 0.9, 0]}
          material={mats.stoneTrim}
        >
          <boxGeometry args={isNS ? [DOORWAY_WIDTH + 0.5, 1.8, WALL_THICKNESS + 0.2] : [WALL_THICKNESS + 0.2, 1.8, DOORWAY_WIDTH + 0.5]} />
        </mesh>
        {/* Carved archway jamb piers */}
        {[-DOORWAY_WIDTH / 2 - 0.2, DOORWAY_WIDTH / 2 + 0.2].map((off, idx) => (
          <mesh
            key={idx}
            position={isNS ? [off, 2.35, pos[2]] : [pos[0], 2.35, off]}
            material={mats.stoneTrim}
          >
            <boxGeometry args={[0.42, 4.7, 0.88]} />
          </mesh>
        ))}
      </group>
    );
  };

  return (
    <group position={[room.center.x, room.center.y, room.center.z]}>
      {/* 1. METEORA LIMESTONE CLIFF SPIRE — STRICTLY ONLY when NO room exists below this chunk! */}
      {!hasRoomBelow && (
        <group position={[0, -15.5, 0]}>
          <mesh>
            <cylinderGeometry args={[6.6, 3.2, 30, 8]} />
            <meshStandardMaterial color="#685b50" roughness={0.96} />
          </mesh>
        </group>
      )}

      {/* 2. FLOOR SLAB — Open central stairwell shaft if connected downward, else clean flagstone floor */}
      {room.connections.down ? (
        <group>
          <mesh position={[0, -0.25, -5.5]} material={mats.floor}>
            <boxGeometry args={[CELL_SIZE, 0.5, 3.0]} />
          </mesh>
          <mesh position={[0, -0.25, 6.1]} material={mats.floor}>
            <boxGeometry args={[CELL_SIZE, 0.5, 1.8]} />
          </mesh>
          <mesh position={[-6.0, -0.25, 0.6]} material={mats.floor}>
            <boxGeometry args={[2.0, 0.5, 9.2]} />
          </mesh>
          <mesh position={[6.0, -0.25, 0.6]} material={mats.floor}>
            <boxGeometry args={[2.0, 0.5, 9.2]} />
          </mesh>
          {/* Low stone stairwell parapet curbs around the shaft opening */}
          <mesh position={[0, 0.22, -4.05]} material={mats.stoneTrim}>
            <boxGeometry args={[10.0, 0.44, 0.24]} />
          </mesh>
          <mesh position={[0, 0.22, 5.25]} material={mats.stoneTrim}>
            <boxGeometry args={[10.0, 0.44, 0.24]} />
          </mesh>
        </group>
      ) : (
        <mesh position={[0, -0.25, 0]} material={mats.floor}>
          <boxGeometry args={[CELL_SIZE, 0.5, CELL_SIZE]} />
        </mesh>
      )}

      {/* 3. CEILING / ROOF — Solid stone vault when another floor is above; Greek terracotta roof / open skylight only when open sky is above! */}
      {!room.connections.up && (
        hasRoomAbove ? (
          <group>
            <mesh position={[0, WALL_HEIGHT + 0.15, 0]} material={mats.stone}>
              <boxGeometry args={[CELL_SIZE, 0.4, CELL_SIZE]} />
            </mesh>
            {/* Cross-vaulted Chalice Dungeon ceiling ribs */}
            {[-3.4, 3.4].map((r, i) => (
              <group key={i}>
                <mesh position={[0, WALL_HEIGHT - 0.15, r]} material={mats.stoneTrim}>
                  <boxGeometry args={[CELL_SIZE, 0.36, 0.55]} />
                </mesh>
                <mesh position={[r, WALL_HEIGHT - 0.15, 0]} material={mats.stoneTrim}>
                  <boxGeometry args={[0.55, 0.36, CELL_SIZE]} />
                </mesh>
              </group>
            ))}
          </group>
        ) : (
          <group>
            {/* Open-sky stone cloister cornice */}
            {[-half + 1.1, half - 1.1].map((off, i) => (
              <group key={i}>
                <mesh position={[0, WALL_HEIGHT, off]} material={mats.stoneTrim}>
                  <boxGeometry args={[CELL_SIZE, 0.42, 1.4]} />
                </mesh>
                <mesh position={[off, WALL_HEIGHT, 0]} material={mats.stoneTrim}>
                  <boxGeometry args={[1.4, 0.42, CELL_SIZE]} />
                </mesh>
              </group>
            ))}
            {/* Greek Meteora terracotta sloped roof eaves (strictly on open-sky top chunks!) */}
            <group position={[0, WALL_HEIGHT + 0.32, 0]}>
              <mesh position={[0, 0.35, -half + 0.5]} rotation={[0.3, 0, 0]}>
                <boxGeometry args={[CELL_SIZE + 0.8, 0.3, 2.4]} />
                <meshStandardMaterial color="#a34935" roughness={0.8} />
              </mesh>
              <mesh position={[0, 0.35, half - 0.5]} rotation={[-0.3, 0, 0]}>
                <boxGeometry args={[CELL_SIZE + 0.8, 0.3, 2.4]} />
                <meshStandardMaterial color="#a34935" roughness={0.8} />
              </mesh>
              <mesh position={[-half + 0.5, 0.35, 0]} rotation={[0, 0, -0.3]}>
                <boxGeometry args={[2.4, 0.3, CELL_SIZE + 0.8]} />
                <meshStandardMaterial color="#a34935" roughness={0.8} />
              </mesh>
              <mesh position={[half - 0.5, 0.35, 0]} rotation={[0, 0, 0.3]}>
                <boxGeometry args={[2.4, 0.3, CELL_SIZE + 0.8]} />
                <meshStandardMaterial color="#a34935" roughness={0.8} />
              </mesh>
            </group>
          </group>
        )
      )}

      {/* 4. WALKABLE 2-FLIGHT SWITCHBACK STONE STAIRWELL (in stairwell_up chunks) */}
      {room.connections.up && (
        <group>
          {/* Flight 1 (West side, climbing North -> South from z = -3.6 to z = +2.8) */}
          {Array.from({ length: 8 }).map((_, s) => {
            const stepTop = (s + 1) * 0.375;
            const sz = -3.6 + s * 0.8 + 0.4;
            return (
              <mesh key={`f1_${s}`} position={[-3.2, stepTop / 2, sz]} material={mats.stoneTrim}>
                <boxGeometry args={[3.2, stepTop, 0.82]} />
              </mesh>
            );
          })}
          {/* Mid-Landing (South side at y = 3.0) */}
          <mesh position={[0, 2.7, 3.9]} material={mats.stone}>
            <boxGeometry args={[9.6, 0.6, 2.2]} />
          </mesh>
          {/* Flight 2 (East side, climbing South -> North from z = +2.8 to z = -3.6) */}
          {Array.from({ length: 8 }).map((_, s) => {
            const stepTop = 3.0 + (s + 1) * 0.375;
            const sz = 2.8 - s * 0.8 - 0.4;
            return (
              <mesh key={`f2_${s}`} position={[3.2, (stepTop + 2.4) / 2, sz]} material={mats.stoneTrim}>
                <boxGeometry args={[3.2, stepTop - 2.4, 0.82]} />
              </mesh>
            );
          })}
          {/* Central stone stairwell dividing spine wall */}
          <mesh position={[0, 2.8, -0.4]} material={mats.stone}>
            <boxGeometry args={[0.45, 5.6, 6.2]} />
          </mesh>
        </group>
      )}

      {/* 5. CHUNK-SPECIFIC ARCHITECTURAL CENTERPIECES (Bloodborne Chalice Archetypes) */}

      {/* START: Lantern Sanctuary Courtyard */}
      {room.type === 'start' && (
        <group>
          <mesh position={[0, 0.08, 0]} material={mats.stoneTrim}>
            <cylinderGeometry args={[3.2, 3.5, 0.16, 8]} />
          </mesh>
          <mesh position={[0, 0.18, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.gold}>
            <ringGeometry args={[2.3, 2.6, 8]} />
          </mesh>
          {[
            [-4.6, -4.6],
            [4.6, -4.6],
            [-4.6, 4.6],
            [4.6, 4.6],
          ].map(([bx, bz], i) => (
            <group key={i} position={[bx, 0, bz]}>
              <mesh position={[0, 0.55, 0]} material={mats.stoneTrim}>
                <cylinderGeometry args={[0.38, 0.5, 1.1, 8]} />
              </mesh>
              <mesh position={[0, 1.22, 0]}>
                <sphereGeometry args={[0.24, 8, 8]} />
                <meshBasicMaterial color="#ffd98a" />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* HALLWAY: Pillared Cloister Nave */}
      {room.type === 'hallway' && !isStair && (
        <group>
          <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[2.6, CELL_SIZE - 1.2]} />
            <meshStandardMaterial color="#5e2a2c" roughness={0.94} />
          </mesh>
          {[
            [-3.8, -3.2],
            [3.8, -3.2],
            [-3.8, 3.2],
            [3.8, 3.2],
          ].map(([cx, cz], i) => (
            <mesh key={i} position={[cx, WALL_HEIGHT / 2, cz]} material={mats.stone}>
              <cylinderGeometry args={[0.34, 0.4, WALL_HEIGHT, 8]} />
            </mesh>
          ))}
        </group>
      )}

      {/* EGG ROOM: Stepped Byzantine Reliquary Shrine */}
      {room.type === 'egg_room' && (
        <group>
          {[
            { w: 7.2, h: 0.3, y: 0.15 },
            { w: 5.8, h: 0.3, y: 0.45 },
            { w: 4.4, h: 0.3, y: 0.75 },
            { w: 3.0, h: 0.3, y: 1.05 },
          ].map((tier, idx) => (
            <mesh key={idx} position={[0, tier.y, 0]} material={idx % 2 === 0 ? mats.stoneTrim : mats.stone}>
              <boxGeometry args={[tier.w, tier.h, tier.w]} />
            </mesh>
          ))}
          <mesh position={[0, 1.22, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.gold}>
            <ringGeometry args={[0.85, 1.15, 16]} />
          </mesh>
          {[
            [-2.9, -2.9],
            [2.9, -2.9],
            [-2.9, 2.9],
            [2.9, 2.9],
          ].map(([px, pz], i) => (
            <mesh key={i} position={[px, WALL_HEIGHT / 2, pz]} material={mats.stoneTrim}>
              <cylinderGeometry args={[0.26, 0.3, WALL_HEIGHT, 8]} />
            </mesh>
          ))}
        </group>
      )}

      {/* MOUTH ROOM: Sunken Basalt Sacrificial Pit */}
      {room.type === 'mouth_room' && (
        <group>
          <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[2.1, 3.1, 16]} />
            <meshStandardMaterial color="#382c30" roughness={0.92} />
          </mesh>
          {[
            [-3.6, -3.6],
            [3.6, -3.6],
            [-3.6, 3.6],
            [3.6, 3.6],
          ].map(([bx, bz], i) => (
            <group key={i} position={[bx, 0, bz]}>
              <mesh position={[0, 0.35, 0]} material={mats.stoneTrim}>
                <cylinderGeometry args={[0.42, 0.32, 0.7, 8]} />
              </mesh>
              <mesh position={[0, 0.8, 0]}>
                <sphereGeometry args={[0.2, 8, 8]} />
                <meshBasicMaterial color="#ff9d5c" />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* GRAND HALL: Two-Tier Cathedral Choir Overlook */}
      {room.type === 'grand_hall' && (
        <group>
          <mesh position={[0, 0.875, 0]} material={mats.stone}>
            <boxGeometry args={[4.2, 1.75, 3.6]} />
          </mesh>
          <mesh position={[0, 1.78, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.gold}>
            <ringGeometry args={[1.1, 1.35, 4]} />
          </mesh>
          {[-1.6, 1.6].map((bz, bi) => (
            <mesh key={bi} position={[0, 2.15, bz]} material={mats.stoneTrim}>
              <boxGeometry args={[4.0, 0.75, 0.22]} />
            </mesh>
          ))}
          {[0, 1, 2, 3, 4].map((step) => {
            const stepTop = (step + 1) * 0.35;
            const distFromCenter = 2.1 + (4 - step) * 0.55 - 0.275;
            return (
              <group key={step}>
                <mesh position={[distFromCenter, stepTop / 2, 0]} material={mats.stoneTrim}>
                  <boxGeometry args={[0.56, stepTop, 3.0]} />
                </mesh>
                <mesh position={[-distFromCenter, stepTop / 2, 0]} material={mats.stoneTrim}>
                  <boxGeometry args={[0.56, stepTop, 3.0]} />
                </mesh>
              </group>
            );
          })}
        </group>
      )}

      {/* BELFRY: Hanging Giant Bronze Monastery Bell */}
      {isBelfry && !isStair && (
        <group position={[0, WALL_HEIGHT - 1.35, 0]}>
          <mesh position={[0, 0.85, 0]}>
            <boxGeometry args={[3.8, 0.34, 0.34]} />
            <meshStandardMaterial color="#4f3422" roughness={0.85} />
          </mesh>
          <mesh material={mats.gold}>
            <coneGeometry args={[0.9, 1.35, 12]} />
          </mesh>
          <mesh position={[0, -0.7, 0]} material={mats.gold}>
            <sphereGeometry args={[0.22, 8, 8]} />
          </mesh>
        </group>
      )}

      {/* EXIT ROOM: Twin Ritual Braziers flanking the Sanctuary Gate */}
      {room.type === 'exit_room' && (
        <group>
          <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.gold}>
            <ringGeometry args={[2.5, 2.85, 16]} />
          </mesh>
          {[-2.8, 2.8].map((bx, i) => (
            <group key={i} position={[bx, 0, -2.8]}>
              <mesh position={[0, 0.85, 0]} material={mats.stoneTrim}>
                <cylinderGeometry args={[0.3, 0.42, 1.7, 8]} />
              </mesh>
              <mesh position={[0, 1.85, 0]}>
                <sphereGeometry args={[0.26, 8, 8]} />
                <meshBasicMaterial color="#ffe49e" />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {renderChunkWall('north', !!room.connections.north)}
      {renderChunkWall('south', !!room.connections.south)}
      {renderChunkWall('east', !!room.connections.east)}
      {renderChunkWall('west', !!room.connections.west)}
    </group>
  );
}

function createDreamPaintingTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 160);
  grad.addColorStop(0, '#36234a');
  grad.addColorStop(1, '#d98a52');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 160);

  // Surreal staring golden eye floating over monastery spire
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath();
  ctx.ellipse(64, 54, 34, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#a82230';
  ctx.beginPath();
  ctx.arc(64, 54, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0c0812';
  ctx.beginPath();
  ctx.arc(64, 54, 5, 0, Math.PI * 2);
  ctx.fill();

  // Crooked spire below
  ctx.fillStyle = '#24182b';
  ctx.beginPath();
  ctx.moveTo(38, 160);
  ctx.lineTo(64, 92);
  ctx.lineTo(90, 160);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function CastlePropSupport({
  kind,
  hasItem,
}: {
  kind: 'barrel' | 'crate' | 'pedestal' | 'table';
  hasItem: boolean;
}) {
  return (
    <group position={[0, -1.12, 0]}>
      {kind === 'barrel' && (
        <group>
          <mesh position={[0, 0.54, 0]}>
            <cylinderGeometry args={[0.42, 0.46, 1.08, 10]} />
            <meshStandardMaterial color="#593c26" roughness={0.86} />
          </mesh>
          <mesh position={[0, 0.24, 0]}>
            <cylinderGeometry args={[0.46, 0.47, 0.08, 10]} />
            <meshStandardMaterial color="#2a282e" roughness={0.5} metalness={0.75} />
          </mesh>
          <mesh position={[0, 0.84, 0]}>
            <cylinderGeometry args={[0.44, 0.45, 0.08, 10]} />
            <meshStandardMaterial color="#2a282e" roughness={0.5} metalness={0.75} />
          </mesh>
        </group>
      )}
      {kind === 'crate' && (
        <group>
          <mesh position={[0, 0.5, 0]}>
            <boxGeometry args={[0.96, 1.0, 0.96]} />
            <meshStandardMaterial color="#63452d" roughness={0.88} />
          </mesh>
          <mesh position={[0, 0.5, 0.49]}>
            <boxGeometry args={[0.82, 0.12, 0.04]} />
            <meshStandardMaterial color="#3d2a1b" roughness={0.9} />
          </mesh>
        </group>
      )}
      {kind === 'pedestal' && (
        <group>
          <mesh position={[0, 0.14, 0]}>
            <boxGeometry args={[0.86, 0.28, 0.86]} />
            <meshStandardMaterial color="#8f8578" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.56, 0]}>
            <cylinderGeometry args={[0.28, 0.34, 0.72, 8]} />
            <meshStandardMaterial color="#9e9486" roughness={0.84} />
          </mesh>
          <mesh position={[0, 0.96, 0]}>
            <boxGeometry args={[0.84, 0.16, 0.84]} />
            <meshStandardMaterial color="#8f8578" roughness={0.84} />
          </mesh>
        </group>
      )}
      {kind === 'table' && (
        <group>
          <mesh position={[0, 0.98, 0]}>
            <boxGeometry args={[1.18, 0.12, 0.78]} />
            <meshStandardMaterial color="#543823" roughness={0.85} />
          </mesh>
          {[
            [-0.48, -0.28],
            [0.48, -0.28],
            [-0.48, 0.28],
            [0.48, 0.28],
          ].map(([lx, lz], i) => (
            <mesh key={i} position={[lx, 0.48, lz]}>
              <boxGeometry args={[0.1, 0.96, 0.1]} />
              <meshStandardMaterial color="#3e2919" roughness={0.88} />
            </mesh>
          ))}
        </group>
      )}

      {/* Small warm wax candle + subtle golden highlight ring so items on props are unmistakable! */}
      {hasItem && (
        <group position={[0, 1.08, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.26, 0.38, 16]} />
            <meshBasicMaterial color="#f5d47a" transparent opacity={0.7} />
          </mesh>
          <mesh position={[0.28, 0.1, 0.18]}>
            <cylinderGeometry args={[0.038, 0.042, 0.2, 6]} />
            <meshStandardMaterial color="#f0e6d0" roughness={0.85} />
          </mesh>
          <mesh position={[0.28, 0.24, 0.18]}>
            <sphereGeometry args={[0.065, 6, 6]} />
            <meshBasicMaterial color="#ffd87a" />
          </mesh>
        </group>
      )}
    </group>
  );
}

function PickupMesh({ pickup }: { pickup: DreamPickup }) {
  const itemRef = useRef<THREE.Group>(null);
  const def = ITEM_CATALOG[pickup.itemId];
  const isHover = pickup.itemId === 'egg' || pickup.placement === 'hover' || pickup.placement === 'prop';
  const isShelf = pickup.placement === 'shelf';
  const propSupport = pickup.propSupport;

  const dreamPaintingTex = useMemo(
    () => (pickup.itemId === 'painting' ? createDreamPaintingTexture() : null),
    [pickup.itemId],
  );

  useEffect(() => {
    return () => {
      dreamPaintingTex?.dispose();
    };
  }, [dreamPaintingTex]);

  useFrame(({ clock }) => {
    if (!itemRef.current || !isHover) return;
    const t = clock.getElapsedTime();
    itemRef.current.position.y = (pickup.placement === 'prop' ? 0.14 : 0) + Math.sin(t * 2.3 + pickup.position.x) * 0.08;
    itemRef.current.rotation.y = t * 1.05;
  });

  if (pickup.collected) {
    if (propSupport) {
      return (
        <group position={[pickup.position.x, pickup.position.y, pickup.position.z]} rotation={[0, pickup.rotationY ?? 0, 0]}>
          <CastlePropSupport kind={propSupport} hasItem={false} />
        </group>
      );
    }
    if (!isShelf) return null;
    return (
      <group
        position={[pickup.position.x, pickup.position.y - 0.16, pickup.position.z]}
        rotation={[0, pickup.rotationY ?? 0, 0]}
      >
        <mesh>
          <boxGeometry args={[1.32, 0.12, 0.58]} />
          <meshStandardMaterial color="#634835" roughness={0.82} />
        </mesh>
        {[-0.44, 0.44].map((bx, bi) => (
          <mesh key={bi} position={[bx, -0.18, -0.12]} rotation={[0.45, 0, 0]}>
            <boxGeometry args={[0.1, 0.32, 0.18]} />
            <meshStandardMaterial color="#4a3425" roughness={0.85} />
          </mesh>
        ))}
      </group>
    );
  }

  const c = def.color ?? '#e8c55a';
  const id = pickup.itemId;

  return (
    <group position={[pickup.position.x, pickup.position.y, pickup.position.z]} rotation={[0, pickup.rotationY ?? 0, 0]}>
      {propSupport && <CastlePropSupport kind={propSupport} hasItem={true} />}
      {/* Stylized chunky wall shelf with angled corbel brackets */}
      {isShelf && (
        <group position={[0, -0.16, 0]}>
          <mesh>
            <boxGeometry args={[1.32, 0.12, 0.58]} />
            <meshStandardMaterial color="#634835" roughness={0.82} />
          </mesh>
          {[-0.44, 0.44].map((bx, bi) => (
            <mesh key={bi} position={[bx, -0.18, -0.12]} rotation={[0.45, 0, 0]}>
              <boxGeometry args={[0.1, 0.32, 0.18]} />
              <meshStandardMaterial color="#4a3425" roughness={0.85} />
            </mesh>
          ))}
        </group>
      )}

      <group ref={itemRef}>
        {/* === DREAM EGG: Glossy ovoid relic with ornate golden filigree belly band === */}
        {id === 'egg' && (
          <>
            <mesh scale={[0.5, 0.72, 0.5]}>
              <sphereGeometry args={[1, 16, 14]} />
              <meshStandardMaterial color="#fff7e8" emissive="#f5d593" emissiveIntensity={0.82} roughness={0.22} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0.12]}>
              <torusGeometry args={[0.51, 0.045, 8, 20]} />
              <meshStandardMaterial color="#e0b548" metalness={0.75} roughness={0.25} />
            </mesh>
            <mesh rotation={[Math.PI / 2 + 0.18, 0.25, 0]}>
              <torusGeometry args={[0.84, 0.035, 6, 22]} />
              <meshBasicMaterial color="#ffe2a8" transparent opacity={0.72} />
            </mesh>
          </>
        )}

        {/* === PUZZLE ITEMS (Chunky, expressive Hello Neighbor-style stylized 3D props!) === */}
        {id === 'thunderbolt' && (
          <group position={[0, isShelf ? 0.14 : 0.08, 0]} rotation={[0, 0, -0.22]}>
            <mesh position={[-0.08, 0.3, 0]} rotation={[0, 0, -0.35]}>
              <boxGeometry args={[0.2, 0.44, 0.14]} />
              <meshStandardMaterial color="#8cc2ff" emissive="#4d9dff" emissiveIntensity={0.75} roughness={0.25} />
            </mesh>
            <mesh position={[0.04, 0.08, 0]} rotation={[0, 0, 0.65]}>
              <boxGeometry args={[0.18, 0.36, 0.14]} />
              <meshStandardMaterial color="#d4ebff" emissive="#7cc0ff" emissiveIntensity={0.85} roughness={0.2} />
            </mesh>
            <mesh position={[0.1, -0.18, 0]} rotation={[0, 0, -0.35]}>
              <coneGeometry args={[0.13, 0.36, 4]} />
              <meshStandardMaterial color="#f0f8ff" emissive="#8cc8ff" emissiveIntensity={0.9} roughness={0.2} />
            </mesh>
          </group>
        )}

        {id === 'candle' && (
          <group position={[0, isShelf ? 0.02 : 0, 0]}>
            {/* Chunky brass saucer + curved finger-loop handle */}
            <mesh position={[0, -0.08, 0]}>
              <cylinderGeometry args={[0.24, 0.28, 0.08, 12]} />
              <meshStandardMaterial color="#a88240" metalness={0.55} roughness={0.35} />
            </mesh>
            <mesh position={[0.26, -0.02, 0]}>
              <torusGeometry args={[0.085, 0.024, 7, 12]} />
              <meshStandardMaterial color="#a88240" metalness={0.55} roughness={0.35} />
            </mesh>
            {/* Stubby slightly tilted melting wax pillar */}
            <mesh position={[0, 0.14, 0]} rotation={[0.04, 0, -0.06]}>
              <cylinderGeometry args={[0.1, 0.12, 0.42, 12]} />
              <meshStandardMaterial color="#f7ebd2" roughness={0.7} />
            </mesh>
            {/* Chunky wax drip blobs */}
            <mesh position={[0.09, 0.22, 0.05]}>
              <sphereGeometry args={[0.045, 7, 7]} />
              <meshStandardMaterial color="#f2e4c7" roughness={0.65} />
            </mesh>
            <mesh position={[-0.08, 0.15, 0.07]}>
              <sphereGeometry args={[0.038, 7, 7]} />
              <meshStandardMaterial color="#f2e4c7" roughness={0.65} />
            </mesh>
            {/* Layered teardrop flame */}
            <mesh position={[0, 0.41, 0]}>
              <coneGeometry args={[0.065, 0.18, 8]} />
              <meshBasicMaterial color="#ff9d3b" />
            </mesh>
            <mesh position={[0, 0.39, 0]}>
              <sphereGeometry args={[0.045, 8, 8]} />
              <meshBasicMaterial color="#fff1a6" />
            </mesh>
          </group>
        )}

        {id === 'small_angel_statue' && (
          <group position={[0, isShelf ? 0.0 : 0, 0]}>
            {/* Chunky octagonal base */}
            <mesh position={[0, -0.04, 0]}>
              <cylinderGeometry args={[0.2, 0.24, 0.1, 8]} />
              <meshStandardMaterial color="#b0a99f" roughness={0.88} />
            </mesh>
            {/* Flared sculpted robe */}
            <mesh position={[0, 0.2, 0]}>
              <cylinderGeometry args={[0.09, 0.17, 0.42, 9]} />
              <meshStandardMaterial color="#e0dad0" roughness={0.82} />
            </mesh>
            {/* Oversized cute-eerie round head + tilted golden halo */}
            <mesh position={[0, 0.48, 0]}>
              <sphereGeometry args={[0.115, 10, 10]} />
              <meshStandardMaterial color="#e6e0d6" roughness={0.82} />
            </mesh>
            <mesh position={[0, 0.64, -0.02]} rotation={[Math.PI / 2 - 0.18, 0, 0.14]}>
              <torusGeometry args={[0.11, 0.02, 6, 14]} />
              <meshStandardMaterial color="#e8c354" metalness={0.7} roughness={0.28} />
            </mesh>
            {/* Layered feathery swept cartoon wings */}
            {[-1, 1].map((side) => (
              <group key={side} position={[side * 0.15, 0.3, -0.07]} rotation={[0.15, 0, side * -0.45]}>
                <mesh>
                  <boxGeometry args={[0.24, 0.32, 0.06]} />
                  <meshStandardMaterial color="#ede8df" roughness={0.78} />
                </mesh>
                <mesh position={[side * 0.06, -0.1, 0]} rotation={[0, 0, side * 0.25]}>
                  <boxGeometry args={[0.18, 0.22, 0.05]} />
                  <meshStandardMaterial color="#ded8ce" roughness={0.8} />
                </mesh>
              </group>
            ))}
          </group>
        )}

        {id === 'golden_sword' && (
          /* Rest flat horizontally on shelves/floors so it never clips through the wooden shelf! */
          <group
            position={[0, isShelf ? -0.04 : -0.02, 0]}
            rotation={isHover ? [0, 0, -0.38] : [Math.PI / 2, 0.08, Math.PI / 2]}
          >
            {/* Chunky tapered cartoon-fantasy broadsword blade */}
            <mesh position={[0, 0.26, 0]}>
              <boxGeometry args={[0.15, 0.78, 0.055]} />
              <meshStandardMaterial color="#f7cf54" emissive="#8c6d1a" emissiveIntensity={0.38} metalness={0.72} roughness={0.25} />
            </mesh>
            <mesh position={[0, 0.74, 0]}>
              <coneGeometry args={[0.1, 0.22, 4]} />
              <meshStandardMaterial color="#ffe27d" emissive="#a8811d" emissiveIntensity={0.45} metalness={0.75} roughness={0.2} />
            </mesh>
            {/* Oversized curved winged crossguard */}
            <mesh position={[0, -0.12, 0]}>
              <boxGeometry args={[0.46, 0.1, 0.11]} />
              <meshStandardMaterial color="#d4a42f" metalness={0.7} roughness={0.3} />
            </mesh>
            {/* Leather-wrapped grip + bulbous ruby pommel */}
            <mesh position={[0, -0.28, 0]}>
              <cylinderGeometry args={[0.045, 0.04, 0.26, 8]} />
              <meshStandardMaterial color="#593522" roughness={0.8} />
            </mesh>
            <mesh position={[0, -0.44, 0]}>
              <sphereGeometry args={[0.08, 10, 10]} />
              <meshStandardMaterial color="#c92c3c" emissive="#75121d" emissiveIntensity={0.4} roughness={0.25} />
            </mesh>
          </group>
        )}

        {/* === COLORED CHEST KEYS (Chunky oversized cartoon skeleton keys!) === */}
        {id.startsWith('key_') && (
          <group position={[0, isShelf ? -0.05 : -0.04, 0]} rotation={[Math.PI / 2, 0, 0.35]}>
            {/* Ornate cloverleaf key bow */}
            <mesh position={[-0.22, 0, 0]}>
              <torusGeometry args={[0.13, 0.038, 8, 14]} />
              <meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.42} metalness={0.62} roughness={0.3} />
            </mesh>
            <mesh position={[-0.28, 0.11, 0]}>
              <sphereGeometry args={[0.048, 8, 8]} />
              <meshStandardMaterial color={c} metalness={0.65} roughness={0.3} />
            </mesh>
            <mesh position={[-0.28, -0.11, 0]}>
              <sphereGeometry args={[0.048, 8, 8]} />
              <meshStandardMaterial color={c} metalness={0.65} roughness={0.3} />
            </mesh>
            {/* Collar ring + chunky shaft */}
            <mesh position={[-0.08, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.055, 0.055, 0.06, 8]} />
              <meshStandardMaterial color={c} metalness={0.65} roughness={0.3} />
            </mesh>
            <mesh position={[0.1, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.034, 0.034, 0.4, 8]} />
              <meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.42} metalness={0.62} roughness={0.3} />
            </mesh>
            {/* Twin notched key teeth */}
            <mesh position={[0.18, -0.075, 0]}>
              <boxGeometry args={[0.055, 0.13, 0.04]} />
              <meshStandardMaterial color={c} metalness={0.65} roughness={0.3} />
            </mesh>
            <mesh position={[0.26, -0.06, 0]}>
              <boxGeometry args={[0.055, 0.1, 0.04]} />
              <meshStandardMaterial color={c} metalness={0.65} roughness={0.3} />
            </mesh>
          </group>
        )}

        {/* === POWERUP / SPECIAL ITEMS (Chunky oddball cartoon relics + mystical halo ring!) === */}
        {id === 'painting' && (
          <group>
            <mesh>
              <boxGeometry args={[0.68, 0.84, 0.1]} />
              <meshStandardMaterial color="#4d311f" roughness={0.68} />
            </mesh>
            <mesh position={[0, 0, 0.055]}>
              <boxGeometry args={[0.56, 0.72, 0.02]} />
              <meshStandardMaterial color="#d4aa52" metalness={0.5} roughness={0.35} />
            </mesh>
            <mesh position={[0, 0, 0.072]}>
              <planeGeometry args={[0.48, 0.64]} />
              <meshStandardMaterial
                map={dreamPaintingTex ?? undefined}
                emissive="#4a2b14"
                emissiveIntensity={0.3}
              />
            </mesh>
          </group>
        )}

        {id === 'black_skull' && (
          <group>
            {/* Bulbous cartoon cranium */}
            <mesh position={[0, 0.08, 0]} scale={[1.05, 1.0, 1.08]}>
              <sphereGeometry args={[0.28, 12, 12]} />
              <meshStandardMaterial color="#231e2b" emissive="#3d1428" emissiveIntensity={0.5} roughness={0.38} />
            </mesh>
            {/* Protruding chunky jaw */}
            <mesh position={[0, -0.14, 0.12]}>
              <boxGeometry args={[0.28, 0.18, 0.24]} />
              <meshStandardMaterial color="#1d1824" roughness={0.45} />
            </mesh>
            {/* Deep hollow eye sockets with faint ember glint */}
            <mesh position={[-0.1, 0.06, 0.26]}>
              <sphereGeometry args={[0.075, 8, 8]} />
              <meshBasicMaterial color="#050408" />
            </mesh>
            <mesh position={[0.1, 0.06, 0.26]}>
              <sphereGeometry args={[0.075, 8, 8]} />
              <meshBasicMaterial color="#050408" />
            </mesh>
            <mesh position={[-0.1, 0.06, 0.31]}>
              <sphereGeometry args={[0.025, 6, 6]} />
              <meshBasicMaterial color="#ff5e7e" />
            </mesh>
            <mesh position={[0.1, 0.06, 0.31]}>
              <sphereGeometry args={[0.025, 6, 6]} />
              <meshBasicMaterial color="#ff5e7e" />
            </mesh>
          </group>
        )}

        {id === 'crown_of_eyes' && (
          <group>
            {/* Chunky flared royal gold band */}
            <mesh>
              <cylinderGeometry args={[0.36, 0.3, 0.18, 12]} />
              <meshStandardMaterial color="#e8c252" emissive="#8c6e20" emissiveIntensity={0.55} metalness={0.7} roughness={0.25} />
            </mesh>
            {/* 5 Crown spires with staring cartoon eyeballs! */}
            {[0, 1, 2, 3, 4].map((ei) => {
              const a = (ei / 5) * Math.PI * 2;
              const cx = Math.cos(a) * 0.33;
              const cz = Math.sin(a) * 0.33;
              return (
                <group key={ei} position={[cx, 0.18, cz]} rotation={[0, -a + Math.PI / 2, 0]}>
                  <mesh position={[0, -0.02, 0]}>
                    <coneGeometry args={[0.09, 0.22, 5]} />
                    <meshStandardMaterial color="#f0cc5e" metalness={0.72} roughness={0.25} />
                  </mesh>
                  <mesh position={[0, 0.12, 0]}>
                    <sphereGeometry args={[0.08, 8, 8]} />
                    <meshBasicMaterial color="#fff7e8" />
                  </mesh>
                  <mesh position={[0, 0.12, 0.065]}>
                    <sphereGeometry args={[0.038, 6, 6]} />
                    <meshBasicMaterial color="#140c1a" />
                  </mesh>
                </group>
              );
            })}
          </group>
        )}

        {id === 'legged_fish' && (
          <group>
            {/* Plump goofy cartoon fish body */}
            <mesh scale={[1.25, 0.65, 0.52]}>
              <sphereGeometry args={[0.32, 12, 12]} />
              <meshStandardMaterial color="#73b8cc" emissive="#256275" emissiveIntensity={0.48} roughness={0.32} />
            </mesh>
            {/* Dorsal fin */}
            <mesh position={[0, 0.24, 0]} rotation={[0, 0, -0.35]}>
              <coneGeometry args={[0.14, 0.2, 4]} />
              <meshStandardMaterial color="#589eb3" roughness={0.38} />
            </mesh>
            {/* Fanned tail fin */}
            <mesh position={[-0.44, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <coneGeometry args={[0.22, 0.26, 4]} />
              <meshStandardMaterial color="#589eb3" roughness={0.38} />
            </mesh>
            {/* Big googly cartoon side eyes */}
            {[-0.14, 0.14].map((ez, i) => (
              <group key={i} position={[0.24, 0.06, ez]}>
                <mesh>
                  <sphereGeometry args={[0.07, 8, 8]} />
                  <meshBasicMaterial color="#ffffff" />
                </mesh>
                <mesh position={[0.04, 0, ez > 0 ? 0.045 : -0.045]}>
                  <sphereGeometry args={[0.032, 6, 6]} />
                  <meshBasicMaterial color="#0b0b12" />
                </mesh>
              </group>
            ))}
            {/* Two quirky cartoon human-ish legs with little shoes/feet! */}
            {[-0.09, 0.09].map((lz, i) => (
              <group key={i} position={[0.04, -0.26, lz]}>
                <mesh>
                  <cylinderGeometry args={[0.03, 0.025, 0.3, 6]} />
                  <meshStandardMaterial color="#e8d0ba" roughness={0.75} />
                </mesh>
                <mesh position={[0.04, -0.16, 0]}>
                  <boxGeometry args={[0.12, 0.055, 0.065]} />
                  <meshStandardMaterial color="#d9bc9e" roughness={0.75} />
                </mesh>
              </group>
            ))}
          </group>
        )}

        {id === 'golden_arrow' && (
          <group rotation={[0, 0, -Math.PI / 4]}>
            <mesh>
              <cylinderGeometry args={[0.032, 0.032, 0.88, 8]} />
              <meshStandardMaterial color="#f2c64d" emissive="#a87c18" emissiveIntensity={0.58} metalness={0.72} roughness={0.24} />
            </mesh>
            {/* Oversized barbed arrowhead */}
            <mesh position={[0, 0.48, 0]}>
              <coneGeometry args={[0.13, 0.28, 4]} />
              <meshStandardMaterial color="#ffe48a" emissive="#e8b838" emissiveIntensity={0.72} metalness={0.75} roughness={0.2} />
            </mesh>
            {/* Chunky feathered fletching vanes */}
            {[-0.08, 0.08].map((fx, i) => (
              <mesh key={i} position={[fx, -0.36, 0]} rotation={[0, 0, fx < 0 ? 0.35 : -0.35]}>
                <boxGeometry args={[0.12, 0.22, 0.03]} />
                <meshStandardMaterial color="#fff1c7" roughness={0.65} />
              </mesh>
            ))}
          </group>
        )}

        {/* Powerups get a soft mystical halo ring so you immediately recognize them vs grounded puzzle items */}
        {pickup.placement === 'hover' && id !== 'egg' && (
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, -0.38, 0]}>
            <torusGeometry args={[0.5, 0.025, 6, 18]} />
            <meshBasicMaterial color={c} transparent opacity={0.52} />
          </mesh>
        )}
      </group>
    </group>
  );
}

function MouthMesh({ mouth, mats }: { mouth: DreamMouth; mats: SharedDreamMaterials }) {
  const jawRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!jawRef.current) return;
    const terror = useGameStore.getState().terror;
    const t = clock.getElapsedTime();
    const alive = terror > 25 ? (terror - 25) / 75 : 0;
    const chomp = mouth.fed ? 0.04 : 0.16 + alive * 0.34;
    jawRef.current.position.y = -0.34 - Math.abs(Math.sin(t * (1.8 + alive * 4))) * chomp;
    jawRef.current.rotation.x = Math.abs(Math.sin(t * (1.8 + alive * 4))) * (mouth.fed ? 0.05 : 0.28);
  });

  const mat = mouth.fed ? mats.mouthFed : mats.mouthFlesh;

  return (
    <group position={[mouth.position.x, mouth.position.y, mouth.position.z]} rotation={[0, mouth.rotationY, 0]}>
      {/* Chunky Tiered Tapered Shrine Pedestal */}
      <mesh position={[0, -0.92, 0]} material={mats.stoneTrim}>
        <cylinderGeometry args={[1.15, 1.52, 0.88, 10]} />
      </mesh>
      <mesh position={[0, -0.44, 0]} material={mats.stone}>
        <cylinderGeometry args={[1.28, 1.2, 0.16, 10]} />
      </mesh>
      {/* Bulbous upper lip / cartoon-grotesque snout */}
      <mesh position={[0, 0.3, 0]} scale={[1.18, 0.68, 0.96]} material={mat}>
        <sphereGeometry args={[0.92, 14, 12]} />
      </mesh>
      {/* Flared nostril bumps on upper snout */}
      {[-0.36, 0.36].map((nx, i) => (
        <mesh key={i} position={[nx, 0.56, 0.62]} material={mat}>
          <sphereGeometry args={[0.18, 8, 8]} />
        </mesh>
      ))}
      {/* Deep dark gullet + curling cartoon tongue */}
      <mesh position={[0, -0.02, 0.38]}>
        <sphereGeometry args={[0.58, 10, 10]} />
        <meshBasicMaterial color={mouth.fed ? '#3b4d38' : '#140307'} />
      </mesh>
      {!mouth.fed && (
        <mesh position={[0, -0.18, 0.62]} rotation={[0.25, 0, 0]} scale={[1.1, 0.35, 1.3]}>
          <sphereGeometry args={[0.3, 10, 8]} />
          <meshStandardMaterial color="#b5364a" roughness={0.35} />
        </mesh>
      )}
      {/* Upper chunky cartoon chomper teeth */}
      {[-0.44, -0.16, 0.16, 0.44].map((tx, i) => (
        <mesh key={i} position={[tx, 0.06, 0.78]} rotation={[Math.PI, 0, (i - 1.5) * 0.08]}>
          <coneGeometry args={[0.11, 0.28, 6]} />
          <meshStandardMaterial color="#f5efe2" roughness={0.35} />
        </mesh>
      ))}
      {/* Articulated chomping lower jaw with lower teeth */}
      <group ref={jawRef} position={[0, -0.34, 0.12]}>
        <mesh scale={[1.08, 0.46, 0.9]} material={mat}>
          <sphereGeometry args={[0.86, 14, 10]} />
        </mesh>
        {[-0.34, 0, 0.34].map((tx, i) => (
          <mesh key={i} position={[tx, 0.2, 0.64]}>
            <coneGeometry args={[0.1, 0.24, 6]} />
            <meshStandardMaterial color="#f5efe2" roughness={0.35} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function ChestMesh({ chest }: { chest: DreamChest }) {
  const colorMap: Record<DreamChest['color'], string> = {
    red: '#c73e3e',
    blue: '#3d82c7',
    gold: '#e0b73d',
    emerald: '#38ad6d',
  };
  const c = colorMap[chest.color];
  return (
    <group position={[chest.position.x, chest.position.y, chest.position.z]} rotation={[0, chest.rotationY, 0]}>
      {/* Chunky tapered wooden chest base */}
      <mesh position={[0, 0.42, 0]}>
        <boxGeometry args={[1.44, 0.84, 0.94]} />
        <meshStandardMaterial color="#4a3324" roughness={0.76} />
      </mesh>
      {/* Dark recessed hollow interior visible when opened */}
      {chest.opened && (
        <mesh position={[0, 0.845, 0]}>
          <boxGeometry args={[1.24, 0.04, 0.74]} />
          <meshStandardMaterial color="#17100c" roughness={0.95} />
        </mesh>
      )}
      {/* Iron reinforcement corner bands */}
      {[-0.64, 0.64].map((bx, i) => (
        <mesh key={i} position={[bx, 0.42, 0]}>
          <boxGeometry args={[0.14, 0.88, 0.98]} />
          <meshStandardMaterial color="#2a2930" metalness={0.55} roughness={0.45} />
        </mesh>
      ))}
      {/* Rounded arched cartoon barrel lid — DoubleSide + solid underside wooden plate so it NEVER looks invisible! */}
      <group
        position={[0, chest.opened ? 0.88 : 0.86, chest.opened ? -0.45 : 0]}
        rotation={[chest.opened ? -1.25 : 0, 0, 0]}
      >
        <group position={[0, 0, chest.opened ? 0.45 : 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]} scale={[0.62, 1, 1]}>
            <cylinderGeometry args={[0.48, 0.48, 1.48, 12, 1, false, 0, Math.PI]} />
            <meshStandardMaterial
              color={c}
              emissive={c}
              emissiveIntensity={chest.opened ? 0.06 : 0.34}
              roughness={0.42}
              metalness={0.35}
              side={THREE.DoubleSide}
            />
          </mesh>
          {/* Solid wooden underside rim & inner lid backing */}
          <mesh position={[0, 0.03, 0]}>
            <boxGeometry args={[1.46, 0.08, 0.96]} />
            <meshStandardMaterial color="#362418" roughness={0.85} />
          </mesh>
          {/* Lid iron straps */}
          {[-0.62, 0.62].map((bx, i) => (
            <mesh key={i} position={[bx, 0.14, 0]}>
              <boxGeometry args={[0.14, 0.36, 0.96]} />
              <meshStandardMaterial color="#2a2930" metalness={0.55} roughness={0.45} />
            </mesh>
          ))}
        </group>
      </group>
      {/* Oversized cartoon padlock on the front when locked */}
      {!chest.opened && (
        <group position={[0, 0.72, 0.5]}>
          <mesh>
            <boxGeometry args={[0.28, 0.3, 0.12]} />
            <meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.4} metalness={0.65} roughness={0.28} />
          </mesh>
          <mesh position={[0, 0.18, 0]}>
            <torusGeometry args={[0.095, 0.032, 7, 12, Math.PI]} />
            <meshStandardMaterial color="#cfd5de" metalness={0.8} roughness={0.22} />
          </mesh>
        </group>
      )}
    </group>
  );
}

function DoorMesh({ door }: { door: DreamDoor }) {
  if (door.unlocked && door.type !== 'wooden_exit') return null;

  const isExit = door.type === 'wooden_exit';
  const colorByType: Partial<Record<DreamDoor['type'], string>> = {
    dark_cloud: '#212233',
    trap_door: '#5c402a',
    stone_wall: '#a39c92',
    symbol_door: '#453a54',
    beetle_door: '#54451c',
    wooden_exit: door.unlocked ? '#9c602e' : '#52351f',
  };

  return (
    <group position={[door.position.x, door.position.y, door.position.z]} rotation={[0, door.rotationY, 0]}>
      {door.type === 'dark_cloud' ? (
        /* Billowing cluster of bulbous dark storm-cloud puffs blocking the doorway */
        <group position={[0, 2.2, 0]}>
          {[
            [-0.95, -0.8, 0, 1.15],
            [0.95, -0.7, 0.1, 1.1],
            [0, 0.1, -0.05, 1.45],
            [-0.85, 1.1, 0.08, 1.18],
            [0.85, 1.15, -0.05, 1.15],
            [0, 1.9, 0, 1.05],
          ].map(([cx, cy, cz, r], i) => (
            <mesh key={i} position={[cx, cy, cz]}>
              <dodecahedronGeometry args={[r, 1]} />
              <meshStandardMaterial color="#232538" emissive="#334070" emissiveIntensity={0.42} roughness={0.95} />
            </mesh>
          ))}
        </group>
      ) : door.type === 'stone_wall' ? (
        /* Chunky uneven stacked cartoon cobblestone blocks sealing the archway */
        <group>
          {[
            [-1.1, 0.6, 0, 1.5, 1.15, 0.62, 0.02],
            [0.65, 0.6, 0.04, 1.9, 1.15, 0.64, -0.02],
            [-0.65, 1.75, -0.03, 1.95, 1.15, 0.66, -0.03],
            [1.1, 1.75, 0.02, 1.45, 1.15, 0.6, 0.03],
            [-1.05, 2.9, 0.03, 1.55, 1.15, 0.64, 0.02],
            [0.7, 2.9, -0.02, 1.85, 1.15, 0.62, -0.02],
            [-0.4, 4.05, 0, 2.2, 1.15, 0.64, -0.01],
            [1.15, 4.05, 0.02, 1.35, 1.15, 0.6, 0.02],
          ].map(([bx, by, bz, w, h, d, rz], i) => (
            <mesh key={i} position={[bx, by, bz]} rotation={[0, 0, rz]}>
              <boxGeometry args={[w, h, d]} />
              <meshStandardMaterial color={i % 2 === 0 ? '#a8a095' : '#968f85'} roughness={0.92} />
            </mesh>
          ))}
          {/* Small recessed angel-statue niche in center */}
          <mesh position={[0, 1.85, 0.36]}>
            <cylinderGeometry args={[0.38, 0.44, 0.14, 8]} />
            <meshStandardMaterial color="#878077" roughness={0.9} />
          </mesh>
        </group>
      ) : (
        <mesh position={[0, isExit ? 1.85 : 2.4, 0]}>
          <boxGeometry args={[isExit ? 2.3 : DOORWAY_WIDTH, isExit ? 3.7 : 4.8, 0.54]} />
          <meshStandardMaterial
            color={colorByType[door.type]}
            emissive={isExit && door.unlocked ? '#e3a646' : '#000000'}
            emissiveIntensity={isExit && door.unlocked ? 0.85 : 0}
            roughness={0.78}
          />
        </mesh>
      )}

      {/* Chunky cross-braces & bolts for trap_door */}
      {door.type === 'trap_door' && (
        <group position={[0, 2.35, 0.3]}>
          <mesh rotation={[0, 0, 0.48]}>
            <boxGeometry args={[3.4, 0.3, 0.12]} />
            <meshStandardMaterial color="#382519" roughness={0.85} />
          </mesh>
          <mesh rotation={[0, 0, -0.48]}>
            <boxGeometry args={[3.4, 0.3, 0.12]} />
            <meshStandardMaterial color="#382519" roughness={0.85} />
          </mesh>
          <mesh>
            <cylinderGeometry args={[0.26, 0.26, 0.18, 8]} />
            <meshStandardMaterial color="#2d2e36" metalness={0.65} roughness={0.38} />
          </mesh>
        </group>
      )}

      {/* Sculpted Cartoon-Gothic Golden Scarab Beetle on beetle_door */}
      {door.type === 'beetle_door' && (
        <group position={[0, 2.25, 0.38]}>
          {/* Plump carapace */}
          <mesh scale={[1.05, 1.38, 0.52]}>
            <sphereGeometry args={[0.78, 12, 10]} />
            <meshStandardMaterial color="#c9a332" metalness={0.75} roughness={0.25} />
          </mesh>
          {/* Head & curved cartoon horns */}
          <mesh position={[0, 1.05, 0.05]}>
            <sphereGeometry args={[0.38, 10, 8]} />
            <meshStandardMaterial color="#b38d22" metalness={0.75} roughness={0.25} />
          </mesh>
          {[-0.26, 0.26].map((hx, i) => (
            <mesh key={i} position={[hx, 1.38, 0.08]} rotation={[0, 0, hx < 0 ? 0.42 : -0.42]}>
              <coneGeometry args={[0.1, 0.44, 6]} />
              <meshStandardMaterial color="#e0be53" metalness={0.78} roughness={0.22} />
            </mesh>
          ))}
          {/* 6 chunky legs */}
          {[-0.55, 0, 0.55].map((ly, i) => (
            <group key={i} position={[0, ly, 0]}>
              <mesh position={[-0.95, 0, 0]} rotation={[0, 0, 0.3]}>
                <boxGeometry args={[0.55, 0.12, 0.12]} />
                <meshStandardMaterial color="#8f6e18" metalness={0.7} roughness={0.35} />
              </mesh>
              <mesh position={[0.95, 0, 0]} rotation={[0, 0, -0.3]}>
                <boxGeometry args={[0.55, 0.12, 0.12]} />
                <meshStandardMaterial color="#8f6e18" metalness={0.7} roughness={0.35} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* Ornate chunky frame & tilted glowing tablet on symbol_door */}
      {door.type === 'symbol_door' && (
        <group position={[0, 2.35, 0.32]} rotation={[0, 0, 0.03]}>
          <mesh>
            <boxGeometry args={[1.95, 1.95, 0.14]} />
            <meshStandardMaterial color="#2a2236" roughness={0.8} />
          </mesh>
          <mesh position={[0, 0, 0.08]}>
            <boxGeometry args={[1.55, 1.55, 0.08]} />
            <meshStandardMaterial color="#7d6999" emissive="#b394eb" emissiveIntensity={0.55} />
          </mesh>
        </group>
      )}

      {/* Chunky wooden exit door paneling, iron hinges & oversized golden knob */}
      {isExit && (
        <group>
          <mesh position={[0, 3.75, 0]}>
            <boxGeometry args={[2.65, 0.28, 0.68]} />
            <meshStandardMaterial color="#3b2517" roughness={0.82} />
          </mesh>
          <mesh position={[0, 2.55, 0.3]}>
            <boxGeometry args={[1.7, 1.15, 0.06]} />
            <meshStandardMaterial color="#3f2718" roughness={0.8} />
          </mesh>
          <mesh position={[0, 1.1, 0.3]}>
            <boxGeometry args={[1.7, 1.15, 0.06]} />
            <meshStandardMaterial color="#3f2718" roughness={0.8} />
          </mesh>
          <mesh position={[0.78, 1.75, 0.38]}>
            <sphereGeometry args={[0.14, 10, 10]} />
            <meshStandardMaterial color="#f0c959" emissive="#e8c55a" emissiveIntensity={0.65} metalness={0.7} roughness={0.25} />
          </mesh>
        </group>
      )}
    </group>
  );
}

function createRuneTexture(symbolIndex: number, discovered: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Carved dark slate stone tablet background
  ctx.fillStyle = discovered ? '#261f16' : '#1b1624';
  ctx.fillRect(0, 0, 256, 256);

  // Carved outer border
  ctx.strokeStyle = discovered ? '#d8b86a' : '#8f74c4';
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 14, 228, 228);

  // Draw the exact matching rune from shared.tsx (scaled from 48x48 -> 256x256)
  ctx.save();
  ctx.translate(16, 16);
  ctx.scale(224 / 48, 224 / 48);
  ctx.strokeStyle = discovered ? '#f5d782' : '#d2baff';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowColor = discovered ? '#f0c44d' : '#a88ae0';
  ctx.shadowBlur = 12;

  const idx = symbolIndex % 9;
  ctx.beginPath();
  if (idx === 0) {
    ctx.moveTo(24, 6); ctx.lineTo(42, 38); ctx.lineTo(6, 38); ctx.closePath();
    ctx.moveTo(10, 28); ctx.lineTo(38, 28);
  } else if (idx === 1) {
    ctx.moveTo(24, 42); ctx.lineTo(42, 10); ctx.lineTo(6, 10); ctx.closePath();
    ctx.moveTo(28, 20); ctx.arc(24, 20, 4, 0, Math.PI * 2);
  } else if (idx === 2) {
    ctx.arc(24, 24, 16, 0, Math.PI * 2);
    ctx.moveTo(27, 24); ctx.arc(24, 24, 3, 0, Math.PI * 2);
    ctx.moveTo(24, 4); ctx.lineTo(24, 12);
    ctx.moveTo(24, 36); ctx.lineTo(24, 44);
  } else if (idx === 3) {
    ctx.moveTo(24, 4); ctx.lineTo(24, 44);
    ctx.moveTo(12, 16); ctx.lineTo(36, 16);
    ctx.moveTo(32, 30); ctx.arc(24, 30, 8, 0, Math.PI * 2);
  } else if (idx === 4) {
    ctx.arc(24, 24, 15, 0.55, Math.PI * 2 - 0.55);
    ctx.moveTo(32, 24); ctx.lineTo(42, 24);
  } else if (idx === 5) {
    ctx.moveTo(24, 6); ctx.lineTo(40, 24); ctx.lineTo(24, 42); ctx.lineTo(8, 24); ctx.closePath();
    ctx.moveTo(24, 6); ctx.lineTo(24, 42);
  } else if (idx === 6) {
    ctx.moveTo(6, 24); ctx.quadraticCurveTo(24, 6, 42, 24);
    ctx.quadraticCurveTo(24, 42, 6, 24);
    ctx.moveTo(29, 24); ctx.arc(24, 24, 5, 0, Math.PI * 2);
  } else if (idx === 7) {
    ctx.moveTo(8, 40); ctx.lineTo(24, 8); ctx.lineTo(40, 40);
    ctx.moveTo(14, 28); ctx.lineTo(34, 28);
    ctx.moveTo(18, 36); ctx.lineTo(30, 36);
  } else {
    ctx.moveTo(24, 6); ctx.lineTo(24, 42);
    ctx.moveTo(8, 14); ctx.lineTo(40, 34);
    ctx.moveTo(40, 14); ctx.lineTo(8, 34);
    ctx.moveTo(42, 24); ctx.arc(24, 24, 18, 0, Math.PI * 2);
  }
  ctx.stroke();
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function SymbolClueMesh({ clue }: { clue: SymbolClue }) {
  const texture = useMemo(
    () => createRuneTexture(clue.symbolIndex, clue.discovered),
    [clue.symbolIndex, clue.discovered],
  );

  useEffect(() => {
    return () => texture.dispose();
  }, [texture]);

  return (
    <group position={[clue.position.x, clue.position.y, clue.position.z]} rotation={[0, clue.rotationY, 0]}>
      {/* Chunky beveled carved stone plaque with corner rivets */}
      <mesh>
        <boxGeometry args={[1.56, 1.56, 0.14]} />
        <meshStandardMaterial color="#2a2433" roughness={0.85} />
      </mesh>
      {[
        [-0.64, 0.64],
        [0.64, 0.64],
        [-0.64, -0.64],
        [0.64, -0.64],
      ].map(([rx, ry], i) => (
        <mesh key={i} position={[rx, ry, 0.08]}>
          <sphereGeometry args={[0.06, 6, 6]} />
          <meshStandardMaterial color="#7d6e96" metalness={0.4} roughness={0.45} />
        </mesh>
      ))}
      {/* Glowing etched rune face facing inward into the room */}
      <mesh position={[0, 0, 0.08]}>
        <planeGeometry args={[1.32, 1.32]} />
        <meshBasicMaterial map={texture} />
      </mesh>
    </group>
  );
}

function LeggedFishTrail() {
  const target = useGameStore((s) => s.fishGuideTarget);
  const until = useGameStore((s) => s.fishGuideUntil);
  const groupRef = useRef<THREE.Group>(null);

  useFrame(({ camera, clock }) => {
    if (!groupRef.current || !target) return;
    if (performance.now() > until) {
      groupRef.current.visible = false;
      return;
    }
    groupRef.current.visible = true;
    const dir = new THREE.Vector3(target.x - camera.position.x, 0, target.z - camera.position.z);
    const dist = dir.length();
    if (dist > 0.5) {
      dir.normalize();
      const t = clock.getElapsedTime();
      const step = Math.min(dist, 4.5 + ((t * 3) % 6));
      groupRef.current.position.set(
        camera.position.x + dir.x * step,
        0.55 + Math.abs(Math.sin(t * 9)) * 0.25,
        camera.position.z + dir.z * step,
      );
      groupRef.current.rotation.y = Math.atan2(dir.x, dir.z) - Math.PI / 2;
    }
  });

  if (!target) return null;
  return (
    <group ref={groupRef}>
      <mesh scale={[1.25, 0.65, 0.52]}>
        <sphereGeometry args={[0.26, 10, 10]} />
        <meshStandardMaterial color="#7ae3f5" emissive="#2ea5bd" emissiveIntensity={0.75} roughness={0.3} />
      </mesh>
      <mesh position={[-0.36, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <coneGeometry args={[0.18, 0.22, 4]} />
        <meshStandardMaterial color="#58c4d9" emissive="#218da3" emissiveIntensity={0.6} />
      </mesh>
      {[-0.08, 0.08].map((lz, i) => (
        <mesh key={i} position={[0.04, -0.22, lz]}>
          <cylinderGeometry args={[0.025, 0.02, 0.24, 5]} />
          <meshStandardMaterial color="#f0d9c5" />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Surreal, dreamy neutral creatures inside quiet castle halls (Porcelain Bell-Keeper,
 * Lunar Moth Oracle, and Cloud-Antlered Stag) — interact with E to receive a gift & calm Terror!
 */
function NeutralDreamCreatureMesh({ creature }: { creature: DreamNeutralCreature }) {
  const rootRef = useRef<THREE.Group>(null);
  const haloRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (rootRef.current) {
      rootRef.current.position.y = creature.position.y + 0.12 + Math.sin(t * 1.4 + creature.position.x) * 0.14;
    }
    if (haloRef.current) {
      haloRef.current.rotation.y = t * 0.65;
      haloRef.current.rotation.z = Math.sin(t * 0.9) * 0.18;
    }
  });

  const glowIntensity = creature.interacted ? 0.18 : 0.72;

  return (
    <group
      ref={rootRef}
      position={[creature.position.x, creature.position.y, creature.position.z]}
      rotation={[0, creature.rotationY, 0]}
    >
      {/* Porcelain Bell-Keeper: floating headless porcelain robed sage with glowing brass bell-head & golden halo */}
      {creature.type === 'porcelain_monk' && (
        <group>
          <mesh position={[0, 1.05, 0]}>
            <cylinderGeometry args={[0.24, 0.56, 1.75, 12]} />
            <meshStandardMaterial color="#ece5d8" roughness={0.35} metalness={0.08} />
          </mesh>
          <mesh position={[0, 1.82, 0]} scale={[1.1, 0.55, 0.9]}>
            <sphereGeometry args={[0.34, 10, 10]} />
            <meshStandardMaterial color="#dfd6c5" roughness={0.4} />
          </mesh>
          {/* Floating glowing brass cathedral bell hovering where the head should be */}
          <mesh position={[0, 2.38, 0]}>
            <coneGeometry args={[0.28, 0.48, 12]} />
            <meshStandardMaterial color="#e0be6d" emissive="#d8a848" emissiveIntensity={glowIntensity} roughness={0.28} metalness={0.75} />
          </mesh>
          <mesh position={[0, 2.1, 0]}>
            <sphereGeometry args={[0.08, 8, 8]} />
            <meshBasicMaterial color="#fff3cc" />
          </mesh>
          <group ref={haloRef} position={[0, 2.38, 0]}>
            <mesh rotation={[Math.PI / 3, 0, 0]}>
              <torusGeometry args={[0.52, 0.025, 6, 18]} />
              <meshBasicMaterial color="#f5dc93" />
            </mesh>
          </group>
        </group>
      )}

      {/* Lunar Moth Oracle: hovering luminous cream-and-gold sage with 4 translucent shimmering wings */}
      {creature.type === 'moth_oracle' && (
        <group>
          <mesh position={[0, 1.35, 0]}>
            <capsuleGeometry args={[0.22, 0.95, 6, 10]} />
            <meshStandardMaterial color="#f3ebd8" emissive="#d6c294" emissiveIntensity={glowIntensity * 0.55} roughness={0.45} />
          </mesh>
          {/* 4 Sculpted Luminous Moth Wings */}
          {[-1, 1].map((side) => (
            <group key={side}>
              <mesh position={[side * 0.72, 1.65, -0.14]} rotation={[0.15, side * -0.35, side * 0.28]}>
                <boxGeometry args={[1.15, 0.78, 0.04]} />
                <meshStandardMaterial color="#f7f0de" emissive="#e8cf95" emissiveIntensity={glowIntensity * 0.65} transparent opacity={0.82} roughness={0.3} />
              </mesh>
              <mesh position={[side * 0.55, 1.05, -0.18]} rotation={[0.1, side * -0.28, side * -0.32]}>
                <boxGeometry args={[0.82, 0.56, 0.04]} />
                <meshStandardMaterial color="#e5dcc6" emissive="#cbb07c" emissiveIntensity={glowIntensity * 0.45} transparent opacity={0.76} roughness={0.35} />
              </mesh>
            </group>
          ))}
          <group ref={haloRef} position={[0, 2.25, 0]}>
            <mesh>
              <octahedronGeometry args={[0.22, 0]} />
              <meshBasicMaterial color="#fff3cf" />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.42, 0.02, 6, 16]} />
              <meshBasicMaterial color="#f0d184" />
            </mesh>
          </group>
        </group>
      )}

      {/* Cloud-Antlered Stag: floating alabaster spirit deer with gilded celestial clock-ring antlers */}
      {creature.type === 'clockwork_deer' && (
        <group>
          <mesh position={[0, 1.18, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <capsuleGeometry args={[0.3, 0.85, 6, 10]} />
            <meshStandardMaterial color="#ebe6dc" emissive="#c4d6e8" emissiveIntensity={glowIntensity * 0.4} roughness={0.45} />
          </mesh>
          <mesh position={[0, 1.65, 0.48]} rotation={[-0.35, 0, 0]}>
            <cylinderGeometry args={[0.14, 0.2, 0.68, 8]} />
            <meshStandardMaterial color="#ebe6dc" roughness={0.45} />
          </mesh>
          <mesh position={[0, 2.02, 0.68]} scale={[0.75, 0.8, 1.25]}>
            <sphereGeometry args={[0.2, 10, 8]} />
            <meshStandardMaterial color="#f5f0e6" roughness={0.4} />
          </mesh>
          {/* Floating Gilded Antler Rings */}
          <group ref={haloRef} position={[0, 2.48, 0.58]}>
            <mesh position={[-0.34, 0, 0]} rotation={[0, 0.3, 0.45]}>
              <torusGeometry args={[0.28, 0.025, 6, 14]} />
              <meshStandardMaterial color="#e8c774" emissive="#d8b058" emissiveIntensity={glowIntensity} metalness={0.8} roughness={0.25} />
            </mesh>
            <mesh position={[0.34, 0, 0]} rotation={[0, -0.3, -0.45]}>
              <torusGeometry args={[0.28, 0.025, 6, 14]} />
              <meshStandardMaterial color="#e8c774" emissive="#d8b058" emissiveIntensity={glowIntensity} metalness={0.8} roughness={0.25} />
            </mesh>
          </group>
        </group>
      )}
    </group>
  );
}

/**
 * Surreal Floating Exterior Cloud Creatures (Lantern Sky-Whales & Haloed Bell-Jellyfish)
 * drifting peacefully outside the castle on the clouds — visible through open-sky windows & lookouts!
 */
function SurrealCloudDrifters({ rooms, mats }: { rooms: DreamRoom[]; mats: SharedDreamMaterials }) {
  const groupRef = useRef<THREE.Group>(null);
  const orbitData = useMemo(() => {
    let minX = -20;
    let maxX = 20;
    let minZ = -20;
    let maxZ = 20;
    for (const r of rooms) {
      const hx = (r.size?.x ?? 16) / 2;
      const hz = (r.size?.z ?? 16) / 2;
      minX = Math.min(minX, r.center.x - hx);
      maxX = Math.max(maxX, r.center.x + hx);
      minZ = Math.min(minZ, r.center.z - hz);
      maxZ = Math.max(maxZ, r.center.z + hz);
    }
    return {
      midX: (minX + maxX) / 2,
      midZ: (minZ + maxZ) / 2,
      outerR: Math.hypot((maxX - minX) / 2, (maxZ - minZ) / 2),
    };
  }, [rooms]);

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    groupRef.current.rotation.y = clock.getElapsedTime() * 0.028;
  });

  return (
    <group ref={groupRef} position={[orbitData.midX, 0, orbitData.midZ]}>
      {/* 4 Giant Alabaster Lantern Sky-Whales swimming slowly through the outer clouds */}
      {[0, 1, 2, 3].map((wi) => {
        const a = (wi / 4) * Math.PI * 2 + 0.4;
        const r = orbitData.outerR + 44 + (wi % 2) * 14;
        const wy = 14 + (wi % 3) * 6;
        return (
          <group key={`whale_${wi}`} position={[Math.cos(a) * r, wy, Math.sin(a) * r]} rotation={[0, -a, 0]}>
            {/* Streamlined alabaster dream-whale body */}
            <mesh scale={[1.15, 0.85, 3.2]} material={mats.cloud}>
              <sphereGeometry args={[2.2, 12, 10]} />
            </mesh>
            {/* Swept pectoral fins */}
            <mesh position={[-3.2, -0.4, 0.8]} rotation={[0.1, 0.3, -0.25]} scale={[2.4, 0.2, 0.9]} material={mats.cloud}>
              <sphereGeometry args={[1, 8, 8]} />
            </mesh>
            <mesh position={[3.2, -0.4, 0.8]} rotation={[0.1, -0.3, 0.25]} scale={[2.4, 0.2, 0.9]} material={mats.cloud}>
              <sphereGeometry args={[1, 8, 8]} />
            </mesh>
            {/* Tail fluke */}
            <mesh position={[0, 0.4, -7.2]} rotation={[0.2, 0, 0]} scale={[2.8, 0.25, 1.3]} material={mats.cloud}>
              <sphereGeometry args={[1, 8, 8]} />
            </mesh>
            {/* Hanging glowing golden dream-lantern beneath chin */}
            <mesh position={[0, -2.6, 5.2]}>
              <octahedronGeometry args={[0.75, 0]} />
              <meshBasicMaterial color="#ffe49e" />
            </mesh>
          </group>
        );
      })}

      {/* 6 Opalescent Haloed Bell-Jellyfish floating serenely outside the windows */}
      {[0, 1, 2, 3, 4, 5].map((ji) => {
        const a = (ji / 6) * Math.PI * 2 + 0.15;
        const r = orbitData.outerR + 34 + (ji % 2) * 10;
        const jy = 8 + (ji % 3) * 5;
        return (
          <group key={`jelly_${ji}`} position={[Math.cos(a) * r, jy, Math.sin(a) * r]}>
            <mesh scale={[1.2, 0.8, 1.2]}>
              <sphereGeometry args={[1.6, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
              <meshStandardMaterial color="#e8eefc" emissive="#9cb8f0" emissiveIntensity={0.45} transparent opacity={0.78} roughness={0.25} />
            </mesh>
            <mesh position={[0, 1.8, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[1.1, 0.08, 6, 16]} />
              <meshBasicMaterial color="#f5dc93" />
            </mesh>
            {[-0.6, 0, 0.6].map((tx, ti) => (
              <mesh key={ti} position={[tx, -2.4, (ti - 1) * 0.35]}>
                <cylinderGeometry args={[0.06, 0.02, 4.8, 5]} />
                <meshBasicMaterial color="#d8e6ff" transparent opacity={0.6} />
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
}

export function DreamScene() {
  const dream = useGameStore((s) => s.dream);
  const loomingRef = useRef<THREE.Group>(null);
  const horrorGroupRef = useRef<THREE.Group>(null);

  const dreamTextures = useMemo(
    () => ({
      stone: createMonasteryStoneTexture(2, 1),
    }),
    [],
  );

  // Shared materials updated imperatively in useFrame (0 React re-renders per frame!)
  // Pillars, statues, and floors stay smooth carved alabaster so the inlaid floor design pops!
  const mats = useMemo<SharedDreamMaterials>(
    () => ({
      stone: new THREE.MeshStandardMaterial({ color: '#e6dfd2', roughness: 0.88 }),
      wallStone: new THREE.MeshStandardMaterial({ color: '#e6dfd2', map: dreamTextures.stone, roughness: 0.9 }),
      stoneTrim: new THREE.MeshStandardMaterial({ color: '#c8beae', roughness: 0.82 }),
      floor: new THREE.MeshStandardMaterial({ color: '#d8d0c2', roughness: 0.85 }),
      floorAccent: new THREE.MeshStandardMaterial({ color: '#b5a894', roughness: 0.78 }),
      gold: new THREE.MeshStandardMaterial({ color: '#cfb063', metalness: 0.6, roughness: 0.35 }),
      cloud: new THREE.MeshStandardMaterial({ color: '#f2f6fb', roughness: 1 }),
      stainedGlass: new THREE.MeshStandardMaterial({
        color: '#c9e0f5',
        emissive: '#a8c9eb',
        emissiveIntensity: 0.45,
        roughness: 0.3,
      }),
      mouthFlesh: new THREE.MeshStandardMaterial({ color: '#bfb8ae', roughness: 0.65 }),
      mouthFed: new THREE.MeshStandardMaterial({ color: '#6e8c6a', roughness: 0.65 }),
      horrorEyeWhite: new THREE.MeshStandardMaterial({
        color: '#f2e6dc',
        emissive: '#6e1118',
        emissiveIntensity: 0.5,
        transparent: true,
        opacity: 0,
      }),
      horrorArm: new THREE.MeshStandardMaterial({
        color: '#c9b4ad',
        roughness: 0.8,
        transparent: true,
        opacity: 0,
      }),
      distantTower: new THREE.MeshStandardMaterial({ color: '#d9d3c9', roughness: 0.92 }),
    }),
    [dreamTextures],
  );

  const castleMats = useMemo(() => createCastleMaterials(), []);
  const crouchEdgesSet = useMemo(() => new Set(dream?.crouchEdges ?? []), [dream?.crouchEdges]);
  const openEdgesSet = useMemo(() => new Set(dream?.openEdges ?? []), [dream?.openEdges]);

  useEffect(() => {
    return () => {
      Object.values(mats).forEach((m) => m.dispose());
      dreamTextures.stone.dispose();
      castleMats.textures.forEach((tx) => tx.dispose());
      castleMats.ashlarWall.dispose();
      castleMats.carvedTrim.dispose();
      castleMats.flagstoneFloor.dispose();
      castleMats.floorAccent.dispose();
      castleMats.vaultStone.dispose();
      castleMats.darkBasalt.dispose();
      castleMats.wroughtIron.dispose();
      castleMats.oakWood.dispose();
      castleMats.bookcaseFront.dispose();
      castleMats.parchment.dispose();
      castleMats.crimsonTapestry.dispose();
      castleMats.lancetGlass.dispose();
      castleMats.gildedBronze.dispose();
      castleMats.flameGlow.dispose();
      castleMats.cloud.dispose();
      castleMats.distantTower.dispose();
      castleMats.horrorEyeWhite.dispose();
      castleMats.horrorArm.dispose();
    };
  }, [mats, dreamTextures, castleMats]);

  const occupiedCells = useMemo(() => {
    const set = new Set<string>();
    if (!dream) return set;
    for (const r of dream.rooms) {
      const gy = r.gridY ?? 0;
      const sx = r.spanX ?? 1;
      const sy = r.spanY ?? 1;
      const sz = r.spanZ ?? 1;
      for (let dx = 0; dx < sx; dx++) {
        for (let dy = 0; dy < sy; dy++) {
          for (let dz = 0; dz < sz; dz++) {
            set.add(`${r.gridX + dx},${gy + dy},${r.gridZ + dz}`);
          }
        }
      }
    }
    return set;
  }, [dream]);

  if (!dream) return null;

  const half = CELL_SIZE / 2 - 0.48;

  return (
    <group>
      <TerrorAtmosphereAndMaterials
        mats={mats}
        castleMats={castleMats}
        loomingRef={loomingRef}
        horrorGroupRef={horrorGroupRef}
      />
      <CloudSeaAndSpireHorizon mats={mats} loomingRef={loomingRef} rooms={dream.rooms} />

      {dream.rooms.map((room) => {
        const gy = room.gridY ?? 0;
        const rMinX = room.gridX;
        const rMaxX = room.gridX + (room.spanX ?? 1);
        const rMinZ = room.gridZ;
        const rMaxZ = room.gridZ + (room.spanZ ?? 1);
        const overlapsXZ = (other: DreamRoom) => {
          const oMinX = other.gridX;
          const oMaxX = other.gridX + (other.spanX ?? 1);
          const oMinZ = other.gridZ;
          const oMaxZ = other.gridZ + (other.spanZ ?? 1);
          return rMinX < oMaxX && rMaxX > oMinX && rMinZ < oMaxZ && rMaxZ > oMinZ;
        };
        const hasRoomAbove = dream.rooms.some((other) => other.id !== room.id && overlapsXZ(other) && (other.gridY ?? 0) > gy);
        const hasRoomBelow = dream.rooms.some((other) => other.id !== room.id && overlapsXZ(other) && (other.gridY ?? 0) < gy);
        return (
          <CastleChunkMesh
            key={room.id}
            room={room}
            mats={castleMats}
            cellSize={CELL_SIZE}
            wallHeight={WALL_HEIGHT}
            doorwayWidth={DOORWAY_WIDTH}
            wallThickness={WALL_THICKNESS}
            crouchEdges={crouchEdgesSet}
            openEdges={openEdgesSet}
            hasRoomAbove={hasRoomAbove}
            hasRoomBelow={hasRoomBelow}
            occupiedCells={occupiedCells}
          />
        );
      })}

      {/* Unified Terror Wall Horrors group — toggled & faded imperatively in useFrame */}
      <group ref={horrorGroupRef} visible={false}>
        {dream.rooms.map((room) => {
          if (room.isCloud) return null;
          return (
            <group key={`h_${room.id}`} position={[room.center.x, room.center.y, room.center.z]}>
              {!room.connections.north && (
                <group position={[0, 3.2, -half]}>
                  <mesh scale={[1.1, 0.55, 0.15]} material={mats.horrorEyeWhite}>
                    <sphereGeometry args={[0.7, 10, 10]} />
                  </mesh>
                  <mesh position={[0, 0, 0.12]} scale={[0.35, 0.35, 0.1]}>
                    <sphereGeometry args={[0.6, 8, 8]} />
                    <meshBasicMaterial color="#1a0509" />
                  </mesh>
                </group>
              )}
              {!room.connections.east && (
                <group position={[half, 2.2, 0]} rotation={[0, 0, 0.3]}>
                  {[-1.4, 0, 1.4].map((oz, idx) => (
                    <mesh
                      key={idx}
                      position={[-0.35, (idx - 1) * 0.4, oz]}
                      rotation={[0, 0, Math.PI / 2]}
                      material={mats.horrorArm}
                    >
                      <cylinderGeometry args={[0.09, 0.14, 1.3, 6]} />
                    </mesh>
                  ))}
                </group>
              )}
            </group>
          );
        })}
      </group>

      {/* Realistic Gothic Hooded Weeping-Angel Stone Statues (match the living Stone Statue entity 1:1!) */}
      {dream.statues.map((st) => (
        <group key={st.id} position={[st.position.x, st.position.y, st.position.z]} rotation={[0, st.rotationY, 0]}>
          <mesh position={[0, 0.24, 0]} material={mats.stoneTrim}>
            <cylinderGeometry args={[0.68, 0.78, 0.48, 8]} />
          </mesh>
          <mesh position={[0, 0.54, 0]} material={mats.stoneTrim}>
            <cylinderGeometry args={[0.62, 0.66, 0.14, 8]} />
          </mesh>
          <mesh position={[0, 1.38, 0]} material={mats.stone}>
            <cylinderGeometry args={[0.26, 0.54, 1.56, 12]} />
          </mesh>
          <mesh position={[0, 2.02, 0]} scale={[1.15, 0.52, 0.85]} material={mats.stoneTrim}>
            <sphereGeometry args={[0.38, 12, 10]} />
          </mesh>
          {[-0.42, 0.42].map((wx, i) => (
            <group key={i} position={[wx, 1.92, -0.26]} rotation={[0.18, wx < 0 ? 0.42 : -0.42, wx < 0 ? 0.18 : -0.18]}>
              <mesh scale={[0.18, 1.1, 0.48]} material={mats.stone}>
                <boxGeometry args={[0.6, 1.15, 0.85]} />
              </mesh>
              <mesh position={[0, -0.68, -0.08]} rotation={[-0.15, 0, 0]} scale={[0.14, 0.75, 0.36]} material={mats.stoneTrim}>
                <coneGeometry args={[0.5, 1.1, 5]} />
              </mesh>
            </group>
          ))}
          {[-0.3, 0.3].map((ax, i) => (
            <mesh key={i} position={[ax, 1.78, 0.28]} rotation={[0.9, ax < 0 ? 0.25 : -0.25, ax < 0 ? -0.15 : 0.15]} material={mats.stone}>
              <capsuleGeometry args={[0.085, 0.48, 6, 8]} />
            </mesh>
          ))}
          <group position={[0, 2.38, 0.04]}>
            <mesh position={[0, 0.05, -0.04]} scale={[1.0, 1.18, 1.08]} material={mats.stoneTrim}>
              <sphereGeometry args={[0.31, 12, 10]} />
            </mesh>
            <mesh position={[0, -0.02, 0.14]} scale={[0.72, 0.92, 0.72]}>
              <sphereGeometry args={[0.25, 10, 10]} />
              <meshStandardMaterial color="#2b2724" roughness={0.95} />
            </mesh>
            <mesh position={[0, 0.0, 0.28]} material={mats.stone}>
              <boxGeometry args={[0.06, 0.18, 0.08]} />
            </mesh>
          </group>
        </group>
      ))}

      {/* Surreal Neutral Dream Creatures inside quiet halls (commune with E for a gift & -12% Terror!) */}
      {(dream.neutralCreatures ?? []).map((nc) => (
        <NeutralDreamCreatureMesh key={nc.id} creature={nc} />
      ))}

      {dream.pickups.map((p) => (
        <PickupMesh key={p.id} pickup={p} />
      ))}

      {dream.mouths.map((m) => (
        <FloorMouthMesh key={m.id} mouth={m} />
      ))}

      {dream.chests.map((c) => (
        <ChestMesh key={c.id} chest={c} />
      ))}

      {dream.doors.map((d) => (
        <DoorMesh key={d.id} door={d} />
      ))}

      {dream.symbolClues.map((cl) => (
        <SymbolClueMesh key={cl.id} clue={cl} />
      ))}

      <GlassEyeBeacons />
      <ActiveUtilityProps />
      <LeggedFishTrail />
    </group>
  );
}
