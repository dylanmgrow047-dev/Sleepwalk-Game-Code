import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from './store';
import { audioEngine } from './audio';
import { buildDreamColliders, CELL_SIZE } from './proceduralGenerator';
import type { AABB, DreamRoom, EntitySpawn, EntityType, GeneratedDream } from './types';

// Staggered spawn schedule (seconds into Dream 1): brief peaceful opening, then real tension!
const SPAWN_DELAYS_SEC = [18, 45, 78];
const ENTITY_RADIUS = 0.55;

interface EntityRuntime {
  pos: THREE.Vector3;
  spawnPos: THREE.Vector3;
  currentRoomId: string;
  hasSpawned: boolean;
  activated: boolean;
  lingerTimer: number;
  jumpscareUntil: number;
  poofUntil: number;
  patrolAngle: number;
  isChasing: boolean;
}

function findRoomAt(rooms: DreamRoom[], x: number, z: number): DreamRoom | null {
  const half = CELL_SIZE / 2;
  for (const r of rooms) {
    if (Math.abs(x - r.center.x) <= half && Math.abs(z - r.center.z) <= half) {
      return r;
    }
  }
  // Fallback to closest room
  let best = rooms[0] ?? null;
  let bestD = Infinity;
  for (const r of rooms) {
    const d = Math.hypot(x - r.center.x, z - r.center.z);
    if (d < bestD) {
      bestD = d;
      best = r;
    }
  }
  return best;
}

/**
 * Room-graph BFS pathfinder: finds the exact doorway center to steer through
 * so entities navigate through corridors and doorways instead of clipping through walls!
 */
function getNextPathTarget(
  dream: GeneratedDream,
  fromRoom: DreamRoom,
  toRoom: DreamRoom,
  playerX: number,
  playerZ: number,
): { x: number; z: number } | null {
  if (fromRoom.id === toRoom.id) {
    return { x: playerX, z: playerZ };
  }

  const queue: string[] = [fromRoom.id];
  const parent = new Map<string, string>();
  parent.set(fromRoom.id, '');

  const isDoorBlocked = (a: string, b: string) =>
    dream.doors.some(
      (d) =>
        !d.unlocked &&
        d.type !== 'wooden_exit' &&
        ((d.fromRoomId === a && d.toRoomId === b) || (d.fromRoomId === b && d.toRoomId === a)),
    );

  let found = false;
  while (queue.length > 0) {
    const currId = queue.shift()!;
    if (currId === toRoom.id) {
      found = true;
      break;
    }
    const currRoom = dream.rooms.find((r) => r.id === currId);
    if (!currRoom) continue;
    for (const neighborId of Object.values(currRoom.connections)) {
      if (!neighborId || parent.has(neighborId)) continue;
      if (isDoorBlocked(currId, neighborId)) continue;
      parent.set(neighborId, currId);
      queue.push(neighborId);
    }
  }

  if (!found) return null;

  // Walk back from toRoom to find the immediate next room after fromRoom
  let step = toRoom.id;
  while (parent.get(step) && parent.get(step) !== fromRoom.id) {
    step = parent.get(step)!;
  }
  const nextRoom = dream.rooms.find((r) => r.id === step);
  if (!nextRoom) return null;

  // Aim slightly past the doorway center into nextRoom so entity crosses cleanly
  const mx = (fromRoom.center.x + nextRoom.center.x) / 2;
  const mz = (fromRoom.center.z + nextRoom.center.z) / 2;
  const dx = nextRoom.center.x - fromRoom.center.x;
  const dz = nextRoom.center.z - fromRoom.center.z;
  return { x: mx + Math.sign(dx) * 1.4, z: mz + Math.sign(dz) * 1.4 };
}

function resolveEntityWalls(pos: THREE.Vector3, nextX: number, nextZ: number, walls: AABB[]) {
  let x = nextX;
  let z = nextZ;

  for (const w of walls) {
    if (
      x + ENTITY_RADIUS > w.minX &&
      x - ENTITY_RADIUS < w.maxX &&
      pos.z + ENTITY_RADIUS > w.minZ &&
      pos.z - ENTITY_RADIUS < w.maxZ
    ) {
      x = pos.x;
      break;
    }
  }

  for (const w of walls) {
    if (
      x + ENTITY_RADIUS > w.minX &&
      x - ENTITY_RADIUS < w.maxX &&
      z + ENTITY_RADIUS > w.minZ &&
      z - ENTITY_RADIUS < w.maxZ
    ) {
      z = pos.z;
      break;
    }
  }

  return { x, z };
}

function pickRandomDistantRoom(
  rooms: DreamRoom[],
  playerX: number,
  playerZ: number,
  excludeRoomId: string,
): DreamRoom {
  const distant = rooms.filter((r) => {
    if (r.id === excludeRoomId) return false;
    return Math.hypot(playerX - r.center.x, playerZ - r.center.z) >= 20;
  });
  if (distant.length > 0) {
    return distant[Math.floor(Math.random() * distant.length)];
  }
  const fallback = rooms.filter((r) => r.id !== excludeRoomId);
  if (fallback.length > 0) {
    return fallback[Math.floor(Math.random() * fallback.length)];
  }
  return rooms[0];
}

function EntityInstance({
  spawn,
  index,
  walls,
}: {
  spawn: EntitySpawn;
  index: number;
  walls: AABB[];
}) {
  const groupRef = useRef<THREE.Group>(null);
  const armsRef = useRef<THREE.Group>(null);
  const spawnDelaySec = SPAWN_DELAYS_SEC[index] ?? 78;

  const runtime = useRef<EntityRuntime>({
    pos: new THREE.Vector3(spawn.position.x, spawn.position.y, spawn.position.z),
    spawnPos: new THREE.Vector3(spawn.position.x, spawn.position.y, spawn.position.z),
    currentRoomId: spawn.roomId,
    hasSpawned: false,
    activated: spawn.type !== 'stone_statue',
    lingerTimer: 0,
    jumpscareUntil: 0,
    poofUntil: 0,
    patrolAngle: (index * 2.1) % (Math.PI * 2),
    isChasing: false,
  });

  const legAngles = useMemo(() => Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2), []);

  useFrame(({ camera, clock }, rawDelta) => {
    const dt = Math.min(0.05, rawDelta);
    const state = useGameStore.getState();
    if (state.scene !== 'dream1' || state.phase !== 'playing' || !groupRef.current || !state.dream) return;

    const rt = runtime.current;
    const now = performance.now();
    const elapsedSec = (now - state.runStartTime) / 1000;

    if (elapsedSec < spawnDelaySec) {
      groupRef.current.visible = false;
      return;
    }

    if (!rt.hasSpawned) {
      rt.hasSpawned = true;
      const room = pickRandomDistantRoom(
        state.dream.rooms,
        camera.position.x,
        camera.position.z,
        '',
      );
      rt.currentRoomId = room.id;
      rt.pos.set(room.center.x, rt.pos.y, room.center.z);
      rt.spawnPos.copy(rt.pos);
      audioEngine.playEntityCue(spawn.id, spawn.type, 16, now);
    }

    // === REAL 3D IN-WORLD JUMPSCARE LUNGE ===
    // Snaps the actual 3D entity right into the camera's face, vibrating and lunging before poofing away!
    if (now < rt.jumpscareUntil) {
      groupRef.current.visible = true;
      const progress = 1 - (rt.jumpscareUntil - now) / 620;
      const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
      const jitterX = (Math.random() - 0.5) * 0.16;
      const jitterY = (Math.random() - 0.5) * 0.16;
      const lungeDist = 1.25 - progress * 0.35;
      const yOffset =
        spawn.type === 'eye_spider' || spawn.type === 'black_slug' ? -0.1 : -1.55;

      groupRef.current.position.set(
        camera.position.x + forward.x * lungeDist + right.x * jitterX,
        camera.position.y + forward.y * lungeDist + yOffset + jitterY,
        camera.position.z + forward.z * lungeDist + right.z * jitterX,
      );
      groupRef.current.lookAt(camera.position.x, camera.position.y + yOffset, camera.position.z);
      groupRef.current.scale.setScalar(1.15 + progress * 0.25);
      if (armsRef.current && spawn.type === 'eye_spider') {
        armsRef.current.rotation.y += dt * 14;
      }
      return;
    }

    // Reset scale after jumpscare
    groupRef.current.scale.setScalar(1);

    // Poofed away after jumpscare -> hidden until respawn timer ends at new distant room
    if (now < rt.poofUntil) {
      groupRef.current.visible = false;
      return;
    }

    const banished = now < state.entitiesBanishedUntil;
    const playerInvisible = now < state.invisibleUntil;

    groupRef.current.visible = !banished;
    if (banished) return;

    const playerPos = camera.position;
    const dxToPlayer = playerPos.x - rt.pos.x;
    const dzToPlayer = playerPos.z - rt.pos.z;
    const dist = Math.hypot(dxToPlayer, dzToPlayer);

    const entityRoom = findRoomAt(state.dream.rooms, rt.pos.x, rt.pos.z);
    const playerRoom = findRoomAt(state.dream.rooms, playerPos.x, playerPos.z);
    const playerOnCloud = !!playerRoom?.isCloud;

    const t = clock.getElapsedTime();
    let speed = 0;
    let shouldChase = false;

    if (!playerInvisible) {
      if (spawn.type === 'eye_spider') {
        if (dist < 24) {
          shouldChase = true;
          speed = playerOnCloud ? 2.0 : 4.0 + (state.terror / 100) * 1.1;
        }
      } else if (spawn.type === 'stone_statue') {
        if (!rt.activated) {
          if (dist < 6.8 && entityRoom?.id === playerRoom?.id) {
            rt.lingerTimer += dt;
            if (rt.lingerTimer > 2.2) {
              rt.activated = true;
              audioEngine.playEntityCue(spawn.id, 'stone_statue', dist, now);
              state.pushToast('A stone statue cracked behind you...', 'danger');
            }
          } else {
            rt.lingerTimer = Math.max(0, rt.lingerTimer - dt * 0.5);
          }
        } else if (dist < 26 && !playerOnCloud) {
          shouldChase = true;
          speed = 4.8;
        }
      } else if (spawn.type === 'black_slug') {
        if (dist < 30) {
          shouldChase = true;
          speed = 2.1;
        }
      } else if (spawn.type === 'cloud_man') {
        if (dist < 25) {
          shouldChase = true;
          speed = playerOnCloud ? 3.7 : 1.9;
        }
      } else if (spawn.type === 'hollow_monk') {
        const hearsPlayer =
          (state.noiseLevel > 0.35 && dist < 21) || (state.noiseLevel > 0.16 && dist < 9) || dist < 3.2;
        if (hearsPlayer && !playerOnCloud) {
          shouldChase = true;
          speed = 4.4;
        }
      }
    }

    rt.isChasing = shouldChase;

    if (shouldChase && entityRoom && playerRoom) {
      const target = getNextPathTarget(state.dream, entityRoom, playerRoom, playerPos.x, playerPos.z);
      if (target) {
        const tx = target.x - rt.pos.x;
        const tz = target.z - rt.pos.z;
        const td = Math.hypot(tx, tz);
        if (td > 0.25) {
          const dirX = tx / td;
          const dirZ = tz / td;
          const resolved = resolveEntityWalls(
            rt.pos,
            rt.pos.x + dirX * speed * dt,
            rt.pos.z + dirZ * speed * dt,
            walls,
          );
          rt.pos.x = resolved.x;
          rt.pos.z = resolved.z;
          groupRef.current.rotation.y = Math.atan2(dirX, dirZ);
          audioEngine.playEntityCue(spawn.id, spawn.type, dist, now);
        }
      }
    } else if (spawn.type !== 'stone_statue' && spawn.type !== 'hollow_monk') {
      rt.patrolAngle += dt * 0.45;
      const targetX = rt.spawnPos.x + Math.cos(rt.patrolAngle) * 3.0;
      const targetZ = rt.spawnPos.z + Math.sin(rt.patrolAngle) * 3.0;
      const resolved = resolveEntityWalls(
        rt.pos,
        THREE.MathUtils.lerp(rt.pos.x, targetX, dt * 0.8),
        THREE.MathUtils.lerp(rt.pos.z, targetZ, dt * 0.8),
        walls,
      );
      rt.pos.x = resolved.x;
      rt.pos.z = resolved.z;
    }

    const yBase =
      spawn.type === 'eye_spider'
        ? 2.2 + Math.sin(t * 3.2) * 0.35
        : spawn.type === 'black_slug'
          ? 1.7 + Math.sin(t * 2.1) * 0.28
          : spawn.type === 'cloud_man'
            ? 0.2 + Math.sin(t * 1.6) * 0.2
            : 0;

    groupRef.current.position.set(rt.pos.x, yBase, rt.pos.z);

    if (armsRef.current && spawn.type === 'eye_spider') {
      armsRef.current.rotation.y = t * (shouldChase ? 2.6 : 0.7);
      armsRef.current.rotation.z = Math.sin(t * 3) * 0.16;
    }

    // Proximity Terror aura (only when in same room or close through open doorway)
    if (!playerInvisible && dist < 10.5 && (entityRoom?.id === playerRoom?.id || dist < 5.5)) {
      const proximityFactor = (1 - dist / 10.5) * (spawn.type === 'black_slug' ? 4.2 : 2.9);
      state.addTerror(proximityFactor * dt, spawn.type);
    }

    // Contact: brief 0.62s 3D lunge jumpscare -> poof away -> respawn in a NEW random distant room!
    if (
      !playerInvisible &&
      dist < 1.9 &&
      entityRoom?.id === playerRoom?.id &&
      (rt.activated || spawn.type !== 'stone_statue')
    ) {
      const terrorHit = spawn.type === 'eye_spider' ? 16 : spawn.type === 'stone_statue' ? 18 : 15;
      audioEngine.playJumpscare();
      state.triggerJumpscare(terrorHit, spawn.type);

      rt.jumpscareUntil = now + 620;
      rt.poofUntil = now + 620 + 7500 + Math.random() * 4000;

      const nextRoom = pickRandomDistantRoom(
        state.dream.rooms,
        playerPos.x,
        playerPos.z,
        rt.currentRoomId,
      );
      rt.currentRoomId = nextRoom.id;
      rt.pos.set(nextRoom.center.x, rt.pos.y, nextRoom.center.z);
      rt.spawnPos.copy(rt.pos);
      if (spawn.type === 'stone_statue') {
        rt.activated = false;
        rt.lingerTimer = 0;
      }
    }
  });

  return (
    <group ref={groupRef} position={[spawn.position.x, spawn.position.y, spawn.position.z]} visible={false}>
      {spawn.type === 'eye_spider' && (
        <group>
          <mesh>
            <sphereGeometry args={[0.92, 14, 14]} />
            <meshStandardMaterial color="#f0e8de" roughness={0.35} />
          </mesh>
          <mesh position={[0, 0, 0.82]}>
            <sphereGeometry args={[0.42, 10, 10]} />
            <meshStandardMaterial color="#b81d26" emissive="#9e1018" emissiveIntensity={1.1} />
          </mesh>
          <mesh position={[0, 0, 1.08]}>
            <sphereGeometry args={[0.2, 8, 8]} />
            <meshBasicMaterial color="#050408" />
          </mesh>
          <group ref={armsRef}>
            {legAngles.map((ang, i) => (
              <group key={i} rotation={[0, ang, 0]}>
                <mesh position={[1.45, -0.35, 0]} rotation={[0, 0, -0.85]}>
                  <cylinderGeometry args={[0.045, 0.03, 2.7, 5]} />
                  <meshStandardMaterial color="#241c21" roughness={0.8} />
                </mesh>
              </group>
            ))}
          </group>
        </group>
      )}

      {spawn.type === 'stone_statue' && (
        <group>
          <mesh position={[0, 0.35, 0]}>
            <boxGeometry args={[0.95, 0.7, 0.95]} />
            <meshStandardMaterial color="#b3ada4" roughness={0.92} />
          </mesh>
          <mesh position={[0, 1.4, 0]}>
            <cylinderGeometry args={[0.31, 0.41, 1.5, 8]} />
            <meshStandardMaterial color="#c4beb3" roughness={0.9} />
          </mesh>
          <mesh position={[0, 2.35, 0]}>
            <sphereGeometry args={[0.28, 10, 10]} />
            <meshStandardMaterial color="#c4beb3" roughness={0.9} />
          </mesh>
          <mesh position={[-0.09, 2.38, 0.25]}>
            <sphereGeometry args={[0.045, 6, 6]} />
            <meshBasicMaterial color="#fff1d6" />
          </mesh>
          <mesh position={[0.09, 2.38, 0.25]}>
            <sphereGeometry args={[0.045, 6, 6]} />
            <meshBasicMaterial color="#fff1d6" />
          </mesh>
        </group>
      )}

      {spawn.type === 'black_slug' && (
        <group>
          <mesh scale={[0.75, 0.55, 1.25]}>
            <sphereGeometry args={[0.9, 12, 12]} />
            <meshStandardMaterial color="#0b090e" emissive="#2b0d24" emissiveIntensity={0.5} roughness={0.2} />
          </mesh>
          <mesh position={[0, -0.05, -1.1]} scale={[0.55, 0.42, 0.9]}>
            <sphereGeometry args={[0.8, 10, 10]} />
            <meshStandardMaterial color="#120e17" roughness={0.25} />
          </mesh>
          <mesh position={[0, -0.1, -2.0]} scale={[0.38, 0.3, 0.7]}>
            <sphereGeometry args={[0.7, 8, 8]} />
            <meshStandardMaterial color="#1a1421" roughness={0.3} />
          </mesh>
        </group>
      )}

      {spawn.type === 'cloud_man' && (
        <group>
          <mesh position={[0, 1.7, 0]}>
            <cylinderGeometry args={[0.45, 0.65, 3.0, 8]} />
            <meshStandardMaterial color="#d9e3f0" transparent opacity={0.65} roughness={1} />
          </mesh>
          <mesh position={[0, 3.55, 0]}>
            <sphereGeometry args={[0.52, 10, 10]} />
            <meshStandardMaterial color="#e8f0fa" transparent opacity={0.75} roughness={1} />
          </mesh>
        </group>
      )}

      {spawn.type === 'hollow_monk' && (
        <group>
          <mesh position={[0, 1.25, 0]}>
            <coneGeometry args={[0.68, 2.5, 8]} />
            <meshStandardMaterial color="#1e191c" roughness={0.95} />
          </mesh>
          <mesh position={[0, 2.55, 0]}>
            <sphereGeometry args={[0.34, 8, 8]} />
            <meshStandardMaterial color="#120e11" roughness={0.95} />
          </mesh>
          <mesh position={[0, 2.55, 0.24]}>
            <sphereGeometry args={[0.2, 6, 6]} />
            <meshBasicMaterial color="#030204" />
          </mesh>
        </group>
      )}
    </group>
  );
}

export function EntitySystem() {
  const dream = useGameStore((s) => s.dream);
  const scene = useGameStore((s) => s.scene);

  const walls = useMemo(() => {
    if (!dream) return [];
    return buildDreamColliders(dream).walls;
  }, [dream]);

  if (scene !== 'dream1' || !dream) return null;

  return (
    <group>
      {dream.entitySpawns.map((spawn, idx) => (
        <EntityInstance key={spawn.id} spawn={spawn} index={idx} walls={walls} />
      ))}
    </group>
  );
}

export type { EntityType };
