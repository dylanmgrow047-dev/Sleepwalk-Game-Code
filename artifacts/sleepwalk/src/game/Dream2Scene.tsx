import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore, ITEM_CATALOG } from './store';
import { RawGlbScene } from './CustomModels';
import { FloorMouthMesh, GlassEyeBeacons, ActiveUtilityProps } from './FloorMouthMesh';
import { CELL_SIZE, DOORWAY_WIDTH, WALL_HEIGHT, WALL_THICKNESS } from './proceduralGenerator';
import { createFurnitureWoodTexture, createZenSandTexture } from './textures';
import type { DreamChest, DreamDoor, DreamMouth, DreamPickup, DreamRoom } from './types';

function lerpColorTo(target: THREE.Color, a: string, b: string, t: number) {
  target.set(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, t)));
}

interface SharedZenMaterials {
  zenSand: THREE.MeshStandardMaterial;
  ruinStone: THREE.MeshStandardMaterial;
  cedarWood: THREE.MeshStandardMaterial;
  toriiRed: THREE.MeshStandardMaterial;
  bamboo: THREE.MeshStandardMaterial;
  blossom: THREE.MeshStandardMaterial;
  lanternGlow: THREE.MeshStandardMaterial;
  water: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  shrineUnlit: THREE.MeshStandardMaterial;
  shrineLit: THREE.MeshStandardMaterial;
  distantPagoda: THREE.MeshStandardMaterial;
}

/**
 * Imperative Terror-driven transformation for Dream II:
 * 0% Terror: Serene twilight Japanese Zen Garden (pink sakura, warm paper lanterns, calm raked sand).
 * 25%–60% Terror: Flooded Ghostly Japanese Ruins (ghostly teal fog, rising reflective spirit water, cyan hitodama flames).
 * 60%–100% Terror: Abyssal Blood-Moon Nightmare (crimson mist, dark rising tide, colossal Oni Mask looming in the sky).
 */
function ZenTerrorAtmosphere({
  mats,
  waterRef,
  oniLoomRef,
}: {
  mats: SharedZenMaterials;
  waterRef: React.RefObject<THREE.Mesh | null>;
  oniLoomRef: React.RefObject<THREE.Group | null>;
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

    let fogNear = 24;
    let fogFar = 88;

    if (t < 0.3) {
      const k = t / 0.3;
      lerpColorTo(tmpSky, '#283652', '#173038', k);
      lerpColorTo(tmpLight, '#ffe7cf', '#b8e3de', k);
      fogNear = 26 - k * 5;
      fogFar = 90 - k * 18;
    } else if (t < 0.65) {
      const k = (t - 0.3) / 0.35;
      lerpColorTo(tmpSky, '#173038', '#2a1624', k);
      lerpColorTo(tmpLight, '#b8e3de', '#d97a7a', k);
      fogNear = 21 - k * 7;
      fogFar = 72 - k * 24;
    } else {
      const k = (t - 0.65) / 0.35;
      lerpColorTo(tmpSky, '#2a1624', '#54060e', k);
      lerpColorTo(tmpLight, '#d97a7a', '#ff2e38', k);
      fogNear = 14 - k * 5;
      fogFar = 48 - k * 16;
    }

    if (bgRef.current) bgRef.current.copy(tmpSky);
    if (fogRef.current) {
      fogRef.current.color.copy(tmpSky);
      fogRef.current.near = fogNear;
      fogRef.current.far = fogFar;
    }
    if (dirLightRef.current) {
      dirLightRef.current.color.copy(tmpLight);
      dirLightRef.current.intensity = 1.05 - t * 0.25;
    }
    if (ambLightRef.current) {
      ambLightRef.current.color.copy(tmpLight);
      ambLightRef.current.intensity = 0.58 - t * 0.1;
    }

    // Shift Zen Garden -> Ghostly Flooded Ruins imperatively (0 React re-renders!)
    lerpColorTo(mats.blossom.color, '#f2aec2', '#82b5c9', Math.min(1, t * 1.6));
    if (t > 0.6) {
      lerpColorTo(mats.blossom.color, '#82b5c9', '#8f1d2c', (t - 0.6) / 0.4);
    }
    lerpColorTo(mats.lanternGlow.emissive, '#ffba59', '#64f0e0', Math.min(1, t * 1.5));
    if (t > 0.6) {
      lerpColorTo(mats.lanternGlow.emissive, '#64f0e0', '#ff293b', (t - 0.6) / 0.4);
    }
    lerpColorTo(mats.water.color, '#1e4a52', '#122930', Math.min(1, t * 1.4));
    if (t > 0.6) {
      lerpColorTo(mats.water.color, '#122930', '#3d0b14', (t - 0.6) / 0.4);
    }
    lerpColorTo(mats.zenSand.color, '#d8d2c5', '#737d7a', Math.min(1, t * 1.3));
    lerpColorTo(mats.toriiRed.color, '#b8352a', '#6e161d', Math.min(1, t * 1.2));

    // Ghostly floodwater gently rises across the ruins as Terror increases!
    if (waterRef.current) {
      const baseHeight = -0.32 + t * 0.52;
      waterRef.current.position.y = baseHeight + Math.sin(elapsed * 1.3) * 0.035;
    }

    // Colossal Ghostly Oni Mask looms in the distant mist past 50% Terror
    if (oniLoomRef.current) {
      const show = terror > 50;
      oniLoomRef.current.visible = show;
      if (show) {
        const s = 1 + (terror - 50) / 60;
        oniLoomRef.current.scale.setScalar(s);
        oniLoomRef.current.position.y = 18 + Math.sin(elapsed * 0.8) * 1.2;
      }
    }
  });

  return (
    <>
      <color ref={bgRef} attach="background" args={['#283652']} />
      <fog ref={fogRef} attach="fog" args={['#283652', 26, 90]} />
      <ambientLight ref={ambLightRef} intensity={0.58} color="#ffe7cf" />
      <directionalLight ref={dirLightRef} position={[24, 42, 18]} intensity={1.05} color="#ffe7cf" />
      <hemisphereLight args={['#a9c4e6', '#283630', 0.45]} />
    </>
  );
}

/** Distant Flooded Pagoda Silhouettes, Sunken Torii Arches & Giant Ghostly Oni Mask */
function FloodedHorizon({
  mats,
  waterRef,
  oniLoomRef,
}: {
  mats: SharedZenMaterials;
  waterRef: React.RefObject<THREE.Mesh | null>;
  oniLoomRef: React.RefObject<THREE.Group | null>;
}) {
  const pagodas = useMemo(() => {
    const arr: { x: number; z: number; tiers: number; rot: number; tilt: number }[] = [];
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2 + 0.25;
      const dist = 56 + (i % 3) * 14;
      arr.push({
        x: Math.cos(ang) * dist,
        z: Math.sin(ang) * dist,
        tiers: 3 + (i % 3),
        rot: ang,
        tilt: ((i % 3) - 1) * 0.06,
      });
    }
    return arr;
  }, []);

  return (
    <group>
      {/* Vast shimmering ghostly floodwater sea surrounding & rising into the ruins */}
      <mesh ref={waterRef} position={[0, -0.32, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.water}>
        <planeGeometry args={[280, 280]} />
      </mesh>

      {/* Distant crooked submerged Japanese pagodas */}
      {pagodas.map((p, i) => (
        <group key={i} position={[p.x, -1.5, p.z]} rotation={[0, p.rot, p.tilt]}>
          {Array.from({ length: p.tiers }).map((_, ti) => {
            const w = 6.5 - ti * 1.1;
            const y = ti * 4.4;
            return (
              <group key={ti} position={[0, y, 0]}>
                <mesh position={[0, 1.6, 0]} material={mats.distantPagoda}>
                  <boxGeometry args={[w * 0.72, 3.2, w * 0.72]} />
                </mesh>
                {/* Upturned pagoda roof */}
                <mesh position={[0, 3.6, 0]} material={mats.ruinStone}>
                  <coneGeometry args={[w * 0.85, 1.8, 4]} />
                </mesh>
              </group>
            );
          })}
          {/* Spire finial */}
          <mesh position={[0, p.tiers * 4.4 + 2.2, 0]} material={mats.gold}>
            <cylinderGeometry args={[0.12, 0.24, 4.5, 6]} />
          </mesh>
        </group>
      ))}

      {/* Colossal Floating Ghostly Oni Mask in the sky above 50% Terror */}
      <group ref={oniLoomRef} position={[0, 18, -56]} visible={false}>
        <mesh scale={[1.15, 1.35, 0.55]}>
          <sphereGeometry args={[6.5, 14, 12]} />
          <meshBasicMaterial color="#1f080e" transparent opacity={0.88} />
        </mesh>
        {/* Curved Oni horns */}
        {[-3.6, 3.6].map((hx, i) => (
          <mesh key={i} position={[hx, 8.2, 0.5]} rotation={[0.15, 0, hx < 0 ? 0.35 : -0.35]}>
            <coneGeometry args={[1.4, 6.2, 7]} />
            <meshBasicMaterial color="#d9c6a3" />
          </mesh>
        ))}
        {/* Glowing crimson staring eyes */}
        {[-2.4, 2.4].map((ex, i) => (
          <mesh key={i} position={[ex, 1.6, 3.6]}>
            <sphereGeometry args={[1.25, 10, 10]} />
            <meshBasicMaterial color="#ff2a38" />
          </mesh>
        ))}
        {/* Wide fanged Oni grin */}
        <mesh position={[0, -2.6, 3.4]} scale={[1.4, 0.45, 0.3]}>
          <sphereGeometry args={[2.8, 10, 8]} />
          <meshBasicMaterial color="#090205" />
        </mesh>
        {[-2.4, 2.4].map((fx, i) => (
          <mesh key={i} position={[fx, -1.8, 3.8]}>
            <coneGeometry args={[0.55, 1.8, 5]} />
            <meshBasicMaterial color="#f5ebd6" />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** Stylized Hello Neighbor-style Gnarled Cherry Blossom Tree */
function CherryBlossomTree({ position, mats, scale = 1 }: { position: [number, number, number]; mats: SharedZenMaterials; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      {/* Slightly crooked gnarly trunk */}
      <mesh position={[0, 1.35, 0]} rotation={[0.06, 0, 0.12]} material={mats.cedarWood}>
        <cylinderGeometry args={[0.24, 0.42, 2.7, 7]} />
      </mesh>
      <mesh position={[0.45, 2.8, 0.1]} rotation={[0.1, 0, -0.35]} material={mats.cedarWood}>
        <cylinderGeometry args={[0.14, 0.22, 1.7, 6]} />
      </mesh>
      <mesh position={[-0.4, 2.6, -0.1]} rotation={[-0.1, 0, 0.42]} material={mats.cedarWood}>
        <cylinderGeometry args={[0.12, 0.2, 1.5, 6]} />
      </mesh>
      {/* Plump stylized cartoon sakura blossom puffs */}
      {[
        [0, 3.6, 0, 1.35],
        [0.95, 3.35, 0.35, 1.05],
        [-0.9, 3.2, -0.25, 1.0],
        [0.25, 4.15, -0.45, 0.95],
      ].map(([bx, by, bz, r], i) => (
        <mesh key={i} position={[bx, by, bz]} material={mats.blossom}>
          <dodecahedronGeometry args={[r, 1]} />
        </mesh>
      ))}
    </group>
  );
}

/** Stylized Red-Lacquered Torii Gate framing doorways */
function ToriiArch({ position, rotationY, mats }: { position: [number, number, number]; rotationY: number; mats: SharedZenMaterials }) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Twin slightly tapered red pillars */}
      {[-1.95, 1.95].map((px, i) => (
        <group key={i} position={[px, 0, 0]}>
          <mesh position={[0, 0.35, 0]} material={mats.ruinStone}>
            <cylinderGeometry args={[0.3, 0.36, 0.7, 8]} />
          </mesh>
          <mesh position={[0, 2.55, 0]} material={mats.toriiRed}>
            <cylinderGeometry args={[0.2, 0.25, 4.4, 8]} />
          </mesh>
        </group>
      ))}
      {/* Lower tie beam (Nuki) */}
      <mesh position={[0, 4.15, 0]} material={mats.toriiRed}>
        <boxGeometry args={[4.8, 0.28, 0.32]} />
      </mesh>
      {/* Upper curved lintel (Kasagi) with upturned dark caps */}
      <mesh position={[0, 4.82, 0]} material={mats.toriiRed}>
        <boxGeometry args={[5.4, 0.36, 0.48]} />
      </mesh>
      <mesh position={[0, 5.04, 0]} material={mats.cedarWood}>
        <boxGeometry args={[5.75, 0.16, 0.56]} />
      </mesh>
      {/* Center tablet */}
      <mesh position={[0, 4.48, 0]} material={mats.cedarWood}>
        <boxGeometry args={[0.52, 0.62, 0.38]} />
      </mesh>
    </group>
  );
}

/**
 * Zen Garden Courtyard (depth <= 2) -> Flooded Ghostly Japanese Ruins (depth >= 3)!
 */
function ZenRoomMesh({ room, mats }: { room: DreamRoom; mats: SharedZenMaterials }) {
  const half = CELL_SIZE / 2;
  const segW = (CELL_SIZE - DOORWAY_WIDTH) / 2;
  const sideOffset = (DOORWAY_WIDTH + segW) / 2;
  const isFloodedRuin = room.depth >= 3;

  if (room.isCloud) {
    // Flooded Ghostly Stepping-Stone Courtyard (jumpable mossy stone island & broken dock ledges over deep spirit water!)
    const ledgeLen = half - 5.1;
    const ledgeCenter = 5.1 + ledgeLen / 2;
    return (
      <group position={[room.center.x, room.center.y, room.center.z]}>
        {/* Central Mossy Zen Stepping Island */}
        <mesh position={[0, -0.35, 0]} material={mats.ruinStone}>
          <boxGeometry args={[6.4, 0.72, 6.4]} />
        </mesh>
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.toriiRed}>
          <ringGeometry args={[1.6, 2.0, 12]} />
        </mesh>
        {/* Broken red lacquered bridge posts + floating paper lanterns at corners */}
        {[
          [-2.8, -2.8],
          [2.8, -2.8],
          [-2.8, 2.8],
          [2.8, 2.8],
        ].map(([px, pz], i) => (
          <group key={i} position={[px, 0, pz]}>
            <mesh position={[0, 0.8, 0]} rotation={[0.08 * (i % 2 ? 1 : -1), 0, 0.06]} material={mats.toriiRed}>
              <cylinderGeometry args={[0.16, 0.2, 1.6, 8]} />
            </mesh>
            <mesh position={[0, 1.72, 0]} material={mats.lanternGlow}>
              <boxGeometry args={[0.36, 0.44, 0.36]} />
            </mesh>
          </group>
        ))}

        {/* Wooden dock takeoff ledges with open flooded water gap to jump across! */}
        {room.connections.north && (
          <mesh position={[0, -0.3, -ledgeCenter]} material={mats.cedarWood}>
            <boxGeometry args={[4.2, 0.62, ledgeLen]} />
          </mesh>
        )}
        {room.connections.south && (
          <mesh position={[0, -0.3, ledgeCenter]} material={mats.cedarWood}>
            <boxGeometry args={[4.2, 0.62, ledgeLen]} />
          </mesh>
        )}
        {room.connections.east && (
          <mesh position={[ledgeCenter, -0.3, 0]} material={mats.cedarWood}>
            <boxGeometry args={[ledgeLen, 0.62, 4.2]} />
          </mesh>
        )}
        {room.connections.west && (
          <mesh position={[-ledgeCenter, -0.3, 0]} material={mats.cedarWood}>
            <boxGeometry args={[ledgeLen, 0.62, 4.2]} />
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
      // Garden plaster & timber wall with bamboo top eaves
      return (
        <group key={dir}>
          <mesh position={pos} material={isFloodedRuin ? mats.ruinStone : mats.zenSand}>
            <boxGeometry args={isNS ? [CELL_SIZE, WALL_HEIGHT, WALL_THICKNESS] : [WALL_THICKNESS, WALL_HEIGHT, CELL_SIZE]} />
          </mesh>
          {/* Dark cedar timber roof eave trim */}
          <mesh
            position={isNS ? [0, WALL_HEIGHT - 0.35, pos[2]] : [pos[0], WALL_HEIGHT - 0.35, 0]}
            material={mats.cedarWood}
          >
            <boxGeometry args={isNS ? [CELL_SIZE + 0.3, 0.5, WALL_THICKNESS + 0.5] : [WALL_THICKNESS + 0.5, 0.5, CELL_SIZE + 0.3]} />
          </mesh>
          {/* Mossy garden stone plinth */}
          <mesh
            position={isNS ? [0, 0.35, pos[2]] : [pos[0], 0.35, 0]}
            material={mats.ruinStone}
          >
            <boxGeometry args={isNS ? [CELL_SIZE, 0.7, WALL_THICKNESS + 0.16] : [WALL_THICKNESS + 0.16, 0.7, CELL_SIZE]} />
          </mesh>
        </group>
      );
    }

    return (
      <group key={dir}>
        <mesh
          position={isNS ? [-sideOffset, WALL_HEIGHT / 2, pos[2]] : [pos[0], WALL_HEIGHT / 2, -sideOffset]}
          material={isFloodedRuin ? mats.ruinStone : mats.zenSand}
        >
          <boxGeometry args={isNS ? [segW, WALL_HEIGHT, WALL_THICKNESS] : [WALL_THICKNESS, WALL_HEIGHT, segW]} />
        </mesh>
        <mesh
          position={isNS ? [sideOffset, WALL_HEIGHT / 2, pos[2]] : [pos[0], WALL_HEIGHT / 2, sideOffset]}
          material={isFloodedRuin ? mats.ruinStone : mats.zenSand}
        >
          <boxGeometry args={isNS ? [segW, WALL_HEIGHT, WALL_THICKNESS] : [WALL_THICKNESS, WALL_HEIGHT, segW]} />
        </mesh>
        {/* Red Torii Gate framing the open garden passage! */}
        {(dir === 'north' || dir === 'west') && (
          <ToriiArch
            position={isNS ? [0, 0, pos[2]] : [pos[0], 0, 0]}
            rotationY={isNS ? 0 : Math.PI / 2}
            mats={mats}
          />
        )}
      </group>
    );
  };

  return (
    <group position={[room.center.x, room.center.y, room.center.z]}>
      {/* Main Floor: Raked Zen Sand in early garden rooms -> Mossy Sunken Stone in flooded ghostly ruins */}
      <mesh position={[0, -0.25, 0]} material={isFloodedRuin ? mats.ruinStone : mats.zenSand}>
        <boxGeometry args={[CELL_SIZE, 0.5, CELL_SIZE]} />
      </mesh>

      {/* Shallow shimmering floodwater sheet inside deeper Ghostly Ruin rooms! */}
      {isFloodedRuin && (
        <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.water}>
          <planeGeometry args={[CELL_SIZE - 0.6, CELL_SIZE - 0.6]} />
        </mesh>
      )}

      {/* Corner Timber Columns + Hanging Paper Lanterns */}
      {[
        [-half + 1.25, -half + 1.25],
        [half - 1.25, -half + 1.25],
        [-half + 1.25, half - 1.25],
        [half - 1.25, half - 1.25],
      ].map(([px, pz], idx) => (
        <group key={idx} position={[px, 0, pz]}>
          <mesh position={[0, WALL_HEIGHT / 2, 0]} material={mats.cedarWood}>
            <cylinderGeometry args={[0.32, 0.38, WALL_HEIGHT, 8]} />
          </mesh>
          {idx % 2 === 0 && (
            <mesh position={[0, 3.6, 0]} material={mats.lanternGlow}>
              <sphereGeometry args={[0.32, 10, 8]} />
            </mesh>
          )}
        </group>
      ))}

      {/* Stylized Cherry Blossom Trees in peaceful Zen Garden courtyards */}
      {!isFloodedRuin && (room.type === 'start' || room.type === 'hallway' || room.type === 'statue_gallery') && (
        <CherryBlossomTree position={[-4.5, 0, -4.5]} mats={mats} scale={0.92} />
      )}
      {room.type === 'start' && (
        <CherryBlossomTree position={[4.5, 0, 4.5]} mats={mats} scale={0.85} />
      )}

      {/* Tiered Wooden Pagoda Shrine Staircase in Spirit Bell rooms ('egg_room') */}
      {room.type === 'egg_room' && (
        <group>
          {[
            { w: 7.2, h: 0.3, y: 0.15 },
            { w: 5.8, h: 0.3, y: 0.45 },
            { w: 4.4, h: 0.3, y: 0.75 },
            { w: 3.0, h: 0.3, y: 1.05 },
          ].map((tier, idx) => (
            <mesh key={idx} position={[0, tier.y, 0]} material={idx % 2 === 0 ? mats.cedarWood : mats.toriiRed}>
              <boxGeometry args={[tier.w, tier.h, tier.w]} />
            </mesh>
          ))}
          <mesh position={[0, 1.22, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.gold}>
            <ringGeometry args={[0.85, 1.15, 16]} />
          </mesh>
        </group>
      )}

      {/* Elevated Zen Veranda Bridge Overlook in 'grand_hall' rooms */}
      {room.type === 'grand_hall' && (
        <group>
          <mesh position={[0, 0.875, 0]} material={mats.cedarWood}>
            <boxGeometry args={[4.2, 1.75, 3.6]} />
          </mesh>
          {[-1.6, 1.6].map((bz, bi) => (
            <mesh key={bi} position={[0, 2.15, bz]} material={mats.toriiRed}>
              <boxGeometry args={[4.0, 0.75, 0.22]} />
            </mesh>
          ))}
          {[0, 1, 2, 3, 4].map((step) => {
            const stepTop = (step + 1) * 0.35;
            const distFromCenter = 2.1 + (4 - step) * 0.55 - 0.275;
            return (
              <group key={step}>
                <mesh position={[distFromCenter, stepTop / 2, 0]} material={mats.ruinStone}>
                  <boxGeometry args={[0.56, stepTop, 3.0]} />
                </mesh>
                <mesh position={[-distFromCenter, stepTop / 2, 0]} material={mats.ruinStone}>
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

/** Sunken Torii Bell Shrine (reuses DreamMouth data cleanly for Dream II's 3 Shrines!) */
function SunkenShrineMesh({ shrine, mats }: { shrine: DreamMouth; mats: SharedZenMaterials }) {
  const bellRef = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!bellRef.current) return;
    if (shrine.fed) {
      bellRef.current.rotation.z = Math.sin(clock.getElapsedTime() * 3.5) * 0.14;
    }
  });

  return (
    <group position={[shrine.position.x, shrine.position.y - 1.3, shrine.position.z]} rotation={[0, shrine.rotationY, 0]}>
      {/* Mossy stone shrine base */}
      <mesh position={[0, 0.35, 0]} material={mats.ruinStone}>
        <cylinderGeometry args={[1.2, 1.5, 0.7, 8]} />
      </mesh>
      {/* Miniature red shrine frame */}
      {[-0.85, 0.85].map((px, i) => (
        <mesh key={i} position={[px, 1.65, 0]} material={mats.toriiRed}>
          <cylinderGeometry args={[0.12, 0.15, 2.2, 8]} />
        </mesh>
      ))}
      <mesh position={[0, 2.82, 0]} material={mats.toriiRed}>
        <boxGeometry args={[2.5, 0.24, 0.34]} />
      </mesh>
      <mesh position={[0, 3.0, 0]} material={mats.cedarWood}>
        <boxGeometry args={[2.75, 0.14, 0.42]} />
      </mesh>
      {/* Offering bowl / glowing Spirit Bell once offered */}
      <group ref={bellRef} position={[0, 2.35, 0]}>
        {shrine.fed ? (
          <>
            <mesh material={mats.gold}>
              <sphereGeometry args={[0.32, 12, 10]} />
            </mesh>
            <mesh position={[0, -0.3, 0]} material={mats.shrineLit}>
              <cylinderGeometry args={[0.08, 0.12, 0.45, 8]} />
            </mesh>
          </>
        ) : (
          <mesh position={[0, -0.95, 0]} material={mats.shrineUnlit}>
            <cylinderGeometry args={[0.45, 0.32, 0.32, 8]} />
          </mesh>
        )}
      </group>
    </group>
  );
}

function ZenPickupMesh({ pickup }: { pickup: DreamPickup }) {
  const itemRef = useRef<THREE.Group>(null);
  const def = ITEM_CATALOG[pickup.itemId];
  const isHover = pickup.itemId === 'egg' || pickup.itemId === 'spirit_bell' || pickup.placement === 'hover';
  const isShelf = pickup.placement === 'shelf';

  useFrame(({ clock }) => {
    if (!itemRef.current || !isHover) return;
    const t = clock.getElapsedTime();
    itemRef.current.position.y = Math.sin(t * 2.4 + pickup.position.x) * 0.12;
    itemRef.current.rotation.y = t * 1.1;
  });

  if (pickup.collected) {
    if (!isShelf) return null;
    return (
      <group position={[pickup.position.x, pickup.position.y - 0.16, pickup.position.z]} rotation={[0, pickup.rotationY ?? 0, 0]}>
        <mesh>
          <boxGeometry args={[1.32, 0.12, 0.58]} />
          <meshStandardMaterial color="#4a3122" roughness={0.82} />
        </mesh>
      </group>
    );
  }

  const c = def.color ?? '#f0c966';
  const id = pickup.itemId;

  return (
    <group position={[pickup.position.x, pickup.position.y, pickup.position.z]} rotation={[0, pickup.rotationY ?? 0, 0]}>
      {isShelf && (
        <group position={[0, -0.16, 0]}>
          <mesh>
            <boxGeometry args={[1.32, 0.12, 0.58]} />
            <meshStandardMaterial color="#4a3122" roughness={0.82} />
          </mesh>
          {[-0.44, 0.44].map((bx, bi) => (
            <mesh key={bi} position={[bx, -0.18, -0.12]} rotation={[0.45, 0, 0]}>
              <boxGeometry args={[0.1, 0.32, 0.18]} />
              <meshStandardMaterial color="#332016" roughness={0.85} />
            </mesh>
          ))}
        </group>
      )}

      <group ref={itemRef}>
        {/* === DREAM EGG (core objective across all dreams!) === */}
        {id === 'egg' && (
          <group>
            <mesh scale={[0.85, 1.28, 0.85]}>
              <sphereGeometry args={[0.34, 14, 12]} />
              <meshStandardMaterial color="#f5e6ba" emissive="#c4942b" emissiveIntensity={0.72} roughness={0.22} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.68, 0.03, 6, 20]} />
              <meshBasicMaterial color="#ffe49e" transparent opacity={0.75} />
            </mesh>
          </group>
        )}

        {/* === SPIRIT BELL (SUZU) === */}
        {id === 'spirit_bell' && (
          <group>
            <mesh>
              <sphereGeometry args={[0.38, 14, 12]} />
              <meshStandardMaterial color="#f5cc5a" emissive="#c48f20" emissiveIntensity={0.7} metalness={0.7} roughness={0.22} />
            </mesh>
            <mesh position={[0, 0.42, 0]}>
              <torusGeometry args={[0.12, 0.04, 8, 12]} />
              <meshStandardMaterial color="#e0b040" metalness={0.75} roughness={0.25} />
            </mesh>
            <mesh position={[0, -0.45, 0]}>
              <cylinderGeometry args={[0.07, 0.11, 0.36, 8]} />
              <meshStandardMaterial color="#c9362e" roughness={0.7} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.72, 0.03, 6, 20]} />
              <meshBasicMaterial color="#ffe49e" transparent opacity={0.72} />
            </mesh>
          </group>
        )}

        {/* === JADE SICKLE === */}
        {id === 'jade_sickle' && (
          <group position={[0, isShelf ? -0.04 : 0, 0]} rotation={[Math.PI / 2, 0.1, 0.4]}>
            <mesh position={[0, -0.18, 0]}>
              <cylinderGeometry args={[0.045, 0.04, 0.46, 8]} />
              <meshStandardMaterial color="#593522" roughness={0.8} />
            </mesh>
            <mesh position={[0.14, 0.12, 0]} rotation={[0, 0, 0.35]}>
              <torusGeometry args={[0.24, 0.05, 6, 12, Math.PI * 0.9]} />
              <meshStandardMaterial color="#4fd697" emissive="#1c8052" emissiveIntensity={0.55} metalness={0.3} roughness={0.25} />
            </mesh>
          </group>
        )}

        {/* === OFUDA TALISMAN === */}
        {id === 'ofuda_talisman' && (
          <group position={[0, isShelf ? 0.02 : 0.05, 0]} rotation={[isShelf ? -Math.PI / 2 + 0.15 : 0, 0, 0.1]}>
            <mesh>
              <boxGeometry args={[0.28, 0.56, 0.035]} />
              <meshStandardMaterial color="#f5e3b0" emissive="#a88032" emissiveIntensity={0.45} roughness={0.7} />
            </mesh>
            <mesh position={[0, 0.05, 0.022]}>
              <boxGeometry args={[0.12, 0.36, 0.01]} />
              <meshBasicMaterial color="#b81d26" />
            </mesh>
          </group>
        )}

        {/* === KITSUNE MASK === */}
        {id === 'kitsune_mask' && (
          <group position={[0, isShelf ? 0.14 : 0.15, 0]}>
            <mesh scale={[0.92, 1.05, 0.5]}>
              <sphereGeometry args={[0.26, 12, 10]} />
              <meshStandardMaterial color="#f5f0e8" emissive="#6e4b4b" emissiveIntensity={0.25} roughness={0.35} />
            </mesh>
            {[-0.14, 0.14].map((ex, i) => (
              <mesh key={i} position={[ex, 0.28, 0]} rotation={[0, 0, ex < 0 ? 0.2 : -0.2]}>
                <coneGeometry args={[0.09, 0.26, 5]} />
                <meshStandardMaterial color="#f5f0e8" roughness={0.35} />
              </mesh>
            ))}
            {[-0.09, 0.09].map((ex, i) => (
              <mesh key={i} position={[ex, 0.04, 0.13]} rotation={[0, 0, ex < 0 ? -0.25 : 0.25]}>
                <boxGeometry args={[0.09, 0.03, 0.02]} />
                <meshBasicMaterial color="#c9222d" />
              </mesh>
            ))}
          </group>
        )}

        {/* === KEYS & SHARED POWERUPS === */}
        {id.startsWith('key_') && (
          <group position={[0, isShelf ? -0.05 : -0.04, 0]} rotation={[Math.PI / 2, 0, 0.35]}>
            <mesh position={[-0.2, 0, 0]}>
              <torusGeometry args={[0.12, 0.035, 8, 14]} />
              <meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.42} metalness={0.62} roughness={0.3} />
            </mesh>
            <mesh position={[0.08, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.032, 0.032, 0.38, 8]} />
              <meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.42} metalness={0.62} roughness={0.3} />
            </mesh>
            <mesh position={[0.2, -0.06, 0]}>
              <boxGeometry args={[0.08, 0.11, 0.035]} />
              <meshStandardMaterial color={c} metalness={0.65} roughness={0.3} />
            </mesh>
          </group>
        )}

        {(id === 'painting' ||
          id === 'black_skull' ||
          id === 'crown_of_eyes' ||
          id === 'legged_fish' ||
          id === 'golden_arrow' ||
          id === 'glass_eye' ||
          id === 'rusted_compass' ||
          id === 'distraction_bell') && (
          <group>
            {id === 'glass_eye' ? (
              <>
                <mesh>
                  <sphereGeometry args={[0.26, 12, 10]} />
                  <meshStandardMaterial color="#e8f7fc" emissive="#4eb8d9" emissiveIntensity={0.65} roughness={0.12} />
                </mesh>
                <mesh position={[0, 0, 0.22]}>
                  <sphereGeometry args={[0.1, 8, 8]} />
                  <meshBasicMaterial color="#10364a" />
                </mesh>
              </>
            ) : id === 'distraction_bell' ? (
              <mesh>
                <coneGeometry args={[0.24, 0.36, 10]} />
                <meshStandardMaterial color="#f5cc62" emissive="#c48a1c" emissiveIntensity={0.6} metalness={0.7} roughness={0.25} />
              </mesh>
            ) : (
              <mesh>
                <octahedronGeometry args={[0.3, 0]} />
                <meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.55} roughness={0.28} />
              </mesh>
            )}
            <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, -0.35, 0]}>
              <torusGeometry args={[0.48, 0.024, 6, 16]} />
              <meshBasicMaterial color={c} transparent opacity={0.52} />
            </mesh>
          </group>
        )}
      </group>
    </group>
  );
}

function ZenDoorMesh({ door }: { door: DreamDoor }) {
  if (door.unlocked && door.type !== 'torii_exit' && door.type !== 'wooden_exit') return null;

  const isExit = door.type === 'torii_exit' || door.type === 'wooden_exit';

  return (
    <group position={[door.position.x, door.position.y, door.position.z]} rotation={[0, door.rotationY, 0]}>
      {door.type === 'bamboo_gate' && (
        <group>
          {[-1.4, -0.85, -0.3, 0.3, 0.85, 1.4].map((bx, i) => (
            <mesh key={i} position={[bx, 2.4, (i % 2) * 0.08]} rotation={[0, 0, (i - 2.5) * 0.04]}>
              <cylinderGeometry args={[0.14, 0.16, 4.8, 7]} />
              <meshStandardMaterial color={i % 2 === 0 ? '#4d7a47' : '#3d6338'} roughness={0.7} />
            </mesh>
          ))}
          <mesh position={[0, 2.2, 0.2]} rotation={[0, 0, 0.18]}>
            <boxGeometry args={[3.4, 0.28, 0.16]} />
            <meshStandardMaterial color="#c9a861" roughness={0.85} />
          </mesh>
        </group>
      )}

      {door.type === 'paper_shoji' && (
        <group>
          <mesh position={[0, 2.4, 0]}>
            <boxGeometry args={[DOORWAY_WIDTH, 4.8, 0.32]} />
            <meshStandardMaterial color="#3b2618" roughness={0.8} />
          </mesh>
          <mesh position={[0, 2.4, 0.17]}>
            <planeGeometry args={[DOORWAY_WIDTH - 0.5, 4.3]} />
            <meshStandardMaterial color="#f0e4c8" emissive="#a83b3b" emissiveIntensity={0.35} />
          </mesh>
          {[-0.8, 0, 0.8].map((ox, i) => (
            <mesh key={i} position={[ox, 2.4 + (i % 2 === 0 ? 0.4 : -0.3), 0.22]} rotation={[0, 0, (i - 1) * 0.12]}>
              <boxGeometry args={[0.32, 0.72, 0.04]} />
              <meshBasicMaterial color="#b81d26" />
            </mesh>
          ))}
        </group>
      )}

      {door.type === 'oni_gate' && (
        <group>
          <mesh position={[0, 2.4, 0]}>
            <boxGeometry args={[DOORWAY_WIDTH, 4.8, 0.54]} />
            <meshStandardMaterial color="#3b1b1d" roughness={0.75} />
          </mesh>
          {/* Giant Sculpted Cartoon Oni Mask on the gate */}
          <group position={[0, 2.4, 0.42]}>
            <mesh scale={[1.1, 1.25, 0.55]}>
              <sphereGeometry args={[0.85, 12, 10]} />
              <meshStandardMaterial color="#b82c2c" roughness={0.45} />
            </mesh>
            {[-0.5, 0.5].map((hx, i) => (
              <mesh key={i} position={[hx, 1.05, 0.08]} rotation={[0, 0, hx < 0 ? 0.35 : -0.35]}>
                <coneGeometry args={[0.18, 0.7, 6]} />
                <meshStandardMaterial color="#f2e6cf" roughness={0.4} />
              </mesh>
            ))}
            {[-0.32, 0.32].map((ex, i) => (
              <mesh key={i} position={[ex, 0.18, 0.44]}>
                <sphereGeometry args={[0.14, 8, 8]} />
                <meshBasicMaterial color="#ffe07d" />
              </mesh>
            ))}
          </group>
        </group>
      )}

      {isExit && (
        <group>
          {/* Crimson Torii frame surrounding the Wooden Exit Door */}
          {[-1.55, 1.55].map((px, i) => (
            <mesh key={i} position={[px, 2.2, 0]}>
              <cylinderGeometry args={[0.24, 0.28, 4.4, 8]} />
              <meshStandardMaterial
                color={door.unlocked ? '#d93226' : '#5e1d1a'}
                emissive={door.unlocked ? '#ff5938' : '#000000'}
                emissiveIntensity={door.unlocked ? 0.55 : 0}
                roughness={0.5}
              />
            </mesh>
          ))}
          <mesh position={[0, 4.35, 0]}>
            <boxGeometry args={[4.4, 0.4, 0.56]} />
            <meshStandardMaterial
              color={door.unlocked ? '#e33b2e' : '#5e1d1a'}
              emissive={door.unlocked ? '#ff6942' : '#000000'}
              emissiveIntensity={door.unlocked ? 0.55 : 0}
            />
          </mesh>
          {/* Chunky Wooden Exit Door nestled inside the Torii arch */}
          <mesh position={[0, 1.9, 0]}>
            <boxGeometry args={[2.25, 3.8, 0.34]} />
            <meshStandardMaterial
              color={door.unlocked ? '#8a552a' : '#4a2e1b'}
              emissive={door.unlocked ? '#c98838' : '#000000'}
              emissiveIntensity={door.unlocked ? 0.32 : 0}
              roughness={0.78}
            />
          </mesh>
          <mesh position={[0.75, 1.85, 0.24]}>
            <sphereGeometry args={[0.13, 10, 10]} />
            <meshStandardMaterial color="#f0c959" emissive="#e8c55a" emissiveIntensity={0.65} metalness={0.7} roughness={0.25} />
          </mesh>
        </group>
      )}
    </group>
  );
}

function LacqueredChestMesh({ chest }: { chest: DreamChest }) {
  const colorMap: Record<DreamChest['color'], string> = {
    red: '#c73e3e',
    blue: '#3d82c7',
    gold: '#e0b73d',
    emerald: '#38ad6d',
  };
  const c = colorMap[chest.color];
  return (
    <group position={[chest.position.x, chest.position.y, chest.position.z]} rotation={[0, chest.rotationY, 0]}>
      <mesh position={[0, 0.42, 0]}>
        <boxGeometry args={[1.44, 0.84, 0.94]} />
        <meshStandardMaterial color="#2b1815" roughness={0.55} />
      </mesh>
      {chest.opened && (
        <mesh position={[0, 0.845, 0]}>
          <boxGeometry args={[1.24, 0.04, 0.74]} />
          <meshStandardMaterial color="#120a09" roughness={0.95} />
        </mesh>
      )}
      <group
        position={[0, chest.opened ? 0.88 : 0.86, chest.opened ? -0.45 : 0]}
        rotation={[chest.opened ? -1.25 : 0, 0, 0]}
      >
        <group position={[0, 0, chest.opened ? 0.45 : 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]} scale={[0.62, 1, 1]}>
            <cylinderGeometry args={[0.48, 0.48, 1.48, 12, 1, false, 0, Math.PI]} />
            <meshStandardMaterial color={c} emissive={c} emissiveIntensity={chest.opened ? 0.06 : 0.34} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, 0.03, 0]}>
            <boxGeometry args={[1.46, 0.08, 0.96]} />
            <meshStandardMaterial color="#241210" roughness={0.85} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

export function Dream2Scene() {
  const dream = useGameStore((s) => s.dream);
  const waterRef = useRef<THREE.Mesh>(null);
  const oniLoomRef = useRef<THREE.Group>(null);

  const zenTextures = useMemo(
    () => ({
      sand: createZenSandTexture(2, 2),
      wood: createFurnitureWoodTexture('#4a2f20', '#29180f'),
    }),
    [],
  );

  const mats = useMemo<SharedZenMaterials>(
    () => ({
      zenSand: new THREE.MeshStandardMaterial({ color: '#d8d2c5', map: zenTextures.sand, roughness: 0.92 }),
      ruinStone: new THREE.MeshStandardMaterial({ color: '#5c6662', roughness: 0.9 }),
      cedarWood: new THREE.MeshStandardMaterial({ color: '#5c3c29', map: zenTextures.wood, roughness: 0.82 }),
      toriiRed: new THREE.MeshStandardMaterial({ color: '#b8352a', roughness: 0.52 }),
      bamboo: new THREE.MeshStandardMaterial({ color: '#4d7a47', roughness: 0.68 }),
      blossom: new THREE.MeshStandardMaterial({ color: '#f2aec2', roughness: 0.78 }),
      lanternGlow: new THREE.MeshStandardMaterial({
        color: '#fff4d6',
        emissive: '#ffba59',
        emissiveIntensity: 1.2,
        roughness: 0.3,
      }),
      water: new THREE.MeshStandardMaterial({
        color: '#1e4a52',
        roughness: 0.16,
        metalness: 0.45,
        transparent: true,
        opacity: 0.78,
      }),
      gold: new THREE.MeshStandardMaterial({ color: '#e0b748', metalness: 0.68, roughness: 0.28 }),
      shrineUnlit: new THREE.MeshStandardMaterial({ color: '#6b7370', roughness: 0.85 }),
      shrineLit: new THREE.MeshStandardMaterial({ color: '#ffcf6e', emissive: '#ff9e36', emissiveIntensity: 1.0 }),
      distantPagoda: new THREE.MeshStandardMaterial({ color: '#263038', roughness: 0.92 }),
    }),
    [zenTextures],
  );

  useEffect(() => {
    return () => {
      Object.values(mats).forEach((m) => m.dispose());
      zenTextures.sand.dispose();
      zenTextures.wood.dispose();
    };
  }, [mats, zenTextures]);

  if (!dream) return null;

  return (
    <group>
      {/* Live 1:1 Blender Zen Garden scene layer (models/scenes/scene_zen_garden.glb) */}
      <RawGlbScene relativePath="models/scenes/scene_zen_garden.glb" />
      <ZenTerrorAtmosphere mats={mats} waterRef={waterRef} oniLoomRef={oniLoomRef} />
      <FloodedHorizon mats={mats} waterRef={waterRef} oniLoomRef={oniLoomRef} />

      {dream.rooms.map((room) => (
        <ZenRoomMesh key={room.id} room={room} mats={mats} />
      ))}

      {/* Decorative Carved Stone Toro Lanterns */}
      {dream.statues.map((st) => (
        <group key={st.id} position={[st.position.x, st.position.y, st.position.z]} rotation={[0, st.rotationY, 0]}>
          <mesh position={[0, 0.25, 0]} material={mats.ruinStone}>
            <cylinderGeometry args={[0.42, 0.56, 0.5, 6]} />
          </mesh>
          <mesh position={[0, 1.05, 0]} material={mats.ruinStone}>
            <cylinderGeometry args={[0.18, 0.24, 1.2, 6]} />
          </mesh>
          <mesh position={[0, 1.85, 0]} material={mats.lanternGlow}>
            <boxGeometry args={[0.44, 0.48, 0.44]} />
          </mesh>
          <mesh position={[0, 2.28, 0]} material={mats.ruinStone}>
            <coneGeometry args={[0.64, 0.48, 6]} />
          </mesh>
        </group>
      ))}

      {dream.pickups.map((p) => (
        <ZenPickupMesh key={p.id} pickup={p} />
      ))}

      {dream.mouths.map((m) => (
        <FloorMouthMesh key={m.id} mouth={m} />
      ))}

      {dream.chests.map((c) => (
        <LacqueredChestMesh key={c.id} chest={c} />
      ))}

      {dream.doors.map((d) => (
        <ZenDoorMesh key={d.id} door={d} />
      ))}

      <GlassEyeBeacons />
      <ActiveUtilityProps />
    </group>
  );
}
