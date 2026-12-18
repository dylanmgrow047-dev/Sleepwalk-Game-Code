import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from './store';
import { audioEngine } from './audio';
import type { EntitySpawn, EntityType } from './types';

interface EntityRuntime {
  pos: THREE.Vector3;
  spawnPos: THREE.Vector3;
  activated: boolean;
  lingerTimer: number;
  attackCooldown: number;
  patrolAngle: number;
  isChasing: boolean;
}

function EntityInstance({ spawn }: { spawn: EntitySpawn }) {
  const groupRef = useRef<THREE.Group>(null);
  const armsRef = useRef<THREE.Group>(null);

  const runtime = useRef<EntityRuntime>({
    pos: new THREE.Vector3(spawn.position.x, spawn.position.y, spawn.position.z),
    spawnPos: new THREE.Vector3(spawn.position.x, spawn.position.y, spawn.position.z),
    activated: spawn.type !== 'stone_statue',
    lingerTimer: 0,
    attackCooldown: 0,
    patrolAngle: Math.random() * Math.PI * 2,
    isChasing: false,
  });

  // Pre-compute 8 spider leg angles (never Math.random in JSX)
  const legAngles = useMemo(() => Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2), []);

  useFrame(({ camera, clock }, rawDelta) => {
    const dt = Math.min(0.05, rawDelta);
    const state = useGameStore.getState();
    if (state.scene !== 'dream1' || state.phase !== 'playing' || !groupRef.current) return;

    const rt = runtime.current;
    const now = performance.now();
    const banished = now < state.entitiesBanishedUntil;
    const playerInvisible = now < state.invisibleUntil;

    groupRef.current.visible = !banished;
    if (banished) return;

    if (rt.attackCooldown > 0) rt.attackCooldown -= dt;

    const playerPos = camera.position;
    const dx = playerPos.x - rt.pos.x;
    const dz = playerPos.z - rt.pos.z;
    const dist = Math.hypot(dx, dz);

    // Check if player is currently on a Cloud Bridge room
    const playerOnCloud = state.dream?.rooms.some(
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
        // Active chaser — climbs & reaches, but struggles slightly over open clouds
        if (dist < 22) {
          shouldChase = true;
          speed = playerOnCloud ? 2.1 : 4.2 + (state.terror / 100) * 1.4;
        }
      } else if (spawn.type === 'stone_statue') {
        // Stays still like a normal statue until player lingers nearby for ~2.6s!
        if (!rt.activated) {
          if (dist < 6.8) {
            rt.lingerTimer += dt;
            if (rt.lingerTimer > 2.6) {
              rt.activated = true;
              audioEngine.playEntityCue(spawn.id, 'stone_statue', dist, now);
              state.pushToast('A stone statue cracked behind you...', 'danger');
            }
          } else {
            rt.lingerTimer = Math.max(0, rt.lingerTimer - dt * 0.6);
          }
        } else if (dist < 24 && !playerOnCloud) {
          shouldChase = true;
          speed = 5.1;
        }
      } else if (spawn.type === 'black_slug') {
        // Slow, relentless floater that CAN cross clouds and applies proximity Terror
        if (dist < 30) {
          shouldChase = true;
          speed = 1.95;
        }
      } else if (spawn.type === 'cloud_man') {
        // Drifts slowly; faster in open cloud areas, weaker inside solid monastery
        if (dist < 24) {
          shouldChase = true;
          speed = playerOnCloud ? 3.8 : 1.7;
        }
      } else if (spawn.type === 'hollow_monk') {
        // Reacts strongly to sound (running, jumping, loud movement) — crouch to avoid!
        const hearsPlayer =
          (state.noiseLevel > 0.35 && dist < 20) || (state.noiseLevel > 0.15 && dist < 8) || dist < 3.2;
        if (hearsPlayer && !playerOnCloud) {
          shouldChase = true;
          speed = 4.6;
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
      // Gentle eerie drift near spawn
      rt.patrolAngle += dt * 0.45;
      rt.pos.x = THREE.MathUtils.lerp(rt.pos.x, rt.spawnPos.x + Math.cos(rt.patrolAngle) * 3.5, dt * 0.8);
      rt.pos.z = THREE.MathUtils.lerp(rt.pos.z, rt.spawnPos.z + Math.sin(rt.patrolAngle) * 3.5, dt * 0.8);
    }

    // Floating bob for Eye Spider & Black Slug
    const yBase =
      spawn.type === 'eye_spider'
        ? 2.2 + Math.sin(t * 3.2) * 0.35
        : spawn.type === 'black_slug'
          ? 1.7 + Math.sin(t * 2.1) * 0.28
          : spawn.type === 'cloud_man'
            ? 0.2 + Math.sin(t * 1.6) * 0.2
            : 0;

    groupRef.current.position.set(rt.pos.x, yBase, rt.pos.z);

    // Animate Eye Spider's thin reaching arms
    if (armsRef.current && spawn.type === 'eye_spider') {
      armsRef.current.rotation.y = t * (shouldChase ? 2.4 : 0.8);
      armsRef.current.rotation.z = Math.sin(t * 3) * 0.18;
    }

    // Proximity Terror aura
    if (!playerInvisible && dist < 11) {
      const proximityFactor = (1 - dist / 11) * (spawn.type === 'black_slug' ? 5.2 : 3.4);
      state.addTerror(proximityFactor * dt, spawn.type);
    }

    // Jumpscare / Contact attack (with fair knockback & cooldown so player is never softlocked)
    if (!playerInvisible && dist < 1.95 && rt.attackCooldown <= 0 && (rt.activated || spawn.type !== 'stone_statue')) {
      rt.attackCooldown = 6.5;
      const terrorHit = spawn.type === 'eye_spider' ? 16 : spawn.type === 'stone_statue' ? 18 : 14;
      audioEngine.playJumpscare();
      state.triggerJumpscare(terrorHit, spawn.type);
      // Recoil entity back slightly so player can escape
      if (dist > 0.1) {
        rt.pos.x -= (dx / dist) * 6.5;
        rt.pos.z -= (dz / dist) * 6.5;
      }
    }
  });

  return (
    <group ref={groupRef} position={[spawn.position.x, spawn.position.y, spawn.position.z]}>
      {spawn.type === 'eye_spider' && (
        <group>
          {/* Giant Floating Orb + Enormous Eye */}
          <mesh>
            <sphereGeometry args={[0.92, 16, 16]} />
            <meshStandardMaterial color="#f0e8de" roughness={0.35} />
          </mesh>
          <mesh position={[0, 0, 0.82]}>
            <sphereGeometry args={[0.42, 12, 12]} />
            <meshStandardMaterial color="#a61c24" emissive="#6e0910" emissiveIntensity={0.8} />
          </mesh>
          <mesh position={[0, 0, 1.08]}>
            <sphereGeometry args={[0.2, 10, 10]} />
            <meshBasicMaterial color="#050408" />
          </mesh>
          {/* 8 Thin Spider Arms */}
          <group ref={armsRef}>
            {legAngles.map((ang, i) => (
              <group key={i} rotation={[0, ang, 0]}>
                <mesh position={[1.45, -0.35, 0]} rotation={[0, 0, -0.85]}>
                  <cylinderGeometry args={[0.045, 0.03, 2.7, 6]} />
                  <meshStandardMaterial color="#241c21" roughness={0.8} />
                </mesh>
              </group>
            ))}
          </group>
          <pointLight intensity={2.4} distance={8} color="#ff4d4d" />
        </group>
      )}

      {spawn.type === 'stone_statue' && (
        <group>
          {/* Looks almost identical to decorative monastery statues */}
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
          {/* Subtle glowing eyes */}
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
            <sphereGeometry args={[0.9, 14, 14]} />
            <meshStandardMaterial color="#0b090e" roughness={0.2} metalness={0.3} />
          </mesh>
          <mesh position={[0, -0.05, -1.1]} scale={[0.55, 0.42, 0.9]}>
            <sphereGeometry args={[0.8, 12, 12]} />
            <meshStandardMaterial color="#120e17" roughness={0.25} />
          </mesh>
          <mesh position={[0, -0.1, -2.0]} scale={[0.38, 0.3, 0.7]}>
            <sphereGeometry args={[0.7, 10, 10]} />
            <meshStandardMaterial color="#1a1421" roughness={0.3} />
          </mesh>
          <pointLight intensity={1.8} distance={7} color="#522645" />
        </group>
      )}

      {spawn.type === 'cloud_man' && (
        <group>
          <mesh position={[0, 1.7, 0]}>
            <cylinderGeometry args={[0.45, 0.65, 3.0, 10]} />
            <meshStandardMaterial color="#d9e3f0" transparent opacity={0.62} roughness={1} />
          </mesh>
          <mesh position={[0, 3.55, 0]}>
            <sphereGeometry args={[0.52, 12, 12]} />
            <meshStandardMaterial color="#e8f0fa" transparent opacity={0.72} roughness={1} />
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
            <sphereGeometry args={[0.34, 10, 10]} />
            <meshStandardMaterial color="#120e11" roughness={0.95} />
          </mesh>
          <mesh position={[0, 2.55, 0.24]}>
            <sphereGeometry args={[0.2, 8, 8]} />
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
      {dream.entitySpawns.map((spawn) => (
        <EntityInstance key={spawn.id} spawn={spawn} />
      ))}
    </group>
  );
}

export type { EntityType };
