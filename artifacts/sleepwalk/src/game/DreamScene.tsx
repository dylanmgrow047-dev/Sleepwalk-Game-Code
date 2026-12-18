import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore, ITEM_CATALOG } from './store';
import { CELL_SIZE, DOORWAY_WIDTH, WALL_HEIGHT, WALL_THICKNESS } from './proceduralGenerator';
import type { DreamChest, DreamDoor, DreamMouth, DreamPickup, DreamRoom, SymbolClue } from './types';

function lerpColor(a: string, b: string, t: number): THREE.Color {
  return new THREE.Color(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, t)));
}

/**
 * Dynamic Sky, Fog, and Lighting driven by Terror (0 -> 100%).
 * BEAUTIFUL -> STRANGE -> UNSETTLING -> NIGHTMARE
 */
function TerrorAtmosphere() {
  const bgRef = useRef<THREE.Color>(null);
  const fogRef = useRef<THREE.Fog>(null);
  const dirLightRef = useRef<THREE.DirectionalLight>(null);
  const ambLightRef = useRef<THREE.AmbientLight>(null);

  useFrame(() => {
    const terror = useGameStore.getState().terror;
    const t = terror / 100;

    let skyColor: THREE.Color;
    let lightColor: THREE.Color;
    let fogNear = 22;
    let fogFar = 72;

    if (t < 0.25) {
      const k = t / 0.25;
      skyColor = lerpColor('#b9d4ea', '#9aa6c9', k);
      lightColor = lerpColor('#fff4d6', '#e2d8f0', k);
      fogNear = 24 - k * 4;
      fogFar = 76 - k * 14;
    } else if (t < 0.5) {
      const k = (t - 0.25) / 0.25;
      skyColor = lerpColor('#9aa6c9', '#4a3552', k);
      lightColor = lerpColor('#e2d8f0', '#d49a8e', k);
      fogNear = 20 - k * 6;
      fogFar = 62 - k * 18;
    } else if (t < 0.75) {
      const k = (t - 0.5) / 0.25;
      skyColor = lerpColor('#4a3552', '#3d1219', k);
      lightColor = lerpColor('#d49a8e', '#e0584c', k);
      fogNear = 14 - k * 5;
      fogFar = 44 - k * 16;
    } else {
      const k = (t - 0.75) / 0.25;
      skyColor = lerpColor('#3d1219', '#6e050b', k);
      lightColor = lerpColor('#e0584c', '#ff2424', k);
      fogNear = 9 - k * 4;
      fogFar = 28 - k * 10;
    }

    if (bgRef.current) bgRef.current.copy(skyColor);
    if (fogRef.current) {
      fogRef.current.color.copy(skyColor);
      fogRef.current.near = fogNear;
      fogRef.current.far = fogFar;
    }
    if (dirLightRef.current) {
      dirLightRef.current.color.copy(lightColor);
      dirLightRef.current.intensity = 1.15 - t * 0.35;
    }
    if (ambLightRef.current) {
      ambLightRef.current.color.copy(lightColor);
      ambLightRef.current.intensity = 0.65 - t * 0.15;
    }
  });

  return (
    <>
      <color ref={bgRef} attach="background" args={['#b9d4ea']} />
      <fog ref={fogRef} attach="fog" args={['#b9d4ea', 24, 76]} />
      <ambientLight ref={ambLightRef} intensity={0.65} color="#fff4d6" />
      <directionalLight
        ref={dirLightRef}
        position={[24, 42, 18]}
        intensity={1.15}
        color="#fff4d6"
      />
      <hemisphereLight args={['#dce8f5', '#786c61', 0.4]} />
    </>
  );
}

/**
 * Floating surreal clouds beneath the monastery + distant colossal horror silhouette at high Terror.
 */
function CloudSea() {
  const terror = useGameStore((s) => s.terror);
  const clouds = useMemo(() => {
    const arr: { x: number; y: number; z: number; sx: number; sy: number; sz: number }[] = [];
    for (let i = 0; i < 42; i++) {
      const ang = (i / 42) * Math.PI * 2 + (i % 5) * 0.3;
      const dist = 12 + ((i * 19.3) % 52);
      arr.push({
        x: Math.cos(ang) * dist,
        y: -4.5 - (i % 4) * 1.4,
        z: Math.sin(ang) * dist,
        sx: 7 + (i % 5) * 2.5,
        sy: 1.8 + (i % 3) * 0.8,
        sz: 6 + (i % 4) * 2.2,
      });
    }
    return arr;
  }, []);

  const cloudColor = terror > 65 ? '#5c262c' : terror > 35 ? '#9c92a8' : '#eef3f8';

  return (
    <group>
      {clouds.map((c, i) => (
        <mesh key={i} position={[c.x, c.y, c.z]} scale={[c.sx, c.sy, c.sz]}>
          <dodecahedronGeometry args={[1, 1]} />
          <meshStandardMaterial color={cloudColor} roughness={1} transparent opacity={0.85} />
        </mesh>
      ))}

      {/* Giant surreal silhouette looming in the sky when Terror > 55% */}
      {terror > 55 && (
        <group position={[0, 14, -46]} scale={1 + (terror - 55) / 60}>
          <mesh>
            <cylinderGeometry args={[2.5, 4.5, 28, 10]} />
            <meshBasicMaterial color="#1a0407" transparent opacity={Math.min(0.85, (terror - 55) / 40)} />
          </mesh>
          <mesh position={[0, 16, 0]}>
            <sphereGeometry args={[4.2, 12, 12]} />
            <meshBasicMaterial color="#1a0407" transparent opacity={Math.min(0.85, (terror - 55) / 40)} />
          </mesh>
          <mesh position={[0, 16, 3.8]}>
            <sphereGeometry args={[1.3, 10, 10]} />
            <meshBasicMaterial color="#ff2a2a" />
          </mesh>
        </group>
      )}
    </group>
  );
}

/**
 * Terror-reactive surreal wall eyes and reaching arms that fade into existence as Terror rises.
 */
function TerrorWallHorrors({ room }: { room: DreamRoom }) {
  const terror = useGameStore((s) => s.terror);
  const groupRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    const t = clock.getElapsedTime();
    groupRef.current.position.y = Math.sin(t * (1 + terror * 0.03)) * (terror > 50 ? 0.08 : 0.02);
  });

  if (terror < 22 || room.isCloud) return null;

  const intensity = Math.min(1, (terror - 22) / 45);
  const half = CELL_SIZE / 2 - 0.36;

  return (
    <group ref={groupRef} position={[room.center.x, room.center.y, room.center.z]}>
      {/* Wall Eyes */}
      {!room.connections.north && (
        <group position={[0, 3.2, -half]}>
          <mesh scale={[1.1 * intensity, 0.55 * intensity, 0.15]}>
            <sphereGeometry args={[0.7, 12, 12]} />
            <meshStandardMaterial color="#f2e6dc" emissive="#5e1218" emissiveIntensity={intensity * 0.6} />
          </mesh>
          <mesh position={[0, 0, 0.12]} scale={[0.35 * intensity, 0.35 * intensity, 0.1]}>
            <sphereGeometry args={[0.6, 10, 10]} />
            <meshBasicMaterial color={terror > 65 ? '#a80c14' : '#0b080d'} />
          </mesh>
        </group>
      )}

      {/* Pale Reaching Arms emerging from side wall at > 35% Terror */}
      {terror > 35 && !room.connections.east && (
        <group position={[half, 2.2, 0]} rotation={[0, 0, 0.3]}>
          {[-1.4, 0, 1.4].map((oz, idx) => (
            <mesh key={idx} position={[-0.35 * intensity, (idx - 1) * 0.4, oz]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.09, 0.14, 1.3 * intensity, 8]} />
              <meshStandardMaterial color="#c9b4ad" roughness={0.8} />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
}

function MonasteryRoomMesh({ room }: { room: DreamRoom }) {
  const terror = useGameStore((s) => s.terror);
  const half = CELL_SIZE / 2;
  const segW = (CELL_SIZE - DOORWAY_WIDTH) / 2;
  const sideOffset = (DOORWAY_WIDTH + segW) / 2;

  const stoneColor = terror > 70 ? '#6e4c4f' : terror > 40 ? '#a89f9c' : '#dfd8cb';
  const floorColor =
    room.type === 'egg_room'
      ? '#d4c9b2'
      : room.type === 'mouth_room'
        ? '#b8aba1'
        : terror > 70
          ? '#5e3c40'
          : '#cfc6b8';

  if (room.isCloud) {
    // Open Cloud Bridge Room — floating cloud island + bridges to exits!
    return (
      <group position={[room.center.x, room.center.y, room.center.z]}>
        {/* Central Cloud Island */}
        <mesh position={[0, -0.45, 0]}>
          <boxGeometry args={[7.2, 0.9, 7.2]} />
          <meshStandardMaterial color={terror > 65 ? '#754147' : '#edf2f7'} roughness={0.95} />
        </mesh>
        {/* Decorative puffy cloud rim */}
        {[
          [-3.2, -0.4, -3.2],
          [3.2, -0.4, -3.2],
          [-3.2, -0.4, 3.2],
          [3.2, -0.4, 3.2],
        ].map(([cx, cy, cz], i) => (
          <mesh key={i} position={[cx, cy, cz]}>
            <dodecahedronGeometry args={[1.6, 1]} />
            <meshStandardMaterial color={terror > 65 ? '#66343a' : '#f5f8fc'} roughness={1} />
          </mesh>
        ))}

        {room.connections.north && (
          <mesh position={[0, -0.35, -(3.0 + (half - 3.0) / 2)]}>
            <boxGeometry args={[4.0, 0.7, half - 3.0]} />
            <meshStandardMaterial color="#e3eaf2" roughness={0.9} />
          </mesh>
        )}
        {room.connections.south && (
          <mesh position={[0, -0.35, 3.0 + (half - 3.0) / 2]}>
            <boxGeometry args={[4.0, 0.7, half - 3.0]} />
            <meshStandardMaterial color="#e3eaf2" roughness={0.9} />
          </mesh>
        )}
        {room.connections.east && (
          <mesh position={[3.0 + (half - 3.0) / 2, -0.35, 0]}>
            <boxGeometry args={[half - 3.0, 0.7, 4.0]} />
            <meshStandardMaterial color="#e3eaf2" roughness={0.9} />
          </mesh>
        )}
        {room.connections.west && (
          <mesh position={[-(3.0 + (half - 3.0) / 2), -0.35, 0]}>
            <boxGeometry args={[half - 3.0, 0.7, 4.0]} />
            <meshStandardMaterial color="#e3eaf2" roughness={0.9} />
          </mesh>
        )}
      </group>
    );
  }

  const renderWall = (dir: 'north' | 'south' | 'east' | 'west', hasConn: boolean) => {
    const isNS = dir === 'north' || dir === 'south';
    const pos = isNS
      ? [0, WALL_HEIGHT / 2, dir === 'north' ? -half : half]
      : [dir === 'west' ? -half : half, WALL_HEIGHT / 2, 0];

    if (!hasConn) {
      return (
        <mesh key={dir} position={pos as [number, number, number]}>
          <boxGeometry args={isNS ? [CELL_SIZE, WALL_HEIGHT, WALL_THICKNESS] : [WALL_THICKNESS, WALL_HEIGHT, CELL_SIZE]} />
          <meshStandardMaterial color={stoneColor} roughness={0.88} />
        </mesh>
      );
    }

    // Wall with doorway arch
    return (
      <group key={dir}>
        <mesh
          position={
            isNS
              ? [-sideOffset, WALL_HEIGHT / 2, pos[2]]
              : [pos[0], WALL_HEIGHT / 2, -sideOffset]
          }
        >
          <boxGeometry args={isNS ? [segW, WALL_HEIGHT, WALL_THICKNESS] : [WALL_THICKNESS, WALL_HEIGHT, segW]} />
          <meshStandardMaterial color={stoneColor} roughness={0.88} />
        </mesh>
        <mesh
          position={
            isNS
              ? [sideOffset, WALL_HEIGHT / 2, pos[2]]
              : [pos[0], WALL_HEIGHT / 2, sideOffset]
          }
        >
          <boxGeometry args={isNS ? [segW, WALL_HEIGHT, WALL_THICKNESS] : [WALL_THICKNESS, WALL_HEIGHT, segW]} />
          <meshStandardMaterial color={stoneColor} roughness={0.88} />
        </mesh>
        {/* Arch lintel above doorway */}
        <mesh
          position={
            isNS ? [0, WALL_HEIGHT - 0.9, pos[2]] : [pos[0], WALL_HEIGHT - 0.9, 0]
          }
        >
          <boxGeometry args={isNS ? [DOORWAY_WIDTH, 1.8, WALL_THICKNESS + 0.1] : [WALL_THICKNESS + 0.1, 1.8, DOORWAY_WIDTH]} />
          <meshStandardMaterial color={stoneColor} roughness={0.88} />
        </mesh>
      </group>
    );
  };

  return (
    <group position={[room.center.x, room.center.y, room.center.z]}>
      {/* Floor */}
      <mesh position={[0, -0.25, 0]}>
        <boxGeometry args={[CELL_SIZE, 0.5, CELL_SIZE]} />
        <meshStandardMaterial color={floorColor} roughness={0.85} />
      </mesh>

      {/* Open skylight ceiling ribs (lets ethereal sky light in!) */}
      <mesh position={[0, WALL_HEIGHT, -half + 1.2]}>
        <boxGeometry args={[CELL_SIZE, 0.35, 2.4]} />
        <meshStandardMaterial color={stoneColor} roughness={0.9} />
      </mesh>
      <mesh position={[0, WALL_HEIGHT, half - 1.2]}>
        <boxGeometry args={[CELL_SIZE, 0.35, 2.4]} />
        <meshStandardMaterial color={stoneColor} roughness={0.9} />
      </mesh>

      {/* Corner Monastery Pillars */}
      {[
        [-half + 1.1, -half + 1.1],
        [half - 1.1, -half + 1.1],
        [-half + 1.1, half - 1.1],
        [half - 1.1, half - 1.1],
      ].map(([px, pz], idx) => (
        <mesh key={idx} position={[px, WALL_HEIGHT / 2, pz]}>
          <cylinderGeometry args={[0.45, 0.52, WALL_HEIGHT, 8]} />
          <meshStandardMaterial color={stoneColor} roughness={0.85} />
        </mesh>
      ))}

      {/* Room Centerpiece accents */}
      {room.type === 'start' && (
        <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[2.2, 2.6, 24]} />
          <meshStandardMaterial color="#c9a85c" emissive="#5c471b" emissiveIntensity={0.4} />
        </mesh>
      )}

      {renderWall('north', !!room.connections.north)}
      {renderWall('south', !!room.connections.south)}
      {renderWall('east', !!room.connections.east)}
      {renderWall('west', !!room.connections.west)}
    </group>
  );
}

function PickupMesh({ pickup }: { pickup: DreamPickup }) {
  const ref = useRef<THREE.Group>(null);
  const def = ITEM_CATALOG[pickup.itemId];

  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.getElapsedTime();
    ref.current.position.y = pickup.position.y + Math.sin(t * 2.4 + pickup.position.x) * 0.14;
    ref.current.rotation.y = t * 1.1;
  });

  if (pickup.collected) return null;

  const isEgg = pickup.itemId === 'egg';

  return (
    <group ref={ref} position={[pickup.position.x, pickup.position.y, pickup.position.z]}>
      {isEgg ? (
        <>
          <mesh scale={[0.48, 0.68, 0.48]}>
            <sphereGeometry args={[1, 16, 16]} />
            <meshStandardMaterial
              color="#fff8eb"
              emissive="#f5d593"
              emissiveIntensity={0.55}
              roughness={0.2}
            />
          </mesh>
          <pointLight intensity={3.5} distance={7} color="#ffe2a8" />
        </>
      ) : (
        <>
          <mesh>
            <octahedronGeometry args={[0.35, 0]} />
            <meshStandardMaterial
              color={def.color ?? '#e8c55a'}
              emissive={def.color ?? '#e8c55a'}
              emissiveIntensity={0.45}
              roughness={0.3}
              metalness={0.4}
            />
          </mesh>
          <pointLight intensity={1.8} distance={5} color={def.color ?? '#e8c55a'} />
        </>
      )}
    </group>
  );
}

function MouthMesh({ mouth }: { mouth: DreamMouth }) {
  const terror = useGameStore((s) => s.terror);
  const jawRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (!jawRef.current) return;
    const t = clock.getElapsedTime();
    const alive = terror > 25 ? (terror - 25) / 75 : 0;
    const chomp = mouth.fed ? 0.05 : 0.15 + alive * 0.35;
    jawRef.current.position.y = -0.35 - Math.abs(Math.sin(t * (1.8 + alive * 4))) * chomp;
  });

  // Stone at low Terror -> fleshy crimson as Terror rises
  const fleshT = Math.max(0, Math.min(1, (terror - 15) / 65));
  const lipColor = mouth.fed
    ? '#6e8c6a'
    : lerpColor('#bfb8ae', '#9c2b35', fleshT).getStyle();

  return (
    <group position={[mouth.position.x, mouth.position.y, mouth.position.z]} rotation={[0, mouth.rotationY, 0]}>
      {/* Pedestal */}
      <mesh position={[0, -0.85, 0]}>
        <cylinderGeometry args={[1.1, 1.35, 1.0, 12]} />
        <meshStandardMaterial color="#b5aca0" roughness={0.9} />
      </mesh>
      {/* Upper Mouth / Lips */}
      <mesh position={[0, 0.25, 0]} scale={[1.1, 0.65, 0.9]}>
        <sphereGeometry args={[0.9, 14, 14]} />
        <meshStandardMaterial color={lipColor} roughness={0.65} />
      </mesh>
      {/* Dark Gullet */}
      <mesh position={[0, -0.05, 0.35]}>
        <sphereGeometry args={[0.55, 10, 10]} />
        <meshBasicMaterial color={mouth.fed ? '#3b4d38' : '#140407'} />
      </mesh>
      {/* Animated Lower Jaw */}
      <mesh ref={jawRef} position={[0, -0.35, 0.1]} scale={[1.0, 0.45, 0.85]}>
        <sphereGeometry args={[0.85, 14, 14]} />
        <meshStandardMaterial color={lipColor} roughness={0.65} />
      </mesh>
      {/* Teeth */}
      {[-0.35, -0.12, 0.12, 0.35].map((tx, i) => (
        <mesh key={i} position={[tx, 0.05, 0.72]}>
          <coneGeometry args={[0.07, 0.22, 6]} />
          <meshStandardMaterial color="#f2ece0" roughness={0.4} />
        </mesh>
      ))}
      <pointLight intensity={mouth.fed ? 2.5 : 1.5} distance={6} color={mouth.fed ? '#9ce09c' : '#ff6b6b'} />
    </group>
  );
}

function ChestMesh({ chest }: { chest: DreamChest }) {
  const colorMap: Record<DreamChest['color'], string> = {
    red: '#a83838',
    blue: '#386ea8',
    gold: '#c9a236',
    emerald: '#359460',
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
        <meshStandardMaterial color={c} roughness={0.45} metalness={0.35} />
      </mesh>
      {!chest.opened && <pointLight position={[0, 1.3, 0]} intensity={1.6} distance={4.5} color={c} />}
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
          emissive={isExit && door.unlocked ? '#d49a42' : door.type === 'dark_cloud' ? '#36416b' : '#000000'}
          emissiveIntensity={isExit && door.unlocked ? 0.65 : 0.35}
          roughness={0.8}
        />
      </mesh>

      {/* Visual motif per door type */}
      {door.type === 'beetle_door' && (
        <mesh position={[0, 2.2, 0.38]} scale={[1.1, 1.5, 0.5]}>
          <dodecahedronGeometry args={[0.9, 1]} />
          <meshStandardMaterial color="#b5942d" metalness={0.75} roughness={0.25} />
        </mesh>
      )}
      {door.type === 'symbol_door' && (
        <mesh position={[0, 2.3, 0.3]}>
          <boxGeometry args={[1.6, 1.6, 0.12]} />
          <meshStandardMaterial color="#73638a" emissive="#a88ae0" emissiveIntensity={0.35} />
        </mesh>
      )}
      {isExit && (
        <>
          <mesh position={[0.75, 1.7, 0.32]}>
            <sphereGeometry args={[0.1, 10, 10]} />
            <meshStandardMaterial color="#e8c55a" metalness={0.8} roughness={0.2} />
          </mesh>
          <pointLight
            position={[0, 2.4, 1.2]}
            intensity={door.unlocked ? 6 : 1.5}
            distance={10}
            color={door.unlocked ? '#ffd27a' : '#8a6b48'}
          />
        </>
      )}
    </group>
  );
}

function SymbolClueMesh({ clue }: { clue: SymbolClue }) {
  return (
    <group position={[clue.position.x, clue.position.y, clue.position.z]} rotation={[0, clue.rotationY, 0]}>
      <mesh>
        <boxGeometry args={[1.1, 1.1, 0.12]} />
        <meshStandardMaterial
          color={clue.discovered ? '#8c7742' : '#4a3d5e'}
          emissive={clue.discovered ? '#f0c44d' : '#a88ae0'}
          emissiveIntensity={0.7}
        />
      </mesh>
      <pointLight intensity={1.5} distance={4} color="#c4a6ff" />
    </group>
  );
}

function LeggedFishTrail() {
  const target = useGameStore((s) => s.fishGuideTarget);
  const until = useGameStore((s) => s.fishGuideUntil);
  const orbRef = useRef<THREE.Mesh>(null);

  useFrame(({ camera, clock }) => {
    if (!orbRef.current || !target) return;
    const now = performance.now();
    if (now > until) {
      orbRef.current.visible = false;
      return;
    }
    orbRef.current.visible = true;
    const dir = new THREE.Vector3(
      target.x - camera.position.x,
      0,
      target.z - camera.position.z,
    );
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
      <sphereGeometry args={[0.28, 12, 12]} />
      <meshStandardMaterial color="#7ae3f5" emissive="#42d4f5" emissiveIntensity={1.4} />
      <pointLight intensity={4} distance={8} color="#7ae3f5" />
    </mesh>
  );
}

export function DreamScene() {
  const dream = useGameStore((s) => s.dream);
  if (!dream) return null;

  return (
    <group>
      <TerrorAtmosphere />
      <CloudSea />

      {dream.rooms.map((room) => (
        <group key={room.id}>
          <MonasteryRoomMesh room={room} />
          <TerrorWallHorrors room={room} />
        </group>
      ))}

      {/* Decorative Stone Statues */}
      {dream.statues.map((st) => (
        <group key={st.id} position={[st.position.x, st.position.y, st.position.z]} rotation={[0, st.rotationY, 0]}>
          <mesh position={[0, 0.35, 0]}>
            <boxGeometry args={[1.0, 0.7, 1.0]} />
            <meshStandardMaterial color="#b5afa6" roughness={0.9} />
          </mesh>
          <mesh position={[0, 1.4, 0]}>
            <cylinderGeometry args={[0.32, 0.42, 1.5, 8]} />
            <meshStandardMaterial color="#c9c3b8" roughness={0.88} />
          </mesh>
          <mesh position={[0, 2.35, 0]}>
            <sphereGeometry args={[0.28, 10, 10]} />
            <meshStandardMaterial color="#c9c3b8" roughness={0.88} />
          </mesh>
        </group>
      ))}

      {dream.pickups.map((p) => (
        <PickupMesh key={p.id} pickup={p} />
      ))}

      {dream.mouths.map((m) => (
        <MouthMesh key={m.id} mouth={m} />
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
