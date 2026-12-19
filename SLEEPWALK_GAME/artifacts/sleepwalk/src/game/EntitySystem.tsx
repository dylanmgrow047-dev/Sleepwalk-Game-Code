import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from './store';
import { audioEngine } from './audio';
import { buildDreamColliders, CELL_SIZE } from './proceduralGenerator';
import { CustomModel } from './CustomModels';
import { getModConfig } from './modConfig';
import type { AABB, DreamRoom, EntitySpawn, EntityType, GeneratedDream } from './types';

// Staggered spawn schedule (seconds into Dream 1): brief peaceful opening, then real tension!
const SPAWN_DELAYS_SEC = [18, 45, 78];
const ENTITY_RADIUS = 0.55;

interface EntityRuntime {
  pos: THREE.Vector3;
  spawnPos: THREE.Vector3;
  lastProgressPos: THREE.Vector3;
  stuckTimer: number;
  farTimer: number;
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

function resolveEntityWalls(
  pos: THREE.Vector3,
  nextX: number,
  nextZ: number,
  walls: AABB[],
  unlockedDoorIds: Set<string>,
) {
  let x = nextX;
  let z = nextZ;
  const footY = pos.y + 0.25;
  const headY = pos.y + 1.8;

  for (const w of walls) {
    if (w.doorId && unlockedDoorIds.has(w.doorId)) continue;
    if (headY <= w.minY || footY >= w.maxY) continue;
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
    if (w.doorId && unlockedDoorIds.has(w.doorId)) continue;
    if (headY <= w.minY || footY >= w.maxY) continue;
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
  const modEntities = getModConfig().entities;
  const spawnDelaySec = modEntities.spawnDelaysSec[index] ?? SPAWN_DELAYS_SEC[index] ?? 78;

  const runtime = useRef<EntityRuntime>({
    pos: new THREE.Vector3(spawn.position.x, spawn.position.y, spawn.position.z),
    spawnPos: new THREE.Vector3(spawn.position.x, spawn.position.y, spawn.position.z),
    lastProgressPos: new THREE.Vector3(spawn.position.x, spawn.position.y, spawn.position.z),
    stuckTimer: 0,
    farTimer: 0,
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

    // === FACE-FOCUSED 3D IN-WORLD JUMPSCARE LUNGE ===
    // Aligns each monster's exact HEAD/FACE dead-center in front of the player's camera lens (never its body/torso!)
    if (now < rt.jumpscareUntil) {
      groupRef.current.visible = true;
      const progress = 1 - (rt.jumpscareUntil - now) / 620;
      const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
      const jitterX = (Math.random() - 0.5) * 0.12;
      const jitterY = (Math.random() - 0.5) * 0.12;
      const lungeScale = 1.12 + progress * 0.22;
      const lungeDist = 1.12 - progress * 0.32;

      const faceHeightMap: Record<EntityType, number> = {
        eye_spider: 0.0,
        stone_statue: 2.36,
        black_slug: 0.18,
        cloud_man: 3.18,
        hollow_monk: 2.3,
        lantern_ghost: 0.1,
        umbrella_spirit: 1.5,
        kappa_stalker: 1.45,
        the_listener: 2.3,
        long_man: 3.85,
        abyssal_angler: 1.65,
        drowned_diver: 2.35,
      };
      const faceY = (faceHeightMap[spawn.type] ?? 1.8) * lungeScale;

      groupRef.current.position.set(
        camera.position.x + forward.x * lungeDist + right.x * jitterX,
        camera.position.y + forward.y * lungeDist - faceY + jitterY,
        camera.position.z + forward.z * lungeDist + right.z * jitterX,
      );
      groupRef.current.lookAt(camera.position.x, camera.position.y - faceY, camera.position.z);
      groupRef.current.scale.setScalar(lungeScale);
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
      } else if (spawn.type === 'abyssal_angler') {
        // Sunken Ruins bioluminescent predator — fast burst hunter through flooded halls
        if (dist < 28) {
          shouldChase = true;
          speed = 3.95 + (state.terror / 100) * 1.1;
        }
      } else if (spawn.type === 'drowned_diver') {
        // Heavy brass-helmeted deep-sea stalker — relentless tracking & sound-sensitive
        if (dist < 32 || (state.noiseLevel > 0.25 && dist < 38)) {
          shouldChase = true;
          speed = 3.35;
        }
      }

      // Marked Prey curse: alerts all entities across the map to actively hunt you!
      if (now < state.entitiesAlertedUntil) {
        shouldChase = true;
        speed = Math.max(speed, 4.1);
      }
    }

    // Apply live mod speedMultiplier
    speed *= modEntities.speedMultiplier || 1.0;

    // Build live set of unlocked doors so entities walk freely through open doorways and never through locked ones
    const unlockedDoorIds = new Set(state.dream.doors.filter((d) => d.unlocked).map((d) => d.id));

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
            unlockedDoorIds,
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
        unlockedDoorIds,
      );
      rt.pos.x = resolved.x;
      rt.pos.z = resolved.z;
    }

    // === FAR / STUCK DESPAWN & RESPAWN ===
    // If the player is far away (> 46m for 8s) OR the entity hasn't moved > 0.5m in 6s while active,
    // despawn it briefly and relocate it to a fresh reachable room near the player's floor!
    const movedSinceCheck = Math.hypot(
      rt.pos.x - rt.lastProgressPos.x,
      rt.pos.z - rt.lastProgressPos.z,
    );
    if (movedSinceCheck > 0.55) {
      rt.lastProgressPos.copy(rt.pos);
      rt.stuckTimer = 0;
    } else if (shouldChase || spawn.type !== 'stone_statue') {
      rt.stuckTimer += dt;
    }
    if (dist > 46) {
      rt.farTimer += dt;
    } else {
      rt.farTimer = 0;
    }

    if (rt.stuckTimer > 6.5 || rt.farTimer > 8.0) {
      rt.stuckTimer = 0;
      rt.farTimer = 0;
      rt.poofUntil = now + 3000 + Math.random() * 2000;
      const nextRoom = pickRandomDistantRoom(
        state.dream.rooms,
        playerPos.x,
        playerPos.z,
        rt.currentRoomId,
      );
      rt.currentRoomId = nextRoom.id;
      rt.pos.set(nextRoom.center.x, nextRoom.elevation, nextRoom.center.z);
      rt.spawnPos.copy(rt.pos);
      rt.lastProgressPos.copy(rt.pos);
      groupRef.current.visible = false;
      return;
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
      const terrorHit = 60;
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
      {/* === EYE SPIDER: Loaded live from monster_eye_spider.glb! === */}
      {spawn.type === 'eye_spider' && (
        <group ref={armsRef}>
          <CustomModel name="monster_eye_spider" targetHeight={2.1} anchor="bottom" />
        </group>
      )}

      {/* === STONE STATUE: Uses the user's sculpted Blender Decorative Statue 1:1 with faint eerie eye glints! === */}
      {spawn.type === 'stone_statue' && (
        <group>
          <CustomModel name="decorative_statue" targetHeight={2.85} anchor="bottom" />
          {[-0.085, 0.085].map((ex, i) => (
            <mesh key={i} position={[ex, 2.42, 0.28]}>
              <sphereGeometry args={[0.03, 8, 8]} />
              <meshBasicMaterial color="#ffe8b0" />
            </mesh>
          ))}
        </group>
      )}

      {/* === BLACK SLUG: Loaded live from monster_black_slug.glb! === */}
      {spawn.type === 'black_slug' && (
        <CustomModel name="monster_black_slug" targetHeight={0.95} anchor="bottom" />
      )}

      {/* === CLOUD MAN: Loaded live from monster_cloud_man.glb! === */}
      {spawn.type === 'cloud_man' && (
        <CustomModel name="monster_cloud_man" targetHeight={3.2} anchor="bottom" />
      )}

      {/* === HOLLOW MONK: Loaded live from monster_hollow_monk.glb! === */}
      {spawn.type === 'hollow_monk' && (
        <CustomModel name="monster_hollow_monk" targetHeight={2.8} anchor="bottom" />
      )}

      {/* === LANTERN GHOST: Loaded live from monster_lantern_ghost.glb! === */}
      {spawn.type === 'lantern_ghost' && (
        <CustomModel name="monster_lantern_ghost" targetHeight={2.2} anchor="center" />
      )}

      {/* === UMBRELLA SPIRIT: Loaded live from monster_umbrella_spirit.glb! === */}
      {spawn.type === 'umbrella_spirit' && (
        <CustomModel name="monster_umbrella_spirit" targetHeight={2.5} anchor="bottom" />
      )}

      {/* === KAPPA STALKER: Loaded live from monster_kappa_stalker.glb! === */}
      {spawn.type === 'kappa_stalker' && (
        <CustomModel name="monster_kappa_stalker" targetHeight={2.35} anchor="bottom" />
      )}

      {/* === THE LISTENER: Loaded live from monster_the_listener.glb! === */}
      {spawn.type === 'the_listener' && (
        <CustomModel name="monster_the_listener" targetHeight={2.65} anchor="bottom" />
      )}

      {/* === LONG MAN: Loaded live from monster_long_man.glb! === */}
      {spawn.type === 'long_man' && (
        <CustomModel name="monster_long_man" targetHeight={4.2} anchor="bottom" />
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
