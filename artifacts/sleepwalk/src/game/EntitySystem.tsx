import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from './store';
import { audioEngine } from './audio';
import type { DreamRoom, EntitySpawn, EntityType } from './types';

// Staggered spawn schedule (seconds into Dream 1) so the player explores peacefully first!
const SPAWN_DELAYS_SEC = [35, 75, 120];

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

function EntityInstance({ spawn, index }: { spawn: EntitySpawn; index: number }) {
  const groupRef = useRef<THREE.Group>(null);
  const armsRef = useRef<THREE.Group>(null);
  const spawnDelaySec = SPAWN_DELAYS_SEC[index] ?? 120;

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

    // Grace period: let the player explore before entities arrive one by one
    if (elapsedSec < spawnDelaySec) {
      groupRef.current.visible = false;
      return;
    }

    // First-time arrival: pick a random distant room so entity never spawns on top of player
    if (!rt.hasSpawned) {
      rt.hasSpawned = true;
      const room = pickRandomDistantRoom(
        state.dream.rooms,
        camera.position.x,
        camera.position.z,
        '',
      );
      rt.currentRoomId = room.id;
      rt.pos.set(
        room.center.x + (Math.random() - 0.5) * 4,
        rt.pos.y,
        room.center.z + (Math.random() - 0.5) * 4,
      );
      rt.spawnPos.copy(rt.pos);
      audioEngine.playEntityCue(spawn.id, spawn.type, 16, now);
    }

    // Brief jumpscare lunge right in front of the player before poofing away!
    if (now < rt.jumpscareUntil) {
      groupRef.current.visible = true;
      const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      groupRef.current.position.set(
        camera.position.x + forward.x * 1.6,
        camera.position.y - 0.6,
        camera.position.z + forward.z * 1.6,
      );
      groupRef.current.lookAt(camera.position.x, camera.position.y - 0.4, camera.position.z);
      return;
    }

    // Poofed away after jumpscare — hidden until respawn timer ends, then appears in a NEW random distant room
    if (now < rt.poofUntil) {
      groupRef.current.visible = false;
      return;
    }

    const banished = now < state.entitiesBanishedUntil;
    const playerInvisible = now < state.invisibleUntil;

    groupRef.current.visible = !banished;
    if (banished) return;

    const playerPos = camera.position;
    const dx = playerPos.x - rt.pos.x;
    const dz = playerPos.z - rt.pos.z;
    const dist = Math.hypot(dx, dz);

    const playerOnCloud = state.dream.rooms.some(
      (r) =>
        r.isCloud &&
        Math.abs(playerPos.x - r.center.x) < 7 &&
        Math.abs(playerPos.z - r.center.z) < 7,
    );

    const t = clock.getElapsedTime();
    let speed = 0;
    let shouldChase = false;

    if (!playerInvisible) {
      if (spawn.type === 'eye_spider') {
        if (dist < 18) {
          shouldChase = true;
          speed = playerOnCloud ? 1.6 : 3.2 + (state.terror / 100) * 1.1;
        }
      } else if (spawn.type === 'stone_statue') {
        if (!rt.activated) {
          if (dist < 6.0) {
            rt.lingerTimer += dt;
            if (rt.lingerTimer > 3.0) {
              rt.activated = true;
              audioEngine.playEntityCue(spawn.id, 'stone_statue', dist, now);
              state.pushToast('A stone statue cracked behind you...', 'danger');
            }
          } else {
            rt.lingerTimer = Math.max(0, rt.lingerTimer - dt * 0.6);
          }
        } else if (dist < 20 && !playerOnCloud) {
          shouldChase = true;
          speed = 3.9;
        }
      } else if (spawn.type === 'black_slug') {
        if (dist < 26) {
          shouldChase = true;
          speed = 1.65;
        }
      } else if (spawn.type === 'cloud_man') {
        if (dist < 20) {
          shouldChase = true;
          speed = playerOnCloud ? 3.2 : 1.4;
        }
      } else if (spawn.type === 'hollow_monk') {
        const hearsPlayer =
          (state.noiseLevel > 0.4 && dist < 17) || (state.noiseLevel > 0.18 && dist < 7) || dist < 2.8;
        if (hearsPlayer && !playerOnCloud) {
          shouldChase = true;
          speed = 3.6;
        }
      }
    }

    rt.isChasing = shouldChase;

    if (shouldChase && dist > 0.6) {
      const dirX = dx / dist;
      const dirZ = dz / dist;
      rt.pos.x += dirX * speed * dt;
      rt.pos.z += dirZ * speed * dt;
      groupRef.current.rotation.y = Math.atan2(dirX, dirZ);
      audioEngine.playEntityCue(spawn.id, spawn.type, dist, now);
    } else if (spawn.type !== 'stone_statue' && spawn.type !== 'hollow_monk') {
      rt.patrolAngle += dt * 0.4;
      rt.pos.x = THREE.MathUtils.lerp(rt.pos.x, rt.spawnPos.x + Math.cos(rt.patrolAngle) * 3.5, dt * 0.8);
      rt.pos.z = THREE.MathUtils.lerp(rt.pos.z, rt.spawnPos.z + Math.sin(rt.patrolAngle) * 3.5, dt * 0.8);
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
      armsRef.current.rotation.y = t * (shouldChase ? 2.2 : 0.7);
      armsRef.current.rotation.z = Math.sin(t * 3) * 0.16;
    }

    // Gentle proximity Terror aura
    if (!playerInvisible && dist < 9.5) {
      const proximityFactor = (1 - dist / 9.5) * (spawn.type === 'black_slug' ? 3.2 : 2.1);
      state.addTerror(proximityFactor * dt, spawn.type);
    }

    // Contact: brief 0.55s jumpscare -> poof away -> respawn in a NEW random distant room!
    if (!playerInvisible && dist < 1.85 && (rt.activated || spawn.type !== 'stone_statue')) {
      const terrorHit = spawn.type === 'eye_spider' ? 12 : spawn.type === 'stone_statue' ? 13 : 10;
      audioEngine.playJumpscare();
      state.triggerJumpscare(terrorHit, spawn.type);

      rt.jumpscareUntil = now + 520;
      rt.poofUntil = now + 520 + 10000 + Math.random() * 5000;

      // Immediately choose a NEW random distant room for when it reappears
      const nextRoom = pickRandomDistantRoom(
        state.dream.rooms,
        playerPos.x,
        playerPos.z,
        rt.currentRoomId,
      );
      rt.currentRoomId = nextRoom.id;
      rt.pos.set(
        nextRoom.center.x + (Math.random() - 0.5) * 4,
        rt.pos.y,
        nextRoom.center.z + (Math.random() - 0.5) * 4,
      );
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
            <sphereGeometry args={[0.04, 6, 6]} />
            <meshBasicMaterial color="#e8d8c3" />
          </mesh>
          <mesh position={[0.09, 2.38, 0.25]}>
            <sphereGeometry args={[0.04, 6, 6]} />
            <meshBasicMaterial color="#e8d8c3" />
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

  if (scene !== 'dream1' || !dream) return null;

  return (
    <group>
      {dream.entitySpawns.map((spawn, idx) => (
        <EntityInstance key={spawn.id} spawn={spawn} index={idx} />
      ))}
    </group>
  );
}

export type { EntityType };
