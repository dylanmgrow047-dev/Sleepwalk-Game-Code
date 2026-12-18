import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from './store';
import type { DreamMouth } from './types';

/**
 * Remodeled Mouth erupting upward from the floor!
 * - At low Terror (0–25%): Appears like cracked mossy/alabaster stone jaws bursting from the floor.
 * - As Terror rises (25–100%): Shifts into pulsing crimson flesh, teeth clack/snap upward, and a tongue writhes inside the pit.
 * - When fed a Dream Egg: Closes gently with a warm golden glow rising from the floor maw.
 */
export function FloorMouthMesh({ mouth }: { mouth: DreamMouth }) {
  const lipsMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const rimMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const jawGroupRef = useRef<THREE.Group>(null);
  const tongueRef = useRef<THREE.Mesh>(null);
  const glowRef = useRef<THREE.Mesh>(null);

  const tmpColor = useMemo(() => new THREE.Color(), []);
  const stoneLipColor = useMemo(() => new THREE.Color('#9c958c'), []);
  const fleshLipColor = useMemo(() => new THREE.Color('#9e2938'), []);
  const fedLipColor = useMemo(() => new THREE.Color('#7a6548'), []);

  const stoneRimColor = useMemo(() => new THREE.Color('#7a756e'), []);
  const fleshRimColor = useMemo(() => new THREE.Color('#5c1f29'), []);

  const teethAngles = useMemo(
    () => Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2),
    [],
  );

  const rubbleOffsets = useMemo(
    () =>
      Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2 + 0.2;
        return {
          x: Math.cos(a) * 1.48,
          z: Math.sin(a) * 1.48,
          rotY: a,
          scale: 0.8 + (i % 3) * 0.22,
        };
      }),
    [],
  );

  useFrame(({ clock }) => {
    const terror = useGameStore.getState().terror;
    const t = clock.getElapsedTime();
    const terrorFactor = Math.min(1, Math.max(0, (terror - 15) / 65));

    if (lipsMatRef.current) {
      if (mouth.fed) {
        lipsMatRef.current.color.copy(fedLipColor);
        lipsMatRef.current.emissive.set('#6e4e18');
        lipsMatRef.current.emissiveIntensity = 0.45;
      } else {
        tmpColor.copy(stoneLipColor).lerp(fleshLipColor, terrorFactor);
        lipsMatRef.current.color.copy(tmpColor);
        lipsMatRef.current.emissive.set('#4d0c14');
        lipsMatRef.current.emissiveIntensity = terrorFactor * 0.4;
      }
    }

    if (rimMatRef.current) {
      tmpColor.copy(stoneRimColor).lerp(fleshRimColor, mouth.fed ? 0 : terrorFactor * 0.65);
      rimMatRef.current.color.copy(tmpColor);
    }

    if (jawGroupRef.current) {
      if (mouth.fed) {
        jawGroupRef.current.scale.set(0.88, 0.72, 0.88);
      } else {
        const pulseSpeed = 1.6 + terrorFactor * 4.2;
        const chomp = Math.sin(t * pulseSpeed + mouth.index * 1.9);
        const sXZ = 1 + chomp * (0.03 + terrorFactor * 0.09);
        const sY = 1 + Math.cos(t * pulseSpeed + mouth.index) * (0.05 + terrorFactor * 0.16);
        jawGroupRef.current.scale.set(sXZ, sY, sXZ);
      }
    }

    if (tongueRef.current) {
      tongueRef.current.visible = !mouth.fed;
      if (!mouth.fed) {
        tongueRef.current.position.y = 0.12 + Math.sin(t * (2.2 + terrorFactor * 3.5)) * (0.08 + terrorFactor * 0.14);
        tongueRef.current.rotation.z = Math.sin(t * 2.8 + mouth.index) * (0.2 + terrorFactor * 0.35);
      }
    }

    if (glowRef.current) {
      glowRef.current.visible = mouth.fed;
      if (mouth.fed) {
        glowRef.current.scale.setScalar(1 + Math.sin(t * 3) * 0.08);
      }
    }
  });

  return (
    <group position={[mouth.position.x, mouth.position.y, mouth.position.z]} rotation={[0, mouth.rotationY, 0]}>
      {/* Cracked floor stone crater rim bursting flush out of the flagstones */}
      {rubbleOffsets.map((rb, idx) => (
        <mesh
          key={idx}
          position={[rb.x, 0.08 * rb.scale, rb.z]}
          rotation={[0.32, rb.rotY, -0.25]}
          scale={[rb.scale, rb.scale * 0.55, rb.scale]}
        >
          <dodecahedronGeometry args={[0.34, 0]} />
          <meshStandardMaterial ref={idx === 0 ? rimMatRef : undefined} color="#7a756e" roughness={0.92} />
        </mesh>
      ))}

      {/* Deep dark gullet / pit sinking directly into the floor */}
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.15, 20]} />
        <meshBasicMaterial color={mouth.fed ? '#33240a' : '#090205'} />
      </mesh>

      {/* Rising sculpted floor-mouth lips & ring of crooked teeth seated flush on floor */}
      <group ref={jawGroupRef} position={[0, 0.05, 0]}>
        {/* Outer fleshy/stone upper & lower lip torus erupting upward */}
        <mesh rotation={[Math.PI / 2, 0, 0]} scale={[1.12, 0.92, 1.35]}>
          <torusGeometry args={[1.12, 0.28, 12, 24]} />
          <meshStandardMaterial ref={lipsMatRef} color="#9c958c" roughness={0.58} />
        </mesh>

        {/* Inner gum ridge */}
        <mesh position={[0, 0.06, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1.08, 0.88, 1.0]}>
          <torusGeometry args={[0.92, 0.14, 8, 20]} />
          <meshStandardMaterial color={mouth.fed ? '#52402b' : '#5e1622'} roughness={0.5} />
        </mesh>

        {/* Ring of chunky crooked teeth angled inward around the floor maw */}
        {teethAngles.map((ang, i) => {
          const rx = Math.cos(ang) * 0.98;
          const rz = Math.sin(ang) * 0.8;
          const h = i % 2 === 0 ? 0.42 : 0.31;
          return (
            <mesh
              key={i}
              position={[rx, 0.24, rz]}
              rotation={[Math.sin(ang) * 0.38, -ang, -Math.cos(ang) * 0.38]}
            >
              <coneGeometry args={[0.12, h, 5]} />
              <meshStandardMaterial color="#efe5ce" roughness={0.35} />
            </mesh>
          );
        })}

        {/* Writhing tongue peeking up from inside the floor pit */}
        <mesh ref={tongueRef} position={[0, 0.12, 0.08]} rotation={[0.25, 0, 0]} scale={[0.95, 1.2, 0.55]}>
          <capsuleGeometry args={[0.28, 0.45, 6, 10]} />
          <meshStandardMaterial color="#b33046" roughness={0.35} />
        </mesh>
      </group>

      {/* Warm golden satisfied aura once fed a Dream Egg */}
      <mesh ref={glowRef} position={[0, 0.35, 0]} visible={false}>
        <sphereGeometry args={[0.52, 12, 10]} />
        <meshBasicMaterial color="#ffe082" transparent opacity={0.68} />
      </mesh>
    </group>
  );
}

/**
 * Glass Eye X-Ray Beacons (depthTest: false) — lets the player briefly see Eggs,
 * Floor Mouths, and the Wooden Exit Door right through walls!
 */
export function GlassEyeBeacons() {
  const dream = useGameStore((s) => s.dream);
  const groupRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    const active = performance.now() < useGameStore.getState().glassEyeUntil;
    groupRef.current.visible = active;
    if (active) {
      const pulse = 1 + Math.sin(clock.getElapsedTime() * 5) * 0.15;
      groupRef.current.children.forEach((child) => {
        child.scale.setScalar(pulse);
      });
    }
  });

  if (!dream) return null;

  const exitDoor = dream.doors.find((d) => d.id === dream.exitDoorId);

  return (
    <group ref={groupRef} visible={false}>
      {dream.pickups
        .filter((p) => !p.collected && p.itemId === 'egg')
        .map((p) => (
          <mesh key={p.id} position={[p.position.x, p.position.y + 0.6, p.position.z]} renderOrder={999}>
            <octahedronGeometry args={[0.45, 0]} />
            <meshBasicMaterial color="#ffe27a" depthTest={false} transparent opacity={0.85} />
          </mesh>
        ))}
      {dream.mouths
        .filter((m) => !m.fed)
        .map((m) => (
          <mesh key={m.id} position={[m.position.x, 1.0, m.position.z]} renderOrder={999}>
            <torusGeometry args={[0.52, 0.12, 8, 16]} />
            <meshBasicMaterial color="#ff5e73" depthTest={false} transparent opacity={0.82} />
          </mesh>
        ))}
      {exitDoor && (
        <mesh position={[exitDoor.position.x, 2.2, exitDoor.position.z]} renderOrder={999}>
          <boxGeometry args={[0.7, 1.2, 0.7]} />
          <meshBasicMaterial color="#7cf0d8" depthTest={false} transparent opacity={0.8} wireframe />
        </mesh>
      )}
    </group>
  );
}

/**
 * 3D Legged Fish Companion & Distraction Bell Decoy!
 * - Legged Fish: Appears on the floor when activated and waddles on two little legs toward the nearest key/egg with a glowing trail!
 * - Distraction Bell: Rings visibly where thrown to lure entities away!
 */
export function ActiveUtilityProps() {
  const fishRef = useRef<THREE.Group>(null);
  const legLRef = useRef<THREE.Mesh>(null);
  const legRRef = useRef<THREE.Mesh>(null);
  const decoyRef = useRef<THREE.Group>(null);
  const fishPos = useRef(new THREE.Vector3());
  const fishInitRef = useRef(0);

  useFrame(({ camera, clock }, rawDelta) => {
    const dt = Math.min(0.05, rawDelta);
    const s = useGameStore.getState();
    const now = performance.now();
    const t = clock.getElapsedTime();

    // Legged Fish companion (uses store's existing fishGuideTarget & fishGuideUntil)
    if (fishRef.current) {
      const fishActive = now < s.fishGuideUntil && !!s.fishGuideTarget;
      fishRef.current.visible = fishActive;
      if (fishActive && s.fishGuideTarget) {
        if (fishInitRef.current !== s.fishGuideUntil) {
          fishInitRef.current = s.fishGuideUntil;
          fishPos.current.set(camera.position.x, 0.35, camera.position.z);
        }
        const dx = s.fishGuideTarget.x - fishPos.current.x;
        const dz = s.fishGuideTarget.z - fishPos.current.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.6) {
          const step = Math.min(dist, 4.2 * dt);
          fishPos.current.x += (dx / dist) * step;
          fishPos.current.z += (dz / dist) * step;
          fishRef.current.rotation.y = Math.atan2(dx, dz);
        }
        fishRef.current.position.set(fishPos.current.x, 0.36 + Math.abs(Math.sin(t * 11)) * 0.08, fishPos.current.z);
        if (legLRef.current) legLRef.current.rotation.x = Math.sin(t * 11) * 0.65;
        if (legRRef.current) legRRef.current.rotation.x = -Math.sin(t * 11) * 0.65;
      }
    }

    // Distraction Bell decoy
    if (decoyRef.current) {
      const decoyActive = now < s.decoyUntil && !!s.decoyPos;
      decoyRef.current.visible = decoyActive;
      if (decoyActive && s.decoyPos) {
        decoyRef.current.position.set(s.decoyPos.x, 0.32, s.decoyPos.z);
        decoyRef.current.rotation.z = Math.sin(t * 22) * 0.25;
      }
    }
  });

  return (
    <>
      {/* Quirky 3D Legged Fish */}
      <group ref={fishRef} visible={false}>
        <mesh scale={[0.55, 0.72, 1.35]}>
          <sphereGeometry args={[0.26, 10, 10]} />
          <meshStandardMaterial color="#59c9d4" emissive="#2a8c99" emissiveIntensity={0.75} roughness={0.35} />
        </mesh>
        {/* Tail fin */}
        <mesh position={[0, 0.02, -0.36]} rotation={[0, 0, Math.PI / 2]}>
          <coneGeometry args={[0.16, 0.24, 4]} />
          <meshStandardMaterial color="#45a8b8" emissive="#2a8c99" emissiveIntensity={0.6} />
        </mesh>
        {/* Two tiny walking legs */}
        <mesh ref={legLRef} position={[-0.1, -0.22, 0.02]}>
          <capsuleGeometry args={[0.032, 0.18, 4, 6]} />
          <meshStandardMaterial color="#e0a96d" roughness={0.6} />
        </mesh>
        <mesh ref={legRRef} position={[0.1, -0.22, 0.02]}>
          <capsuleGeometry args={[0.032, 0.18, 4, 6]} />
          <meshStandardMaterial color="#e0a96d" roughness={0.6} />
        </mesh>
        {/* Glowing guide ring */}
        <mesh position={[0, -0.3, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.28, 0.42, 16]} />
          <meshBasicMaterial color="#7cf0ff" transparent opacity={0.75} side={THREE.DoubleSide} />
        </mesh>
      </group>

      {/* Ringing Distraction Bell Decoy */}
      <group ref={decoyRef} visible={false}>
        <mesh>
          <coneGeometry args={[0.22, 0.34, 10]} />
          <meshStandardMaterial color="#f0c85a" emissive="#d99a26" emissiveIntensity={0.9} metalness={0.7} roughness={0.25} />
        </mesh>
        <mesh position={[0, -0.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.45, 0.62, 18]} />
          <meshBasicMaterial color="#ffe49e" transparent opacity={0.7} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </>
  );
}
