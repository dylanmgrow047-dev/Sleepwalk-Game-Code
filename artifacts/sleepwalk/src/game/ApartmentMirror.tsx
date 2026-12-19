import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { playerLiveState } from './PlayerController';

const MIRROR_LAYER = 1;

/**
 * Real planar-reflection Bathroom Mirror powered by Three.js Reflector.
 * Enables MIRROR_LAYER (layer 1) on the reflection camera so the player's
 * 3D avatar (SimplePlayerGuy) is visible in the mirror while staying completely
 * invisible to the first-person camera!
 */
export function BathroomMirror({
  width = 1.04,
  height = 1.24,
  position = [0, 0, 0.055],
}: {
  width?: number;
  height?: number;
  position?: [number, number, number];
}) {
  const reflector = useMemo(() => {
    const geo = new THREE.PlaneGeometry(width, height);
    const r = new Reflector(geo, {
      color: 0xcbd8e2,
      textureWidth: 512,
      textureHeight: 512,
      clipBias: 0.003,
    });

    // Enable layer 1 on the virtual reflection camera so SimplePlayerGuy renders in the mirror!
    const origGetCam = r.getReflectionCamera.bind(r);
    r.getReflectionCamera = (camera: THREE.Camera) => {
      const refCam = origGetCam(camera);
      refCam.layers.enable(MIRROR_LAYER);
      return refCam;
    };

    // Performance guard: only render the mirror pass when the player is near/in the bathroom
    const origBeforeRender = r.onBeforeRender.bind(r);
    const mirrorWorldPos = new THREE.Vector3();
    r.onBeforeRender = function (renderer, scene, camera, geometry, material, group) {
      r.getWorldPosition(mirrorWorldPos);
      const dx = camera.position.x - mirrorWorldPos.x;
      const dz = camera.position.z - mirrorWorldPos.z;
      if (dx * dx + dz * dz > 72) return;
      origBeforeRender(renderer, scene, camera, geometry, material, group);
    };

    return r;
  }, [width, height]);

  useEffect(() => {
    return () => {
      reflector.geometry.dispose();
      reflector.dispose();
    };
  }, [reflector]);

  return <primitive object={reflector} position={position} />;
}

/**
 * Simple stylized 3D player character rendered ONLY on MIRROR_LAYER (layer 1).
 * Tracks the player's exact live world position, yaw, pitch, crouch, jump,
 * idle breathing, and walk/sprint limb animations for the apartment bathroom mirror.
 */
export function SimplePlayerGuy() {
  const rootRef = useRef<THREE.Group>(null);
  const hipsRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const crouchBlendRef = useRef(0);

  // Assign every mesh strictly to MIRROR_LAYER so the FPS camera never sees its own body
  useEffect(() => {
    if (!rootRef.current) return;
    rootRef.current.traverse((obj) => {
      obj.layers.set(MIRROR_LAYER);
    });
  }, []);

  useFrame(({ clock }, rawDelta) => {
    if (!rootRef.current) return;
    const dt = Math.min(0.05, rawDelta);
    const t = clock.getElapsedTime();

    const { x, y, z, yaw, pitch, speed, isCrouching, isSprinting, grounded, walkPhase } = playerLiveState;

    // Position at exact player feet & face the direction the player looks (yaw = 0 faces -Z)
    rootRef.current.position.set(x, y, z);
    rootRef.current.rotation.y = yaw;

    // Smooth crouch blend
    crouchBlendRef.current = THREE.MathUtils.lerp(
      crouchBlendRef.current,
      isCrouching ? 1 : 0,
      Math.min(1, dt * 11),
    );
    const crouch = crouchBlendRef.current;

    // Stride amplitude scales smoothly with movement speed
    const amp = Math.min(1.25, speed);
    const stride = Math.sin(walkPhase);
    const strideBounce = Math.abs(Math.cos(walkPhase)) * 0.045 * Math.min(1, amp);
    const breath = Math.sin(t * 2.1) * 0.012;

    if (hipsRef.current) {
      const baseHipsY = 0.86 - crouch * 0.42 + strideBounce + (grounded ? 0 : 0.06);
      hipsRef.current.position.y = baseHipsY;
    }

    if (torsoRef.current) {
      // Gentle idle breathing + forward lean when sprinting or crouching
      const leanX = -(crouch * 0.24 + (isSprinting && amp > 0.2 ? 0.14 : 0));
      torsoRef.current.rotation.x = THREE.MathUtils.lerp(torsoRef.current.rotation.x, leanX, dt * 10);
      torsoRef.current.position.y = breath;
      // Subtle counter-twist while walking
      torsoRef.current.rotation.y = stride * 0.08 * amp;
    }

    if (headRef.current) {
      // Look up & down smoothly with camera pitch + slight idle micro-tilt
      const targetHeadPitch = THREE.MathUtils.clamp(pitch * 0.72, -0.55, 0.55);
      headRef.current.rotation.x = THREE.MathUtils.lerp(headRef.current.rotation.x, targetHeadPitch, dt * 14);
      headRef.current.rotation.z = Math.sin(t * 1.1) * 0.025 * (1 - Math.min(1, amp));
    }

    // Opposite-phase arm & leg swings (with jump tuck & idle sway!)
    const armSwing = grounded ? stride * 0.55 * amp : -0.35;
    const legSwing = grounded ? stride * 0.62 * amp : 0.28;
    const idleArmSway = Math.sin(t * 1.6) * 0.04 * (1 - Math.min(1, amp));

    if (leftArmRef.current) {
      leftArmRef.current.rotation.x = -armSwing + idleArmSway;
      leftArmRef.current.rotation.z = 0.09 + crouch * 0.08;
    }
    if (rightArmRef.current) {
      rightArmRef.current.rotation.x = armSwing - idleArmSway;
      rightArmRef.current.rotation.z = -0.09 - crouch * 0.08;
    }
    if (leftLegRef.current) {
      leftLegRef.current.rotation.x = legSwing + crouch * 0.45;
    }
    if (rightLegRef.current) {
      rightLegRef.current.rotation.x = -legSwing + crouch * 0.45;
    }
  });

  // Character faces -Z locally (matching Three.js camera forward at yaw = 0!)
  return (
    <group ref={rootRef}>
      <group ref={hipsRef} position={[0, 0.86, 0]}>
        {/* Pelvis / Waistband */}
        <mesh position={[0, 0.02, 0]}>
          <boxGeometry args={[0.34, 0.14, 0.22]} />
          <meshStandardMaterial color="#2a3140" roughness={0.85} />
        </mesh>

        {/* Left & Right Articulated Legs */}
        <group ref={leftLegRef} position={[-0.1, -0.04, 0]}>
          <mesh position={[0, -0.38, 0]}>
            <capsuleGeometry args={[0.075, 0.56, 6, 8]} />
            <meshStandardMaterial color="#262c38" roughness={0.88} />
          </mesh>
          {/* Slipper / Foot pointing -Z */}
          <mesh position={[0, -0.76, -0.05]}>
            <boxGeometry args={[0.13, 0.09, 0.24]} />
            <meshStandardMaterial color="#3c2f29" roughness={0.85} />
          </mesh>
        </group>

        <group ref={rightLegRef} position={[0.1, -0.04, 0]}>
          <mesh position={[0, -0.38, 0]}>
            <capsuleGeometry args={[0.075, 0.56, 6, 8]} />
            <meshStandardMaterial color="#262c38" roughness={0.88} />
          </mesh>
          <mesh position={[0, -0.76, -0.05]}>
            <boxGeometry args={[0.13, 0.09, 0.24]} />
            <meshStandardMaterial color="#3c2f29" roughness={0.85} />
          </mesh>
        </group>

        {/* Upper Torso + Arms + Head */}
        <group ref={torsoRef}>
          {/* Cozy late-night slate-blue crewneck sweater */}
          <mesh position={[0, 0.34, 0]}>
            <boxGeometry args={[0.42, 0.54, 0.24]} />
            <meshStandardMaterial color="#3c4d63" roughness={0.86} />
          </mesh>
          {/* Soft collar trim */}
          <mesh position={[0, 0.62, 0]}>
            <cylinderGeometry args={[0.09, 0.11, 0.07, 10]} />
            <meshStandardMaterial color="#50637c" roughness={0.85} />
          </mesh>
          {/* Neck */}
          <mesh position={[0, 0.68, 0]}>
            <cylinderGeometry args={[0.065, 0.075, 0.1, 10]} />
            <meshStandardMaterial color="#e0b89a" roughness={0.72} />
          </mesh>

          {/* Left Arm */}
          <group ref={leftArmRef} position={[-0.27, 0.54, 0]}>
            <mesh position={[0, -0.24, 0]}>
              <capsuleGeometry args={[0.062, 0.4, 6, 8]} />
              <meshStandardMaterial color="#36465b" roughness={0.86} />
            </mesh>
            {/* Hand */}
            <mesh position={[0, -0.5, 0]}>
              <sphereGeometry args={[0.058, 8, 8]} />
              <meshStandardMaterial color="#e0b89a" roughness={0.72} />
            </mesh>
          </group>

          {/* Right Arm */}
          <group ref={rightArmRef} position={[0.27, 0.54, 0]}>
            <mesh position={[0, -0.24, 0]}>
              <capsuleGeometry args={[0.062, 0.4, 6, 8]} />
              <meshStandardMaterial color="#36465b" roughness={0.86} />
            </mesh>
            <mesh position={[0, -0.5, 0]}>
              <sphereGeometry args={[0.058, 8, 8]} />
              <meshStandardMaterial color="#e0b89a" roughness={0.72} />
            </mesh>
          </group>

          {/* Articulated Head (tracks camera pitch!) — Face is on -Z side */}
          <group ref={headRef} position={[0, 0.84, 0]}>
            {/* Head */}
            <mesh scale={[0.92, 1.05, 0.96]}>
              <sphereGeometry args={[0.165, 14, 12]} />
              <meshStandardMaterial color="#e4bda0" roughness={0.7} />
            </mesh>
            {/* Simple messy dark-brown hair cap + bangs */}
            <mesh position={[0, 0.055, 0.02]} scale={[0.98, 0.82, 1.02]}>
              <sphereGeometry args={[0.168, 12, 10]} />
              <meshStandardMaterial color="#2d2018" roughness={0.92} />
            </mesh>
            <mesh position={[0, 0.125, -0.075]} rotation={[0.28, 0, 0]}>
              <boxGeometry args={[0.23, 0.075, 0.12]} />
              <meshStandardMaterial color="#2d2018" roughness={0.92} />
            </mesh>
            {/* Ears */}
            <mesh position={[-0.155, -0.01, 0]}>
              <sphereGeometry args={[0.035, 8, 6]} />
              <meshStandardMaterial color="#daa989" roughness={0.75} />
            </mesh>
            <mesh position={[0.155, -0.01, 0]}>
              <sphereGeometry args={[0.035, 8, 6]} />
              <meshStandardMaterial color="#daa989" roughness={0.75} />
            </mesh>
            {/* Eyes (slightly tired 3:12 AM look) */}
            <mesh position={[-0.058, 0.015, -0.148]}>
              <sphereGeometry args={[0.022, 8, 8]} />
              <meshStandardMaterial color="#f5f3ee" roughness={0.3} />
            </mesh>
            <mesh position={[0.058, 0.015, -0.148]}>
              <sphereGeometry args={[0.022, 8, 8]} />
              <meshStandardMaterial color="#f5f3ee" roughness={0.3} />
            </mesh>
            <mesh position={[-0.058, 0.015, -0.166]}>
              <sphereGeometry args={[0.011, 8, 8]} />
              <meshBasicMaterial color="#18151a" />
            </mesh>
            <mesh position={[0.058, 0.015, -0.166]}>
              <sphereGeometry args={[0.011, 8, 8]} />
              <meshBasicMaterial color="#18151a" />
            </mesh>
            {/* Eyebrows */}
            <mesh position={[-0.058, 0.052, -0.152]} rotation={[0, 0, 0.06]}>
              <boxGeometry args={[0.055, 0.014, 0.015]} />
              <meshStandardMaterial color="#2a1d15" roughness={0.9} />
            </mesh>
            <mesh position={[0.058, 0.052, -0.152]} rotation={[0, 0, -0.06]}>
              <boxGeometry args={[0.055, 0.014, 0.015]} />
              <meshStandardMaterial color="#2a1d15" roughness={0.9} />
            </mesh>
            {/* Simple Nose */}
            <mesh position={[0, -0.02, -0.162]} rotation={[-0.2, 0, 0]}>
              <coneGeometry args={[0.02, 0.048, 6]} />
              <meshStandardMaterial color="#d8a888" roughness={0.75} />
            </mesh>
            {/* Subtle Mouth */}
            <mesh position={[0, -0.072, -0.15]}>
              <boxGeometry args={[0.056, 0.012, 0.014]} />
              <meshStandardMaterial color="#9e675c" roughness={0.8} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}
