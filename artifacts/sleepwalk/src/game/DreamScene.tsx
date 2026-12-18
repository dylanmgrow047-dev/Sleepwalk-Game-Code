import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore, ITEM_CATALOG } from './store';
import { CELL_SIZE, DOORWAY_WIDTH, WALL_HEIGHT, WALL_THICKNESS } from './proceduralGenerator';
import type { DreamChest, DreamDoor, DreamMouth, DreamPickup, DreamRoom, SymbolClue } from './types';

function lerpColorTo(target: THREE.Color, a: string, b: string, t: number) {
  target.set(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, t)));
}

interface SharedDreamMaterials {
  stone: THREE.MeshStandardMaterial;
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
  loomingRef,
  horrorGroupRef,
}: {
  mats: SharedDreamMaterials;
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

    // Imperatively shift shared architecture materials (zero React re-renders!)
    lerpColorTo(mats.stone.color, '#e6dfd2', '#6b4348', Math.max(0, (t - 0.2) * 1.25));
    lerpColorTo(mats.stoneTrim.color, '#c8beae', '#4a2b30', Math.max(0, (t - 0.2) * 1.25));
    lerpColorTo(mats.floor.color, '#d8d0c2', '#57363b', Math.max(0, (t - 0.2) * 1.25));
    lerpColorTo(mats.cloud.color, '#f2f6fb', '#61252d', Math.max(0, (t - 0.25) * 1.35));
    lerpColorTo(mats.stainedGlass.emissive, '#a8c9eb', '#c9242d', Math.max(0, (t - 0.2) * 1.3));
    mats.stainedGlass.emissiveIntensity = 0.45 + t * 0.55;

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
}: {
  mats: SharedDreamMaterials;
  loomingRef: React.RefObject<THREE.Group | null>;
}) {
  const { clouds, spires } = useMemo(() => {
    const cloudArr: { x: number; y: number; z: number; sx: number; sy: number; sz: number }[] = [];
    for (let i = 0; i < 36; i++) {
      const ang = (i / 36) * Math.PI * 2 + (i % 5) * 0.25;
      const dist = 16 + ((i * 21.7) % 62);
      cloudArr.push({
        x: Math.cos(ang) * dist,
        y: -5.2 - (i % 4) * 1.6,
        z: Math.sin(ang) * dist,
        sx: 8 + (i % 5) * 2.8,
        sy: 1.9 + (i % 3) * 0.8,
        sz: 7 + (i % 4) * 2.4,
      });
    }

    // Distant floating monastery towers, bellfries & broken viaducts around the perimeter
    const spireArr: { x: number; y: number; z: number; h: number; w: number; rot: number }[] = [];
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2 + 0.18;
      const dist = 58 + (i % 3) * 14;
      spireArr.push({
        x: Math.cos(ang) * dist,
        y: 4 + (i % 4) * 5,
        z: Math.sin(ang) * dist,
        h: 18 + (i % 4) * 8,
        w: 4.5 + (i % 3) * 1.8,
        rot: ang,
      });
    }
    return { clouds: cloudArr, spires: spireArr };
  }, []);

  return (
    <group>
      {/* Billowing cloud sea below */}
      {clouds.map((c, i) => (
        <mesh key={i} position={[c.x, c.y, c.z]} scale={[c.sx, c.sy, c.sz]} material={mats.cloud}>
          <dodecahedronGeometry args={[1, 0]} />
        </mesh>
      ))}

      {/* Distant floating monastery towers & bell spires */}
      {spires.map((s, i) => (
        <group key={i} position={[s.x, s.y, s.z]} rotation={[0, s.rot, 0]}>
          {/* Main tower shaft */}
          <mesh material={mats.distantTower}>
            <boxGeometry args={[s.w, s.h, s.w]} />
          </mesh>
          {/* Pointed monastery spire roof */}
          <mesh position={[0, s.h / 2 + 4.5, 0]} material={mats.stoneTrim}>
            <coneGeometry args={[s.w * 0.72, 9, 4]} />
          </mesh>
          {/* Floating broken base beneath tower */}
          <mesh position={[0, -s.h / 2 - 2.2, 0]} material={mats.cloud}>
            <dodecahedronGeometry args={[s.w * 0.9, 0]} />
          </mesh>
          {/* Glowing high belfry window */}
          <mesh position={[0, s.h * 0.25, s.w / 2 + 0.08]} material={mats.stainedGlass}>
            <planeGeometry args={[s.w * 0.35, s.h * 0.28]} />
          </mesh>
        </group>
      ))}

      {/* Colossal surreal silhouette in the sky above 55% Terror */}
      <group ref={loomingRef} position={[0, 16, -54]} visible={false}>
        <mesh>
          <cylinderGeometry args={[2.6, 4.8, 30, 8]} />
          <meshBasicMaterial color="#1a0407" transparent opacity={0.82} />
        </mesh>
        <mesh position={[0, 17, 0]}>
          <sphereGeometry args={[4.4, 10, 10]} />
          <meshBasicMaterial color="#1a0407" transparent opacity={0.82} />
        </mesh>
        <mesh position={[0, 17, 3.9]}>
          <sphereGeometry args={[1.35, 8, 8]} />
          <meshBasicMaterial color="#ff2a2a" />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Rich, architecturally detailed Monastery Room (colonnades, vaulted arches, stained-glass sky windows,
 * inlaid floor trim, hanging braziers, Egg Room altars, Grand Hall pews, and Cloud Bridges).
 */
function MonasteryRoomMesh({
  room,
  mats,
}: {
  room: DreamRoom;
  mats: SharedDreamMaterials;
}) {
  const half = CELL_SIZE / 2;
  const segW = (CELL_SIZE - DOORWAY_WIDTH) / 2;
  const sideOffset = (DOORWAY_WIDTH + segW) / 2;

  if (room.isCloud) {
    // Open Cloud Bridge with REAL jumpable sky gaps between doorway ledges and central floating cloud!
    const ledgeLen = half - 5.1;
    const ledgeCenter = 5.1 + ledgeLen / 2;
    return (
      <group position={[room.center.x, room.center.y, room.center.z]}>
        {/* Central Floating Cloud Island ([-3.2, +3.2]) */}
        <mesh position={[0, -0.45, 0]} material={mats.cloud}>
          <boxGeometry args={[6.4, 0.9, 6.4]} />
        </mesh>
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.gold}>
          <ringGeometry args={[1.5, 2.0, 12]} />
        </mesh>
        {/* Billowing cloud puffs under island */}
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

        {/* Ruined stone pillars framing the floating island */}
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

        {/* Stone doorway takeoff ledges with a clear open sky gap to jump across! */}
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

  const renderWall = (dir: 'north' | 'south' | 'east' | 'west', hasConn: boolean) => {
    const isNS = dir === 'north' || dir === 'south';
    const pos: [number, number, number] = isNS
      ? [0, WALL_HEIGHT / 2, dir === 'north' ? -half : half]
      : [dir === 'west' ? -half : half, WALL_HEIGHT / 2, 0];

    if (!hasConn) {
      // Solid monastery wall with recessed arched stained-glass / sky window & stone pilasters!
      const innerSign = dir === 'north' || dir === 'west' ? 1 : -1;
      const winPos: [number, number, number] = isNS
        ? [0, 3.5, pos[2] + innerSign * (WALL_THICKNESS / 2 + 0.04)]
        : [pos[0] + innerSign * (WALL_THICKNESS / 2 + 0.04), 3.5, 0];
      const winRot: [number, number, number] = isNS
        ? [0, dir === 'north' ? 0 : Math.PI, 0]
        : [0, dir === 'west' ? Math.PI / 2 : -Math.PI / 2, 0];

      return (
        <group key={dir}>
          <mesh position={pos} material={mats.stone}>
            <boxGeometry args={isNS ? [CELL_SIZE, WALL_HEIGHT, WALL_THICKNESS] : [WALL_THICKNESS, WALL_HEIGHT, CELL_SIZE]} />
          </mesh>
          {/* Baseboard stone plinth */}
          <mesh
            position={isNS ? [0, 0.3, pos[2] + innerSign * 0.34] : [pos[0] + innerSign * 0.34, 0.3, 0]}
            material={mats.stoneTrim}
          >
            <boxGeometry args={isNS ? [CELL_SIZE - 0.8, 0.6, 0.16] : [0.16, 0.6, CELL_SIZE - 0.8]} />
          </mesh>
          {/* Tall Monastery Stained-Glass Window */}
          <group position={winPos} rotation={winRot}>
            <mesh material={mats.stainedGlass}>
              <planeGeometry args={[2.0, 3.4]} />
            </mesh>
            {/* Window stone frame */}
            <mesh position={[-1.08, 0, 0.05]} material={mats.stoneTrim}>
              <boxGeometry args={[0.18, 3.6, 0.14]} />
            </mesh>
            <mesh position={[1.08, 0, 0.05]} material={mats.stoneTrim}>
              <boxGeometry args={[0.18, 3.6, 0.14]} />
            </mesh>
            <mesh position={[0, 1.78, 0.05]} material={mats.stoneTrim}>
              <boxGeometry args={[2.35, 0.24, 0.16]} />
            </mesh>
          </group>
        </group>
      );
    }

    // Wall with sculpted monastery doorway arch
    return (
      <group key={dir}>
        <mesh
          position={isNS ? [-sideOffset, WALL_HEIGHT / 2, pos[2]] : [pos[0], WALL_HEIGHT / 2, -sideOffset]}
          material={mats.stone}
        >
          <boxGeometry args={isNS ? [segW, WALL_HEIGHT, WALL_THICKNESS] : [WALL_THICKNESS, WALL_HEIGHT, segW]} />
        </mesh>
        <mesh
          position={isNS ? [sideOffset, WALL_HEIGHT / 2, pos[2]] : [pos[0], WALL_HEIGHT / 2, sideOffset]}
          material={mats.stone}
        >
          <boxGeometry args={isNS ? [segW, WALL_HEIGHT, WALL_THICKNESS] : [WALL_THICKNESS, WALL_HEIGHT, segW]} />
        </mesh>
        {/* Arch lintel & stone cornice above doorway */}
        <mesh
          position={isNS ? [0, WALL_HEIGHT - 0.9, pos[2]] : [pos[0], WALL_HEIGHT - 0.9, 0]}
          material={mats.stoneTrim}
        >
          <boxGeometry args={isNS ? [DOORWAY_WIDTH + 0.4, 1.8, WALL_THICKNESS + 0.18] : [WALL_THICKNESS + 0.18, 1.8, DOORWAY_WIDTH + 0.4]} />
        </mesh>
        {/* Doorway jamb pillars */}
        {[-DOORWAY_WIDTH / 2 - 0.15, DOORWAY_WIDTH / 2 + 0.15].map((off, idx) => (
          <mesh
            key={idx}
            position={isNS ? [off, 2.35, pos[2]] : [pos[0], 2.35, off]}
            material={mats.stoneTrim}
          >
            <boxGeometry args={[0.35, 4.7, 0.82]} />
          </mesh>
        ))}
      </group>
    );
  };

  return (
    <group position={[room.center.x, room.center.y, room.center.z]}>
      {/* Main Stone Floor */}
      <mesh position={[0, -0.25, 0]} material={mats.floor}>
        <boxGeometry args={[CELL_SIZE, 0.5, CELL_SIZE]} />
      </mesh>
      {/* Inlaid geometric monastery floor border */}
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.floorAccent}>
        <ringGeometry args={[4.4, 4.85, 4]} />
      </mesh>

      {/* Vaulted Ceiling Ribs (open skylight between ribs lets ethereal clouds & sky shine in!) */}
      {[-half + 1.4, 0, half - 1.4].map((rz, i) => (
        <mesh key={i} position={[0, WALL_HEIGHT, rz]} material={mats.stoneTrim}>
          <boxGeometry args={[CELL_SIZE, 0.45, 0.9]} />
        </mesh>
      ))}
      {[-half + 1.4, half - 1.4].map((rx, i) => (
        <mesh key={i} position={[rx, WALL_HEIGHT, 0]} material={mats.stoneTrim}>
          <boxGeometry args={[0.9, 0.45, CELL_SIZE]} />
        </mesh>
      ))}

      {/* Corner Fluted Monastery Columns with Stone Plinths & Capitals */}
      {[
        [-half + 1.25, -half + 1.25],
        [half - 1.25, -half + 1.25],
        [-half + 1.25, half - 1.25],
        [half - 1.25, half - 1.25],
      ].map(([px, pz], idx) => (
        <group key={idx} position={[px, 0, pz]}>
          <mesh position={[0, 0.35, 0]} material={mats.stoneTrim}>
            <boxGeometry args={[1.25, 0.7, 1.25]} />
          </mesh>
          <mesh position={[0, WALL_HEIGHT / 2, 0]} material={mats.stone}>
            <cylinderGeometry args={[0.42, 0.48, WALL_HEIGHT - 0.8, 8]} />
          </mesh>
          <mesh position={[0, WALL_HEIGHT - 0.35, 0]} material={mats.stoneTrim}>
            <boxGeometry args={[1.3, 0.55, 1.3]} />
          </mesh>
        </group>
      ))}

      {/* Hanging Bronze Censer / Brazier from center rib (emissive glow, 0 point lights!) */}
      <group position={[0, WALL_HEIGHT - 1.6, 0]}>
        <mesh position={[0, 0.8, 0]} material={mats.gold}>
          <cylinderGeometry args={[0.04, 0.04, 1.6, 5]} />
        </mesh>
        <mesh material={mats.gold}>
          <cylinderGeometry args={[0.48, 0.24, 0.42, 8]} />
        </mesh>
        <mesh position={[0, 0.16, 0]}>
          <sphereGeometry args={[0.28, 8, 8]} />
          <meshBasicMaterial color="#ffd98a" />
        </mesh>
      </group>

      {/* Room-Specific Architectural Setpieces */}
      {room.type === 'start' && (
        <group>
          <mesh position={[0, 0.08, 0]} material={mats.stoneTrim}>
            <cylinderGeometry args={[3.1, 3.4, 0.16, 16]} />
          </mesh>
          <mesh position={[0, 0.18, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.gold}>
            <ringGeometry args={[2.3, 2.65, 24]} />
          </mesh>
        </group>
      )}

      {room.type === 'egg_room' && (
        <group>
          {/* 4-Step Walkable Tiered Monastery Staircase up to raised Egg Altar */}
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
        </group>
      )}

      {room.type === 'grand_hall' && (
        <group>
          {/* Walkable Twin Stone Staircase & Elevated Central Monastery Overlook (y = 1.75) */}
          <mesh position={[0, 0.875, 0]} material={mats.stone}>
            <boxGeometry args={[4.2, 1.75, 3.6]} />
          </mesh>
          <mesh position={[0, 1.78, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.gold}>
            <ringGeometry args={[1.1, 1.35, 4]} />
          </mesh>
          {/* Stone balusters along North/South edges of the overlook */}
          {[-1.6, 1.6].map((bz, bi) => (
            <mesh key={bi} position={[0, 2.15, bz]} material={mats.stoneTrim}>
              <boxGeometry args={[4.0, 0.75, 0.22]} />
            </mesh>
          ))}
          {/* 5 walkable stone steps ascending East & West sides */}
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

      {renderWall('north', !!room.connections.north)}
      {renderWall('south', !!room.connections.south)}
      {renderWall('east', !!room.connections.east)}
      {renderWall('west', !!room.connections.west)}
    </group>
  );
}

function PickupMesh({ pickup }: { pickup: DreamPickup }) {
  const itemRef = useRef<THREE.Group>(null);
  const def = ITEM_CATALOG[pickup.itemId];
  const isHover = pickup.itemId === 'egg' || pickup.placement === 'hover';
  const isShelf = pickup.placement === 'shelf';

  useFrame(({ clock }) => {
    if (!itemRef.current || !isHover) return;
    const t = clock.getElapsedTime();
    itemRef.current.position.y = Math.sin(t * 2.3 + pickup.position.x) * 0.12;
    itemRef.current.rotation.y = t * 1.05;
  });

  if (pickup.collected) {
    // Keep the wooden/stone wall shelf in place even after taking the item off it
    if (!isShelf) return null;
    return (
      <group
        position={[pickup.position.x, pickup.position.y - 0.16, pickup.position.z]}
        rotation={[0, pickup.rotationY ?? 0, 0]}
      >
        <mesh>
          <boxGeometry args={[1.25, 0.1, 0.55]} />
          <meshStandardMaterial color="#5c4636" roughness={0.85} />
        </mesh>
      </group>
    );
  }

  const c = def.color ?? '#e8c55a';
  const id = pickup.itemId;

  return (
    <group position={[pickup.position.x, pickup.position.y, pickup.position.z]} rotation={[0, pickup.rotationY ?? 0, 0]}>
      {/* Wall shelf prop for stashed puzzle items / keys */}
      {isShelf && (
        <mesh position={[0, -0.16, 0]}>
          <boxGeometry args={[1.25, 0.1, 0.55]} />
          <meshStandardMaterial color="#5c4636" roughness={0.85} />
        </mesh>
      )}

      <group ref={itemRef}>
        {/* === DREAM EGG === */}
        {id === 'egg' && (
          <>
            <mesh scale={[0.48, 0.68, 0.48]}>
              <sphereGeometry args={[1, 14, 14]} />
              <meshStandardMaterial color="#fff8eb" emissive="#f5d593" emissiveIntensity={0.85} roughness={0.2} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.78, 0.035, 6, 20]} />
              <meshBasicMaterial color="#ffe2a8" transparent opacity={0.75} />
            </mesh>
          </>
        )}

        {/* === PUZZLE ITEMS (Grounded, recognizable real 3D props!) === */}
        {id === 'thunderbolt' && (
          <group rotation={[0, 0, -0.35]}>
            <mesh position={[0, 0.22, 0]}>
              <boxGeometry args={[0.16, 0.48, 0.1]} />
              <meshStandardMaterial color="#9ecbff" emissive="#5ca6ff" emissiveIntensity={0.7} />
            </mesh>
            <mesh position={[0.12, -0.05, 0]} rotation={[0, 0, 0.55]}>
              <boxGeometry args={[0.14, 0.45, 0.1]} />
              <meshStandardMaterial color="#e8f4ff" emissive="#7cc0ff" emissiveIntensity={0.8} />
            </mesh>
          </group>
        )}

        {id === 'candle' && (
          <group>
            <mesh position={[0, -0.08, 0]}>
              <cylinderGeometry args={[0.2, 0.24, 0.06, 10]} />
              <meshStandardMaterial color="#8c6d3b" metalness={0.5} roughness={0.4} />
            </mesh>
            <mesh position={[0, 0.12, 0]}>
              <cylinderGeometry args={[0.085, 0.095, 0.38, 10]} />
              <meshStandardMaterial color="#f2e6cf" roughness={0.75} />
            </mesh>
            <mesh position={[0, 0.36, 0]}>
              <coneGeometry args={[0.045, 0.14, 6]} />
              <meshBasicMaterial color="#ffcf6e" />
            </mesh>
          </group>
        )}

        {id === 'small_angel_statue' && (
          <group>
            <mesh position={[0, -0.04, 0]}>
              <boxGeometry args={[0.28, 0.08, 0.28]} />
              <meshStandardMaterial color="#b5afa6" roughness={0.9} />
            </mesh>
            <mesh position={[0, 0.18, 0]}>
              <coneGeometry args={[0.12, 0.38, 7]} />
              <meshStandardMaterial color="#dcd6cc" roughness={0.85} />
            </mesh>
            <mesh position={[0, 0.42, 0]}>
              <sphereGeometry args={[0.085, 8, 8]} />
              <meshStandardMaterial color="#dcd6cc" roughness={0.85} />
            </mesh>
            {/* Wings */}
            <mesh position={[-0.14, 0.24, -0.04]} rotation={[0, 0, 0.45]}>
              <boxGeometry args={[0.18, 0.26, 0.04]} />
              <meshStandardMaterial color="#e8e2d8" roughness={0.8} />
            </mesh>
            <mesh position={[0.14, 0.24, -0.04]} rotation={[0, 0, -0.45]}>
              <boxGeometry args={[0.18, 0.26, 0.04]} />
              <meshStandardMaterial color="#e8e2d8" roughness={0.8} />
            </mesh>
          </group>
        )}

        {id === 'golden_sword' && (
          <group rotation={[0, 0, -0.45]}>
            {/* Blade */}
            <mesh position={[0, 0.28, 0]}>
              <boxGeometry args={[0.1, 0.85, 0.04]} />
              <meshStandardMaterial color="#f5cc51" emissive="#8c6d1a" emissiveIntensity={0.4} metalness={0.75} roughness={0.25} />
            </mesh>
            {/* Crossguard */}
            <mesh position={[0, -0.14, 0]}>
              <boxGeometry args={[0.38, 0.07, 0.08]} />
              <meshStandardMaterial color="#d4a835" metalness={0.7} roughness={0.3} />
            </mesh>
            {/* Hilt */}
            <mesh position={[0, -0.28, 0]}>
              <cylinderGeometry args={[0.035, 0.035, 0.24, 6]} />
              <meshStandardMaterial color="#4a2e1d" roughness={0.8} />
            </mesh>
          </group>
        )}

        {/* === COLORED CHEST KEYS === */}
        {id.startsWith('key_') && (
          <group rotation={[Math.PI / 2, 0, 0.4]}>
            {/* Key bow ring */}
            <mesh position={[-0.18, 0, 0]}>
              <torusGeometry args={[0.11, 0.03, 6, 12]} />
              <meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.45} metalness={0.65} roughness={0.3} />
            </mesh>
            {/* Key shaft */}
            <mesh position={[0.08, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.028, 0.028, 0.36, 6]} />
              <meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.45} metalness={0.65} roughness={0.3} />
            </mesh>
            {/* Key teeth */}
            <mesh position={[0.2, -0.06, 0]}>
              <boxGeometry args={[0.09, 0.1, 0.03]} />
              <meshStandardMaterial color={c} metalness={0.65} roughness={0.3} />
            </mesh>
          </group>
        )}

        {/* === POWERUP / SPECIAL ITEMS (Distinct shapes + subtle mystical halo ring!) === */}
        {id === 'painting' && (
          <group>
            <mesh>
              <boxGeometry args={[0.62, 0.78, 0.06]} />
              <meshStandardMaterial color="#3b2618" roughness={0.7} />
            </mesh>
            <mesh position={[0, 0, 0.04]}>
              <planeGeometry args={[0.5, 0.66]} />
              <meshStandardMaterial color="#d9a066" emissive="#6e431c" emissiveIntensity={0.45} />
            </mesh>
          </group>
        )}

        {id === 'black_skull' && (
          <group>
            <mesh>
              <sphereGeometry args={[0.28, 10, 10]} />
              <meshStandardMaterial color="#231f29" emissive="#3d1428" emissiveIntensity={0.5} roughness={0.4} />
            </mesh>
            <mesh position={[-0.1, 0.02, 0.24]}>
              <sphereGeometry args={[0.06, 6, 6]} />
              <meshBasicMaterial color="#050408" />
            </mesh>
            <mesh position={[0.1, 0.02, 0.24]}>
              <sphereGeometry args={[0.06, 6, 6]} />
              <meshBasicMaterial color="#050408" />
            </mesh>
          </group>
        )}

        {id === 'crown_of_eyes' && (
          <group>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.32, 0.06, 8, 16]} />
              <meshStandardMaterial color="#e8c55a" emissive="#8c6e20" emissiveIntensity={0.6} metalness={0.7} roughness={0.25} />
            </mesh>
            {[0, 1, 2, 3].map((ei) => {
              const a = (ei / 4) * Math.PI * 2;
              return (
                <mesh key={ei} position={[Math.cos(a) * 0.34, 0.04, Math.sin(a) * 0.34]}>
                  <sphereGeometry args={[0.07, 6, 6]} />
                  <meshBasicMaterial color="#fff4e0" />
                </mesh>
              );
            })}
          </group>
        )}

        {id === 'legged_fish' && (
          <group>
            <mesh scale={[1.2, 0.55, 0.45]}>
              <sphereGeometry args={[0.32, 10, 10]} />
              <meshStandardMaterial color="#7ab8c9" emissive="#2a687a" emissiveIntensity={0.5} roughness={0.35} />
            </mesh>
            <mesh position={[-0.4, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <coneGeometry args={[0.18, 0.22, 4]} />
              <meshStandardMaterial color="#68a2b3" roughness={0.4} />
            </mesh>
            <mesh position={[0.05, -0.25, 0.08]}>
              <cylinderGeometry args={[0.025, 0.02, 0.28, 5]} />
              <meshStandardMaterial color="#e0cfc0" />
            </mesh>
            <mesh position={[0.05, -0.25, -0.08]}>
              <cylinderGeometry args={[0.025, 0.02, 0.28, 5]} />
              <meshStandardMaterial color="#e0cfc0" />
            </mesh>
          </group>
        )}

        {id === 'golden_arrow' && (
          <group rotation={[0, 0, -Math.PI / 4]}>
            <mesh>
              <cylinderGeometry args={[0.025, 0.025, 0.85, 6]} />
              <meshStandardMaterial color="#f0c44d" emissive="#a87c18" emissiveIntensity={0.6} metalness={0.7} roughness={0.25} />
            </mesh>
            <mesh position={[0, 0.45, 0]}>
              <coneGeometry args={[0.09, 0.22, 5]} />
              <meshStandardMaterial color="#ffe285" emissive="#e8b838" emissiveIntensity={0.7} />
            </mesh>
          </group>
        )}

        {/* Powerups get a soft mystical halo ring so you immediately recognize them vs grounded puzzle items */}
        {pickup.placement === 'hover' && id !== 'egg' && (
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, -0.35, 0]}>
            <torusGeometry args={[0.48, 0.02, 6, 16]} />
            <meshBasicMaterial color={c} transparent opacity={0.5} />
          </mesh>
        )}
      </group>
    </group>
  );
}

function MouthMesh({ mouth, mats }: { mouth: DreamMouth; mats: SharedDreamMaterials }) {
  const jawRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (!jawRef.current) return;
    const terror = useGameStore.getState().terror;
    const t = clock.getElapsedTime();
    const alive = terror > 25 ? (terror - 25) / 75 : 0;
    const chomp = mouth.fed ? 0.05 : 0.14 + alive * 0.35;
    jawRef.current.position.y = -0.35 - Math.abs(Math.sin(t * (1.8 + alive * 4))) * chomp;
  });

  const mat = mouth.fed ? mats.mouthFed : mats.mouthFlesh;

  return (
    <group position={[mouth.position.x, mouth.position.y, mouth.position.z]} rotation={[0, mouth.rotationY, 0]}>
      {/* Sculpted Shrine Pedestal */}
      <mesh position={[0, -0.85, 0]} material={mats.stoneTrim}>
        <cylinderGeometry args={[1.15, 1.45, 1.0, 10]} />
      </mesh>
      <mesh position={[0, 0.25, 0]} scale={[1.1, 0.65, 0.9]} material={mat}>
        <sphereGeometry args={[0.9, 12, 12]} />
      </mesh>
      <mesh position={[0, -0.05, 0.35]}>
        <sphereGeometry args={[0.55, 8, 8]} />
        <meshBasicMaterial color={mouth.fed ? '#3b4d38' : '#140407'} />
      </mesh>
      <mesh ref={jawRef} position={[0, -0.35, 0.1]} scale={[1.0, 0.45, 0.85]} material={mat}>
        <sphereGeometry args={[0.85, 12, 12]} />
      </mesh>
      {[-0.35, -0.12, 0.12, 0.35].map((tx, i) => (
        <mesh key={i} position={[tx, 0.05, 0.72]}>
          <coneGeometry args={[0.07, 0.22, 5]} />
          <meshStandardMaterial color="#f2ece0" roughness={0.4} />
        </mesh>
      ))}
    </group>
  );
}

function ChestMesh({ chest }: { chest: DreamChest }) {
  const colorMap: Record<DreamChest['color'], string> = {
    red: '#b83b3b',
    blue: '#3b79b8',
    gold: '#d6ae3a',
    emerald: '#38a368',
  };
  const c = colorMap[chest.color];
  return (
    <group position={[chest.position.x, chest.position.y, chest.position.z]} rotation={[0, chest.rotationY, 0]}>
      <mesh position={[0, 0.45, 0]}>
        <boxGeometry args={[1.4, 0.85, 0.9]} />
        <meshStandardMaterial color="#3b2b20" roughness={0.75} />
      </mesh>
      <mesh
        position={[0, chest.opened ? 1.15 : 0.95, chest.opened ? -0.35 : 0]}
        rotation={[chest.opened ? -1.1 : 0, 0, 0]}
      >
        <boxGeometry args={[1.45, 0.25, 0.95]} />
        <meshStandardMaterial
          color={c}
          emissive={c}
          emissiveIntensity={chest.opened ? 0.05 : 0.35}
          roughness={0.45}
          metalness={0.35}
        />
      </mesh>
    </group>
  );
}

function DoorMesh({ door }: { door: DreamDoor }) {
  if (door.unlocked && door.type !== 'wooden_exit') return null;

  const isExit = door.type === 'wooden_exit';
  const colorByType: Record<DreamDoor['type'], string> = {
    dark_cloud: '#212233',
    trap_door: '#543c29',
    stone_wall: '#9e978e',
    symbol_door: '#42394f',
    beetle_door: '#52441b',
    wooden_exit: door.unlocked ? '#8c582b' : '#4a311e',
  };

  return (
    <group position={[door.position.x, door.position.y, door.position.z]} rotation={[0, door.rotationY, 0]}>
      <mesh position={[0, isExit ? 1.8 : 2.4, 0]}>
        <boxGeometry args={[isExit ? 2.2 : DOORWAY_WIDTH, isExit ? 3.6 : 4.8, 0.5]} />
        <meshStandardMaterial
          color={colorByType[door.type]}
          emissive={isExit && door.unlocked ? '#e3a646' : door.type === 'dark_cloud' ? '#36416b' : '#000000'}
          emissiveIntensity={isExit && door.unlocked ? 0.85 : 0.35}
          roughness={0.8}
        />
      </mesh>
      {door.type === 'beetle_door' && (
        <mesh position={[0, 2.2, 0.38]} scale={[1.1, 1.5, 0.5]}>
          <dodecahedronGeometry args={[0.9, 0]} />
          <meshStandardMaterial color="#b5942d" metalness={0.75} roughness={0.25} />
        </mesh>
      )}
      {door.type === 'symbol_door' && (
        <mesh position={[0, 2.3, 0.3]}>
          <boxGeometry args={[1.6, 1.6, 0.12]} />
          <meshStandardMaterial color="#73638a" emissive="#a88ae0" emissiveIntensity={0.5} />
        </mesh>
      )}
      {isExit && (
        <mesh position={[0.75, 1.7, 0.32]}>
          <sphereGeometry args={[0.1, 8, 8]} />
          <meshStandardMaterial color="#e8c55a" emissive="#e8c55a" emissiveIntensity={0.6} />
        </mesh>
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
      {/* Carved stone backing */}
      <mesh>
        <boxGeometry args={[1.45, 1.45, 0.12]} />
        <meshStandardMaterial color="#2a2433" roughness={0.85} />
      </mesh>
      {/* Glowing etched rune face facing inward into the room */}
      <mesh position={[0, 0, 0.07]}>
        <planeGeometry args={[1.32, 1.32]} />
        <meshBasicMaterial map={texture} />
      </mesh>
    </group>
  );
}

function LeggedFishTrail() {
  const target = useGameStore((s) => s.fishGuideTarget);
  const until = useGameStore((s) => s.fishGuideUntil);
  const orbRef = useRef<THREE.Mesh>(null);

  useFrame(({ camera, clock }) => {
    if (!orbRef.current || !target) return;
    if (performance.now() > until) {
      orbRef.current.visible = false;
      return;
    }
    orbRef.current.visible = true;
    const dir = new THREE.Vector3(target.x - camera.position.x, 0, target.z - camera.position.z);
    const dist = dir.length();
    if (dist > 0.5) {
      dir.normalize();
      const step = Math.min(dist, 4.5 + ((clock.getElapsedTime() * 3) % 6));
      orbRef.current.position.set(
        camera.position.x + dir.x * step,
        0.65 + Math.abs(Math.sin(clock.getElapsedTime() * 8)) * 0.25,
        camera.position.z + dir.z * step,
      );
    }
  });

  if (!target) return null;
  return (
    <mesh ref={orbRef}>
      <sphereGeometry args={[0.3, 10, 10]} />
      <meshBasicMaterial color="#7ae3f5" />
    </mesh>
  );
}

export function DreamScene() {
  const dream = useGameStore((s) => s.dream);
  const loomingRef = useRef<THREE.Group>(null);
  const horrorGroupRef = useRef<THREE.Group>(null);

  // Shared materials updated imperatively in useFrame (0 React re-renders per frame!)
  const mats = useMemo<SharedDreamMaterials>(
    () => ({
      stone: new THREE.MeshStandardMaterial({ color: '#e6dfd2', roughness: 0.88 }),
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
    [],
  );

  useEffect(() => {
    return () => {
      Object.values(mats).forEach((m) => m.dispose());
    };
  }, [mats]);

  if (!dream) return null;

  const half = CELL_SIZE / 2 - 0.38;

  return (
    <group>
      <TerrorAtmosphereAndMaterials
        mats={mats}
        loomingRef={loomingRef}
        horrorGroupRef={horrorGroupRef}
      />
      <CloudSeaAndSpireHorizon mats={mats} loomingRef={loomingRef} />

      {dream.rooms.map((room) => (
        <MonasteryRoomMesh key={room.id} room={room} mats={mats} />
      ))}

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

      {/* Decorative Stone Statues */}
      {dream.statues.map((st) => (
        <group key={st.id} position={[st.position.x, st.position.y, st.position.z]} rotation={[0, st.rotationY, 0]}>
          <mesh position={[0, 0.35, 0]} material={mats.stoneTrim}>
            <boxGeometry args={[1.0, 0.7, 1.0]} />
          </mesh>
          <mesh position={[0, 1.4, 0]} material={mats.stone}>
            <cylinderGeometry args={[0.32, 0.42, 1.5, 8]} />
          </mesh>
          <mesh position={[0, 2.35, 0]} material={mats.stone}>
            <sphereGeometry args={[0.28, 8, 8]} />
          </mesh>
        </group>
      ))}

      {dream.pickups.map((p) => (
        <PickupMesh key={p.id} pickup={p} />
      ))}

      {dream.mouths.map((m) => (
        <MouthMesh key={m.id} mouth={m} mats={mats} />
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

      <LeggedFishTrail />
    </group>
  );
}
