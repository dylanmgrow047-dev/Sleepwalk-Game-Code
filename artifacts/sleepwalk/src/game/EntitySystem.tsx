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

function findRoomAt(rooms: DreamRoom[], x: number, z: number, y?: number): DreamRoom | null {
  let best = rooms[0] ?? null;
  let bestD = Infinity;
  for (const r of rooms) {
    const hx = (r.size?.x ?? CELL_SIZE) / 2;
    const hz = (r.size?.z ?? CELL_SIZE) / 2;
    const insideXZ = Math.abs(x - r.center.x) <= hx && Math.abs(z - r.center.z) <= hz;
    const inY = y === undefined || (y >= r.elevation - 1 && y <= r.elevation + (r.size?.y ?? 7) + 1);
    if (insideXZ && inY) return r;
    const dy = y !== undefined ? Math.abs(y - r.elevation) : 0;
    const d = Math.hypot(x - r.center.x, z - r.center.z) + dy * 4.5 - (insideXZ ? 8 : 0);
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
        d.type !== 'torii_exit' &&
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
    const neighbors = currRoom.portals?.length
      ? currRoom.portals.map((p) => p.targetRoomId)
      : (Object.values(currRoom.connections).filter(Boolean) as string[]);
    for (const neighborId of neighbors) {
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

  // If multi-cell portal exists, aim directly through its exact world doorway center!
  const portal = fromRoom.portals?.find((p) => p.targetRoomId === nextRoom.id);
  if (portal) {
    const dx = nextRoom.center.x - fromRoom.center.x;
    const dz = nextRoom.center.z - fromRoom.center.z;
    return { x: portal.worldX + Math.sign(dx) * 1.4, z: portal.worldZ + Math.sign(dz) * 1.4 };
  }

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
    if ((state.scene !== 'dream1' && state.scene !== 'dream2') || state.phase !== 'playing' || !groupRef.current || !state.dream) return;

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
        spawn.type === 'eye_spider' || spawn.type === 'black_slug' || spawn.type === 'lantern_ghost'
          ? -0.1
          : -1.55;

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

    const entityRoom = findRoomAt(state.dream.rooms, rt.pos.x, rt.pos.z, rt.pos.y);
    const playerRoom = findRoomAt(state.dream.rooms, playerPos.x, playerPos.z, playerPos.y - 1.5);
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
      } else if (spawn.type === 'lantern_ghost') {
        if (dist < 26) {
          shouldChase = true;
          speed = 3.6 + (state.terror / 100) * 1.1;
        }
      } else if (spawn.type === 'umbrella_spirit') {
        const hearsHop =
          (state.noiseLevel > 0.3 && dist < 22) || dist < 7.5;
        if (hearsHop && !playerOnCloud) {
          shouldChase = true;
          speed = 4.5;
        }
      } else if (spawn.type === 'kappa_stalker') {
        if (dist < 28) {
          shouldChase = true;
          const inFlood = playerOnCloud || (playerRoom && playerRoom.depth >= 3);
          speed = inFlood ? 4.35 : 2.35;
        }
      } else if (spawn.type === 'the_listener') {
        // Blind sound-hunter: reacts strongly to running/jumping/noise, ignores quiet crouching!
        const hearsLoud =
          (state.noiseLevel > 0.28 && dist < 28) || (state.noiseLevel > 0.14 && dist < 11) || dist < 2.6;
        if (hearsLoud && !playerOnCloud) {
          shouldChase = true;
          speed = 4.9;
        }
      } else if (spawn.type === 'long_man') {
        // Towering thin watcher with enormous detection range over walls, slow steady stride
        if (dist < 40) {
          shouldChase = true;
          speed = 2.65;
        }
      }
    }

    // Distraction Bell decoy overrides chase target and lures entities away!
    const decoyActive = now < state.decoyUntil && !!state.decoyPos;
    if (decoyActive && state.decoyPos && entityRoom) {
      const decoyRoom = findRoomAt(state.dream.rooms, state.decoyPos.x, state.decoyPos.z);
      if (decoyRoom) {
        shouldChase = true;
        speed = Math.max(speed, 4.2);
      }
    }

    rt.isChasing = shouldChase;

    if (shouldChase && entityRoom && playerRoom) {
      const goalRoom =
        decoyActive && state.decoyPos
          ? findRoomAt(state.dream.rooms, state.decoyPos.x, state.decoyPos.z) ?? playerRoom
          : playerRoom;
      const goalX = decoyActive && state.decoyPos ? state.decoyPos.x : playerPos.x;
      const goalZ = decoyActive && state.decoyPos ? state.decoyPos.z : playerPos.z;
      const target = getNextPathTarget(state.dream, entityRoom, goalRoom, goalX, goalZ);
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

    // Smoothly track multi-floor vertical elevation when climbing/descending stairwells!
    if (entityRoom) {
      rt.pos.y = THREE.MathUtils.lerp(rt.pos.y, entityRoom.elevation, Math.min(1, dt * 3.2));
    }

    const yBase =
      rt.pos.y +
      (spawn.type === 'eye_spider' || spawn.type === 'lantern_ghost'
        ? 2.1 + Math.sin(t * 3.2) * 0.35
        : spawn.type === 'black_slug'
          ? 1.7 + Math.sin(t * 2.1) * 0.28
          : spawn.type === 'umbrella_spirit'
            ? Math.abs(Math.sin(t * (shouldChase ? 8.5 : 3.2))) * 0.72
            : spawn.type === 'cloud_man'
              ? 0.2 + Math.sin(t * 1.6) * 0.2
              : 0);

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
      {/* === EYE SPIDER: Oddball bulbous cartoon eyeball with heavy lid & 8 bent-knee spindly legs === */}
      {spawn.type === 'eye_spider' && (
        <group>
          {/* Slightly squashed plump eyeball */}
          <mesh scale={[1.05, 0.96, 1.0]}>
            <sphereGeometry args={[0.92, 16, 14]} />
            <meshStandardMaterial color="#f5ede0" roughness={0.32} />
          </mesh>
          {/* Chunky fleshy upper eyelid / furrowed brow */}
          <mesh position={[0, 0.42, 0.14]} rotation={[0.32, 0, 0]} scale={[1.08, 0.62, 1.04]}>
            <sphereGeometry args={[0.92, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
            <meshStandardMaterial color="#593640" roughness={0.72} />
          </mesh>
          {/* Lower baggy eyelid rim */}
          <mesh position={[0, -0.34, 0.25]} rotation={[-0.25, 0, 0]} scale={[1.04, 0.35, 0.95]}>
            <torusGeometry args={[0.78, 0.12, 8, 16]} />
            <meshStandardMaterial color="#4a2b34" roughness={0.75} />
          </mesh>
          {/* Oversized glossy crimson iris */}
          <mesh position={[0, -0.02, 0.8]}>
            <sphereGeometry args={[0.46, 12, 12]} />
            <meshStandardMaterial color="#c9222d" emissive="#9e1018" emissiveIntensity={1.15} roughness={0.2} />
          </mesh>
          {/* Deep cartoon pupil */}
          <mesh position={[0, -0.02, 1.12]}>
            <sphereGeometry args={[0.23, 10, 10]} />
            <meshBasicMaterial color="#050408" />
          </mesh>
          {/* Stylized glossy catchlight dot */}
          <mesh position={[0.14, 0.16, 1.24]}>
            <sphereGeometry args={[0.08, 8, 8]} />
            <meshBasicMaterial color="#fff8f0" />
          </mesh>
          {/* 8 Articulated 2-jointed cartoon spider legs with knees & pointy feet */}
          <group ref={armsRef}>
            {legAngles.map((ang, i) => (
              <group key={i} rotation={[0, ang, 0]}>
                {/* Upper femur angled up-out */}
                <mesh position={[1.05, 0.22, 0]} rotation={[0, 0, 0.55]}>
                  <cylinderGeometry args={[0.075, 0.055, 1.15, 6]} />
                  <meshStandardMaterial color="#2b2028" roughness={0.75} />
                </mesh>
                {/* Bulky cartoon knee joint */}
                <mesh position={[1.5, 0.52, 0]}>
                  <sphereGeometry args={[0.1, 7, 7]} />
                  <meshStandardMaterial color="#402d38" roughness={0.7} />
                </mesh>
                {/* Lower tibia tapering sharply down */}
                <mesh position={[1.82, -0.45, 0]} rotation={[0, 0, -0.32]}>
                  <cylinderGeometry args={[0.065, 0.022, 2.05, 6]} />
                  <meshStandardMaterial color="#221920" roughness={0.8} />
                </mesh>
              </group>
            ))}
          </group>
        </group>
      )}

      {/* === STONE STATUE: Oddball cartoon-gothic monk statue matching decorative statues === */}
      {spawn.type === 'stone_statue' && (
        <group>
          {/* Chunky tapered octagonal plinth */}
          <mesh position={[0, 0.34, 0]}>
            <cylinderGeometry args={[0.62, 0.78, 0.68, 8]} />
            <meshStandardMaterial color="#b3ada4" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.7, 0]}>
            <cylinderGeometry args={[0.68, 0.64, 0.12, 8]} />
            <meshStandardMaterial color="#a19b92" roughness={0.92} />
          </mesh>
          {/* Flared quirky stone monk robe */}
          <mesh position={[0, 1.48, 0]}>
            <cylinderGeometry args={[0.28, 0.56, 1.5, 9]} />
            <meshStandardMaterial color="#c9c2b6" roughness={0.88} />
          </mesh>
          {/* Exaggerated hunched stone shoulders / cowl collar */}
          <mesh position={[0, 2.08, 0]} scale={[1.22, 0.65, 0.9]}>
            <sphereGeometry args={[0.42, 10, 8]} />
            <meshStandardMaterial color="#bdb6aa" roughness={0.9} />
          </mesh>
          {/* Folded cartoon stubby sleeves in front */}
          <mesh position={[-0.24, 1.65, 0.28]} rotation={[0.4, 0.3, -0.45]}>
            <capsuleGeometry args={[0.11, 0.35, 5, 8]} />
            <meshStandardMaterial color="#c4bdb1" roughness={0.9} />
          </mesh>
          <mesh position={[0.24, 1.65, 0.28]} rotation={[0.4, -0.3, 0.45]}>
            <capsuleGeometry args={[0.11, 0.35, 5, 8]} />
            <meshStandardMaterial color="#c4bdb1" roughness={0.9} />
          </mesh>
          {/* Slightly oversized tilted cartoon head */}
          <group position={[0, 2.52, 0.04]} rotation={[0.06, 0, 0.07]}>
            <mesh scale={[0.95, 1.12, 0.98]}>
              <sphereGeometry args={[0.34, 12, 10]} />
              <meshStandardMaterial color="#cfc8bc" roughness={0.88} />
            </mesh>
            {/* Big bulbous Hello-Neighbor-style cartoon nose */}
            <mesh position={[0, -0.02, 0.34]} scale={[0.85, 1.15, 1.1]}>
              <sphereGeometry args={[0.095, 8, 8]} />
              <meshStandardMaterial color="#c4bdb1" roughness={0.9} />
            </mesh>
            {/* Heavy furrowed stone unibrow */}
            <mesh position={[0, 0.14, 0.28]} rotation={[0, 0, -0.05]}>
              <boxGeometry args={[0.46, 0.1, 0.14]} />
              <meshStandardMaterial color="#aba498" roughness={0.92} />
            </mesh>
            {/* Wide eerie glowing eyes */}
            <mesh position={[-0.12, 0.05, 0.29]}>
              <sphereGeometry args={[0.068, 8, 8]} />
              <meshBasicMaterial color="#fff3d6" />
            </mesh>
            <mesh position={[0.12, 0.05, 0.29]}>
              <sphereGeometry args={[0.068, 8, 8]} />
              <meshBasicMaterial color="#fff3d6" />
            </mesh>
            <mesh position={[-0.12, 0.05, 0.35]}>
              <sphereGeometry args={[0.028, 6, 6]} />
              <meshBasicMaterial color="#181210" />
            </mesh>
            <mesh position={[0.12, 0.05, 0.35]}>
              <sphereGeometry args={[0.028, 6, 6]} />
              <meshBasicMaterial color="#181210" />
            </mesh>
          </group>
        </group>
      )}

      {/* === BLACK SLUG: Glossy rubbery cartoon-horror leech with wobbly eyestalks & crooked grin === */}
      {spawn.type === 'black_slug' && (
        <group>
          {/* Plump front head bulge */}
          <mesh position={[0, 0.08, 0.25]} scale={[0.82, 0.68, 1.05]}>
            <sphereGeometry args={[0.85, 14, 12]} />
            <meshStandardMaterial color="#120e17" emissive="#330e2b" emissiveIntensity={0.55} roughness={0.18} />
          </mesh>
          {/* Segmented undulating body lumps */}
          <mesh position={[0, -0.02, -0.75]} scale={[0.68, 0.52, 0.92]}>
            <sphereGeometry args={[0.8, 12, 10]} />
            <meshStandardMaterial color="#17121f" emissive="#240a1f" emissiveIntensity={0.4} roughness={0.22} />
          </mesh>
          <mesh position={[0, -0.08, -1.58]} scale={[0.5, 0.38, 0.8]}>
            <sphereGeometry args={[0.72, 10, 10]} />
            <meshStandardMaterial color="#1d1626" roughness={0.28} />
          </mesh>
          <mesh position={[0, -0.14, -2.25]} scale={[0.3, 0.22, 0.65]}>
            <sphereGeometry args={[0.6, 8, 8]} />
            <meshStandardMaterial color="#231a2e" roughness={0.32} />
          </mesh>
          {/* Goofy-creepy tall eyestalks with pale staring eyes */}
          {[-0.28, 0.28].map((ex, i) => (
            <group key={i} position={[ex, 0.58, 0.72]} rotation={[0.25, 0, ex < 0 ? 0.22 : -0.22]}>
              <mesh>
                <cylinderGeometry args={[0.045, 0.07, 0.58, 7]} />
                <meshStandardMaterial color="#1a1324" roughness={0.25} />
              </mesh>
              <mesh position={[0, 0.32, 0]}>
                <sphereGeometry args={[0.13, 10, 10]} />
                <meshStandardMaterial color="#f2e9d8" emissive="#d9c6a3" emissiveIntensity={0.35} roughness={0.2} />
              </mesh>
              <mesh position={[0, 0.32, 0.11]}>
                <sphereGeometry args={[0.055, 8, 8]} />
                <meshBasicMaterial color="#08050a" />
              </mesh>
            </group>
          ))}
          {/* Wide cartoon toothy grin */}
          <mesh position={[0, -0.12, 0.96]} scale={[1.1, 0.38, 0.35]}>
            <sphereGeometry args={[0.38, 10, 8]} />
            <meshBasicMaterial color="#380814" />
          </mesh>
          {[-0.22, -0.08, 0.08, 0.22].map((tx, i) => (
            <mesh key={i} position={[tx, -0.04, 1.09]} rotation={[Math.PI, 0, 0]}>
              <coneGeometry args={[0.05, 0.14, 5]} />
              <meshStandardMaterial color="#efe8da" roughness={0.35} />
            </mesh>
          ))}
        </group>
      )}

      {/* === CLOUD MAN: Lanky, top-heavy puffy cartoon gentleman with crooked storm-cloud bowler hat === */}
      {spawn.type === 'cloud_man' && (
        <group>
          {/* Tapered wispy coat torso */}
          <mesh position={[0, 1.65, 0]}>
            <cylinderGeometry args={[0.62, 0.25, 2.7, 10]} />
            <meshStandardMaterial color="#dce6f2" transparent opacity={0.78} roughness={0.95} />
          </mesh>
          {/* Puffy cartoonish broad shoulders */}
          <mesh position={[-0.58, 2.72, 0]}>
            <sphereGeometry args={[0.45, 10, 10]} />
            <meshStandardMaterial color="#e8f0fa" transparent opacity={0.82} roughness={0.95} />
          </mesh>
          <mesh position={[0.58, 2.72, 0]}>
            <sphereGeometry args={[0.45, 10, 10]} />
            <meshStandardMaterial color="#e8f0fa" transparent opacity={0.82} roughness={0.95} />
          </mesh>
          {/* Long gangly cartoon arms & oversized mittens */}
          <mesh position={[-0.78, 1.85, 0.18]} rotation={[0.2, 0, 0.18]}>
            <capsuleGeometry args={[0.14, 1.3, 6, 8]} />
            <meshStandardMaterial color="#d2dff0" transparent opacity={0.75} roughness={0.95} />
          </mesh>
          <mesh position={[0.78, 1.85, 0.18]} rotation={[0.2, 0, -0.18]}>
            <capsuleGeometry args={[0.14, 1.3, 6, 8]} />
            <meshStandardMaterial color="#d2dff0" transparent opacity={0.75} roughness={0.95} />
          </mesh>
          {/* Oversized puffy head */}
          <group position={[0, 3.45, 0.05]} rotation={[0, 0, -0.08]}>
            <mesh scale={[1.05, 1.15, 0.98]}>
              <sphereGeometry args={[0.54, 12, 12]} />
              <meshStandardMaterial color="#eef4fc" transparent opacity={0.88} roughness={0.9} />
            </mesh>
            {/* Hollow dark cartoon eyes & surprised O-mouth */}
            <mesh position={[-0.18, 0.06, 0.48]} scale={[1.1, 1.35, 0.4]}>
              <sphereGeometry args={[0.1, 8, 8]} />
              <meshBasicMaterial color="#1a2233" />
            </mesh>
            <mesh position={[0.18, 0.06, 0.48]} scale={[1.1, 1.35, 0.4]}>
              <sphereGeometry args={[0.1, 8, 8]} />
              <meshBasicMaterial color="#1a2233" />
            </mesh>
            <mesh position={[0, -0.2, 0.49]} scale={[0.8, 1.2, 0.4]}>
              <sphereGeometry args={[0.09, 8, 8]} />
              <meshBasicMaterial color="#1a2233" />
            </mesh>
            {/* Crooked dark storm-cloud bowler hat */}
            <group position={[0.05, 0.56, 0]} rotation={[0.08, 0, -0.16]}>
              <mesh>
                <cylinderGeometry args={[0.56, 0.58, 0.08, 12]} />
                <meshStandardMaterial color="#364154" roughness={0.9} />
              </mesh>
              <mesh position={[0, 0.24, 0]}>
                <cylinderGeometry args={[0.32, 0.38, 0.46, 12]} />
                <meshStandardMaterial color="#2a3342" roughness={0.9} />
              </mesh>
            </group>
          </group>
        </group>
      )}

      {/* === HOLLOW MONK: Hunched spindly cartoon-gothic figure with oversized pointed hood & rope belt === */}
      {spawn.type === 'hollow_monk' && (
        <group>
          {/* Chunky flared robe skirt */}
          <mesh position={[0, 1.15, 0]}>
            <cylinderGeometry args={[0.32, 0.78, 2.3, 10]} />
            <meshStandardMaterial color="#241c24" roughness={0.92} />
          </mesh>
          {/* Cinched golden-brown cartoon rope belt */}
          <mesh position={[0, 1.35, 0]} rotation={[Math.PI / 2, 0, 0.06]}>
            <torusGeometry args={[0.48, 0.065, 8, 16]} />
            <meshStandardMaterial color="#a38246" roughness={0.85} />
          </mesh>
          {/* Droopy oversized robe sleeves */}
          <mesh position={[-0.48, 1.72, 0.22]} rotation={[0.55, 0, 0.32]}>
            <coneGeometry args={[0.24, 0.95, 8]} />
            <meshStandardMaterial color="#1f1820" roughness={0.94} />
          </mesh>
          <mesh position={[0.48, 1.72, 0.22]} rotation={[0.55, 0, -0.32]}>
            <coneGeometry args={[0.24, 0.95, 8]} />
            <meshStandardMaterial color="#1f1820" roughness={0.94} />
          </mesh>
          {/* Hunched oversized crooked hood */}
          <group position={[0, 2.48, 0.14]} rotation={[0.28, 0, 0.05]}>
            <mesh>
              <sphereGeometry args={[0.45, 12, 10]} />
              <meshStandardMaterial color="#1c151c" roughness={0.95} />
            </mesh>
            {/* Pointed floppy cartoon hood tip */}
            <mesh position={[0, 0.38, -0.28]} rotation={[-0.75, 0, 0]}>
              <coneGeometry args={[0.32, 0.75, 8]} />
              <meshStandardMaterial color="#1a131a" roughness={0.95} />
            </mesh>
            {/* Hollow pitch-black face opening */}
            <mesh position={[0, -0.02, 0.32]} scale={[0.92, 1.15, 0.4]}>
              <sphereGeometry args={[0.31, 10, 10]} />
              <meshBasicMaterial color="#030205" />
            </mesh>
            {/* Two tiny eerie pinpoint glints deep inside the hood */}
            <mesh position={[-0.1, 0.04, 0.43]}>
              <sphereGeometry args={[0.032, 6, 6]} />
              <meshBasicMaterial color="#ffe2a8" />
            </mesh>
            <mesh position={[0.1, 0.04, 0.43]}>
              <sphereGeometry args={[0.032, 6, 6]} />
              <meshBasicMaterial color="#ffe2a8" />
            </mesh>
          </group>
        </group>
      )}

      {/* === DREAM II: LANTERN GHOST (Chōchin-obake — oddball cartoon paper lantern with 1 big eye & curling tongue!) === */}
      {spawn.type === 'lantern_ghost' && (
        <group>
          {/* Corrugated glowing paper lantern body */}
          <mesh scale={[0.92, 1.25, 0.92]}>
            <sphereGeometry args={[0.78, 14, 12]} />
            <meshStandardMaterial color="#f5d9a6" emissive="#d4682a" emissiveIntensity={0.75} roughness={0.65} />
          </mesh>
          {/* Dark wooden top & bottom lantern rims */}
          <mesh position={[0, 0.96, 0]}>
            <cylinderGeometry args={[0.42, 0.48, 0.16, 12]} />
            <meshStandardMaterial color="#2b1b14" roughness={0.8} />
          </mesh>
          <mesh position={[0, -0.96, 0]}>
            <cylinderGeometry args={[0.48, 0.42, 0.16, 12]} />
            <meshStandardMaterial color="#2b1b14" roughness={0.8} />
          </mesh>
          {/* One huge bulbous staring cartoon eyeball */}
          <mesh position={[0, 0.28, 0.65]}>
            <sphereGeometry args={[0.3, 12, 10]} />
            <meshStandardMaterial color="#fff9ed" roughness={0.25} />
          </mesh>
          <mesh position={[0, 0.28, 0.9]}>
            <sphereGeometry args={[0.14, 8, 8]} />
            <meshBasicMaterial color="#0b0810" />
          </mesh>
          {/* Gaping jagged grin & long curling crimson tongue */}
          <mesh position={[0, -0.26, 0.62]} scale={[1.25, 0.55, 0.4]}>
            <sphereGeometry args={[0.36, 10, 8]} />
            <meshBasicMaterial color="#1f0409" />
          </mesh>
          <mesh position={[0, -0.54, 0.88]} rotation={[0.45, 0, 0]} scale={[0.45, 1.1, 0.35]}>
            <capsuleGeometry args={[0.14, 0.55, 6, 8]} />
            <meshStandardMaterial color="#cc293e" roughness={0.32} />
          </mesh>
        </group>
      )}

      {/* === DREAM II: UMBRELLA SPIRIT (Kasa-obake — hopping tattered red parasol with 1 big eye & wooden geta sandal!) === */}
      {spawn.type === 'umbrella_spirit' && (
        <group>
          {/* Wooden parasol handle & single hopping geta sandal foot */}
          <mesh position={[0, 0.95, 0]}>
            <cylinderGeometry args={[0.07, 0.08, 1.7, 8]} />
            <meshStandardMaterial color="#6e4a2d" roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.14, 0.12]}>
            <boxGeometry args={[0.34, 0.14, 0.64]} />
            <meshStandardMaterial color="#8c5e38" roughness={0.78} />
          </mesh>
          {/* Folded/flared tattered red & cream cartoon parasol canopy */}
          <mesh position={[0, 2.05, 0]}>
            <coneGeometry args={[0.92, 1.35, 10]} />
            <meshStandardMaterial color="#b82c2c" roughness={0.68} />
          </mesh>
          {/* Oversized single staring eye on front of parasol */}
          <mesh position={[0, 1.95, 0.64]}>
            <sphereGeometry args={[0.26, 12, 10]} />
            <meshStandardMaterial color="#fff8eb" roughness={0.25} />
          </mesh>
          <mesh position={[0, 1.95, 0.86]}>
            <sphereGeometry args={[0.12, 8, 8]} />
            <meshBasicMaterial color="#0b0810" />
          </mesh>
          {/* Wide cheeky grin */}
          <mesh position={[0, 1.48, 0.72]} scale={[1.1, 0.35, 0.3]}>
            <sphereGeometry args={[0.28, 10, 8]} />
            <meshBasicMaterial color="#1a0408" />
          </mesh>
        </group>
      )}

      {/* === DREAM II: KAPPA STALKER (Mossy river yokai with water-dish head, turtle shell & gangly arms!) === */}
      {spawn.type === 'kappa_stalker' && (
        <group>
          {/* Hunched mossy-jade body + dark turtle carapace on back */}
          <mesh position={[0, 1.15, 0]} scale={[0.95, 1.15, 0.85]}>
            <sphereGeometry args={[0.56, 12, 10]} />
            <meshStandardMaterial color="#3c6e58" roughness={0.55} />
          </mesh>
          <mesh position={[0, 1.2, -0.34]} scale={[0.92, 1.05, 0.55]}>
            <sphereGeometry args={[0.56, 10, 10]} />
            <meshStandardMaterial color="#274034" roughness={0.75} />
          </mesh>
          {/* Long gangly reaching cartoon arms */}
          {[-0.64, 0.64].map((ax, i) => (
            <mesh key={i} position={[ax, 1.15, 0.36]} rotation={[0.85, 0, ax < 0 ? 0.18 : -0.18]}>
              <capsuleGeometry args={[0.1, 0.95, 5, 8]} />
              <meshStandardMaterial color="#36634f" roughness={0.55} />
            </mesh>
          ))}
          {/* Oversized tilted head with glowing water dish on top & yellow beak */}
          <group position={[0, 1.98, 0.16]} rotation={[0.12, 0, 0.05]}>
            <mesh>
              <sphereGeometry args={[0.42, 12, 10]} />
              <meshStandardMaterial color="#467d65" roughness={0.5} />
            </mesh>
            {/* Glowing water-dish crown */}
            <mesh position={[0, 0.38, 0]}>
              <cylinderGeometry args={[0.26, 0.3, 0.08, 12]} />
              <meshStandardMaterial color="#6bf0e8" emissive="#2ab8b0" emissiveIntensity={0.85} roughness={0.15} />
            </mesh>
            {/* Big staring yellow-rimmed eyes */}
            {[-0.16, 0.16].map((ex, i) => (
              <group key={i} position={[ex, 0.08, 0.35]}>
                <mesh>
                  <sphereGeometry args={[0.095, 8, 8]} />
                  <meshBasicMaterial color="#fff3b0" />
                </mesh>
                <mesh position={[0, 0, 0.08]}>
                  <sphereGeometry args={[0.042, 6, 6]} />
                  <meshBasicMaterial color="#09070d" />
                </mesh>
              </group>
            ))}
            {/* Wide yellow cartoon beak */}
            <mesh position={[0, -0.08, 0.44]} rotation={[Math.PI / 2, 0, 0]}>
              <coneGeometry args={[0.16, 0.32, 6]} />
              <meshStandardMaterial color="#d9b64c" roughness={0.45} />
            </mesh>
          </group>
        </group>
      )}

      {/* === DREAM II: THE LISTENER (Blind sound-hunter with giant flared cartoon ears & stitched face!) === */}
      {spawn.type === 'the_listener' && (
        <group>
          <mesh position={[0, 1.25, 0]} scale={[0.78, 1.25, 0.72]}>
            <capsuleGeometry args={[0.42, 1.15, 6, 10]} />
            <meshStandardMaterial color="#36323d" roughness={0.82} />
          </mesh>
          {[-0.52, 0.52].map((ax, i) => (
            <mesh key={i} position={[ax, 1.2, 0.25]} rotation={[0.55, 0, ax < 0 ? 0.15 : -0.15]}>
              <capsuleGeometry args={[0.09, 1.0, 5, 8]} />
              <meshStandardMaterial color="#453f4f" roughness={0.8} />
            </mesh>
          ))}
          <group position={[0, 2.28, 0.12]}>
            <mesh scale={[0.85, 1.15, 0.9]}>
              <sphereGeometry args={[0.38, 12, 10]} />
              <meshStandardMaterial color="#cfc4b6" roughness={0.75} />
            </mesh>
            {/* Oversized flared radar-like ears */}
            {[-0.48, 0.48].map((ex, i) => (
              <mesh key={i} position={[ex, 0.08, 0]} rotation={[0, ex < 0 ? -0.35 : 0.35, ex < 0 ? 0.25 : -0.25]} scale={[0.55, 1.25, 0.4]}>
                <sphereGeometry args={[0.34, 10, 8]} />
                <meshStandardMaterial color="#bfb0a1" roughness={0.75} />
              </mesh>
            ))}
            {/* Smooth blindface with dark stitched-shut eye band */}
            <mesh position={[0, 0.06, 0.34]}>
              <boxGeometry args={[0.46, 0.08, 0.04]} />
              <meshBasicMaterial color="#1a1218" />
            </mesh>
          </group>
        </group>
      )}

      {/* === DREAM II: LONG MAN (Towering 4.4m lanky shadow visible over garden walls!) === */}
      {spawn.type === 'long_man' && (
        <group>
          {/* Ultra-long spindly legs & torso */}
          {[-0.22, 0.22].map((lx, i) => (
            <mesh key={i} position={[lx, 1.15, 0]}>
              <cylinderGeometry args={[0.075, 0.06, 2.3, 7]} />
              <meshStandardMaterial color="#15141c" roughness={0.85} />
            </mesh>
          ))}
          <mesh position={[0, 2.85, 0]}>
            <cylinderGeometry args={[0.24, 0.16, 1.45, 8]} />
            <meshStandardMaterial color="#1b1924" roughness={0.85} />
          </mesh>
          {/* Hanging elongated arms */}
          {[-0.34, 0.34].map((ax, i) => (
            <mesh key={i} position={[ax, 2.35, 0.12]} rotation={[0.15, 0, ax < 0 ? 0.08 : -0.08]}>
              <cylinderGeometry args={[0.055, 0.045, 1.95, 6]} />
              <meshStandardMaterial color="#15141c" roughness={0.85} />
            </mesh>
          ))}
          {/* High pale narrow head peering over walls */}
          <group position={[0, 3.88, 0.06]}>
            <mesh scale={[0.72, 1.35, 0.78]}>
              <sphereGeometry args={[0.32, 12, 10]} />
              <meshStandardMaterial color="#ddd6c8" roughness={0.65} />
            </mesh>
            {[-0.1, 0.1].map((ex, i) => (
              <mesh key={i} position={[ex, 0.08, 0.24]}>
                <sphereGeometry args={[0.055, 8, 8]} />
                <meshBasicMaterial color="#09070d" />
              </mesh>
            ))}
          </group>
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

  if ((scene !== 'dream1' && scene !== 'dream2') || !dream) return null;

  return (
    <group>
      {dream.entitySpawns.map((spawn, idx) => (
        <EntityInstance key={spawn.id} spawn={spawn} index={idx} walls={walls} />
      ))}
    </group>
  );
}

export type { EntityType };
