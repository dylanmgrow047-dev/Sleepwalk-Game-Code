import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CHARM_ORDER, useGameStore } from './store';
import { getModConfig } from './modConfig';
import { RawGlbScene } from './CustomModels';
import { createShopPaintingTexture } from './MeadowScene';
import { BathroomMirror, SimplePlayerGuy } from './ApartmentMirror';
import {
  createBathroomTileTexture,
  createFurnitureWoodTexture,
  createQuiltTexture,
  createRugTexture,
  createWallpaperTexture,
  createWoodPlankTexture,
} from './textures';

/**
 * Generates an animated canvas texture for the Bedroom TV.
 * Channels 0, 1, 2 are always normal late-night NYC broadcasts.
 * Only when the Exit 8 "extra_tv_channel" anomaly is active (or on channel 3)
 * does a single subtle, unsettling channel appear (a quiet empty corridor or your own room).
 */
function useTvTexture(channel: number, hasStrangeChannel: boolean) {
  const { canvas, ctx, texture } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 160;
    const context = c.getContext('2d')!;
    const tex = new THREE.CanvasTexture(c);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.NearestFilter;
    return { canvas: c, ctx: context, texture: tex };
  }, []);

  useEffect(() => {
    return () => texture.dispose();
  }, [texture]);

  const timerRef = useRef(0);

  useFrame((_, delta) => {
    timerRef.current += delta;
    if (timerRef.current < 0.1) return;
    timerRef.current = 0;

    const t = performance.now() * 0.001;
    ctx.fillStyle = '#0c0d12';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const effectiveChannel = hasStrangeChannel ? channel : channel % 3;

    if (effectiveChannel === 0) {
      // Normal Sports broadcast
      ctx.fillStyle = '#1f5c2e';
      ctx.fillRect(0, 40, 256, 120);
      ctx.fillStyle = '#87b5e8';
      ctx.fillRect(0, 0, 256, 40);
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.beginPath();
      ctx.moveTo(128, 40);
      ctx.lineTo(128, 160);
      ctx.stroke();
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#e6d8c5' : '#cc4b37';
        const px = 40 + ((i * 41 + Math.sin(t * 2 + i) * 28) % 180);
        const py = 70 + ((i * 23 + Math.cos(t * 1.5 + i) * 18) % 60);
        ctx.fillRect(px, py, 6, 10);
      }
      ctx.fillStyle = 'rgba(15,20,30,0.85)';
      ctx.fillRect(10, 12, 82, 16);
      ctx.fillStyle = '#f5f0e0';
      ctx.font = 'bold 10px monospace';
      ctx.fillText('NY 14 - 12', 16, 24);
    } else if (effectiveChannel === 1) {
      // Normal Late-night talk show
      ctx.fillStyle = '#1d2238';
      ctx.fillRect(0, 0, 256, 160);
      ctx.fillStyle = '#3b2e4a';
      ctx.fillRect(0, 105, 256, 55);
      ctx.fillStyle = '#d9b589';
      ctx.fillRect(110, 56 + Math.sin(t * 3) * 2, 26, 42);
      ctx.fillStyle = '#f0d5b8';
      ctx.beginPath();
      ctx.arc(123, 46, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,215,130,0.25)';
      ctx.fillRect(18, 22, 64, 52);
    } else if (effectiveChannel === 2) {
      // Normal Weather / nocturnal news
      ctx.fillStyle = '#16243d';
      ctx.fillRect(0, 0, 256, 160);
      ctx.fillStyle = '#2d4b7a';
      ctx.beginPath();
      ctx.arc(150, 74, 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a8c6e8';
      ctx.font = '10px monospace';
      ctx.fillText('NEW YORK  41F  FOG', 16, 144);
    } else {
      // Single subtle Exit 8-style extra channel: quiet grainy security-cam view of an empty sunlit stone arch / your own bedroom
      ctx.fillStyle = '#1a1c22';
      ctx.fillRect(0, 0, 256, 160);
      // Perspective corridor walls
      ctx.fillStyle = '#2e3038';
      ctx.fillRect(68, 26, 120, 108);
      ctx.fillStyle = '#0c0d12';
      ctx.fillRect(104, 48, 48, 86);
      // Subtle static grain
      for (let i = 0; i < 45; i++) {
        const v = 50 + Math.floor(Math.random() * 60);
        ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
        ctx.fillRect(Math.random() * 256, Math.random() * 160, 8, 2);
      }
      ctx.fillStyle = 'rgba(220,220,210,0.65)';
      ctx.font = '9px monospace';
      ctx.fillText('CH 00  APT 14B', 14, 20);
      ctx.fillText('03:12:00', 194, 20);
    }

    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let y = 0; y < 160; y += 4) {
      ctx.fillRect(0, y, 256, 1);
    }

    texture.needsUpdate = true;
  });

  return texture;
}

function createApartmentPaintingTexture(
  variant: 'night_city' | 'monastery' | 'doorway',
  stage: number,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  if (variant === 'night_city') {
    // Stylized quirky midnight NYC skyline with tilted crescent moon
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#18243d');
    grad.addColorStop(1, '#3b4a69');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Glowing cartoon moon
    ctx.fillStyle = '#fae6a7';
    ctx.beginPath();
    ctx.arc(192, 62, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#223150';
    ctx.beginPath();
    ctx.arc(204, 56, 24, 0, Math.PI * 2);
    ctx.fill();

    // Slightly skewed Hello Neighbor-style skyscrapers
    const towers = [
      { x: 14, y: 120, w: 42, h: 136, tilt: -0.05 },
      { x: 64, y: 88, w: 48, h: 168, tilt: 0.04 },
      { x: 120, y: 108, w: 44, h: 148, tilt: -0.03 },
      { x: 172, y: 130, w: 56, h: 126, tilt: 0.06 },
    ];
    for (const tw of towers) {
      ctx.save();
      ctx.translate(tw.x + tw.w / 2, 256);
      ctx.rotate(tw.tilt);
      ctx.fillStyle = '#121826';
      ctx.fillRect(-tw.w / 2, -tw.h, tw.w, tw.h);
      ctx.fillStyle = '#f2cc72';
      for (let wy = -tw.h + 16; wy < -18; wy += 24) {
        for (let wx = -tw.w / 2 + 8; wx < tw.w / 2 - 12; wx += 14) {
          if ((wx * 7 + wy * 3) % 5 !== 0) {
            ctx.fillRect(wx, wy, 7, 11);
          }
        }
      }
      ctx.restore();
    }
  } else if (variant === 'monastery') {
    // Surreal Cloud Monastery painting (shifts crimson & ominous at higher stages!)
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, stage >= 2 ? '#59111a' : '#4a72a6');
    grad.addColorStop(1, stage >= 2 ? '#b53c3c' : '#c9dff5');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Billowing stylized clouds
    ctx.fillStyle = stage >= 2 ? '#8c3b46' : '#f2f6fa';
    for (const [cx, cy, r] of [
      [40, 210, 48],
      [110, 220, 56],
      [190, 208, 52],
      [240, 225, 42],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Floating alabaster monastery spire & arches
    ctx.fillStyle = stage >= 2 ? '#3b1d24' : '#e8e0cf';
    ctx.fillRect(88, 92, 80, 112);
    ctx.beginPath();
    ctx.moveTo(80, 96);
    ctx.lineTo(128, 32);
    ctx.lineTo(176, 96);
    ctx.closePath();
    ctx.fill();

    // Dark arched doorway + golden/crimson eye at stage >= 2
    ctx.fillStyle = '#18141c';
    ctx.beginPath();
    ctx.arc(128, 152, 20, Math.PI, 0);
    ctx.lineTo(148, 204);
    ctx.lineTo(108, 204);
    ctx.closePath();
    ctx.fill();

    if (stage >= 2) {
      ctx.fillStyle = '#ff4d4d';
      ctx.beginPath();
      ctx.arc(128, 146, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#090306';
      ctx.beginPath();
      ctx.arc(128, 146, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Surreal crooked doorway & shadowy visitor painting
    ctx.fillStyle = stage >= 2 ? '#3b1414' : '#2e2720';
    ctx.fillRect(0, 0, 256, 256);

    // Warm ochre/crimson hallway glow
    ctx.fillStyle = stage >= 2 ? '#b83c2c' : '#cfa86b';
    ctx.beginPath();
    ctx.moveTo(76, 44);
    ctx.lineTo(186, 54);
    ctx.lineTo(178, 238);
    ctx.lineTo(68, 238);
    ctx.closePath();
    ctx.fill();

    // Tall quirky shadow figure standing in doorway
    ctx.fillStyle = '#140f12';
    ctx.beginPath();
    ctx.ellipse(128, 168, 26, 68, 0.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(128, 92, 22, 0, Math.PI * 2);
    ctx.fill();

    // Two tiny pale staring dots
    ctx.fillStyle = '#fff3d1';
    ctx.beginPath();
    ctx.arc(120, 90, 3.5, 0, Math.PI * 2);
    ctx.arc(136, 90, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Uniform apartment wall with per-face world-space scaled striped wallpaper so stripes stay
 * identically proportioned across every wide wall face AND every thin doorway end-cap.
 */
function UniformWall({
  position,
  size,
  baseWallpaper,
}: {
  position: [number, number, number];
  size: [number, number, number];
  baseWallpaper: THREE.CanvasTexture;
}) {
  const [w, h, d] = size;

  const { materials, textures } = useMemo(() => {
    const makeTex = (rx: number, ry: number) => {
      const c = baseWallpaper.clone();
      c.wrapS = THREE.RepeatWrapping;
      c.wrapT = THREE.RepeatWrapping;
      c.repeat.set(Math.max(0.1, rx), Math.max(0.1, ry));
      c.needsUpdate = true;
      return c;
    };

    const texX = makeTex(d / 0.72, h / 3.8);
    const texZ = makeTex(w / 0.72, h / 3.8);
    const matX = new THREE.MeshStandardMaterial({ map: texX, roughness: 0.88 });
    const matZ = new THREE.MeshStandardMaterial({ map: texZ, roughness: 0.88 });
    const matCap = new THREE.MeshStandardMaterial({ color: '#d4cbb8', roughness: 0.9 });

    return {
      materials: [matX, matX, matCap, matCap, matZ, matZ],
      textures: [texX, texZ],
    };
  }, [baseWallpaper, w, h, d]);

  useEffect(() => {
    return () => {
      textures.forEach((t) => t.dispose());
      const uniqueMats = new Set(materials);
      uniqueMats.forEach((m) => m.dispose());
    };
  }, [materials, textures]);

  return (
    <mesh position={position} material={materials}>
      <boxGeometry args={size} />
    </mesh>
  );
}

type ApartmentAnomaly =
  | 'none'
  | 'chair_turned'
  | 'crooked_frame'
  | 'stray_mug'
  | 'hall_flicker'
  | 'neighbor_watcher'
  | 'extra_tv_channel'
  | 'monastery_pebble';

/**
 * Real 3D Wall Light Switch plate + animated brass toggle rocker.
 */
function WallLightSwitch({
  position,
  rotationY = 0,
  isOn,
}: {
  position: [number, number, number];
  rotationY?: number;
  isOn: boolean;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Ivory wall switch faceplate */}
      <mesh>
        <boxGeometry args={[0.14, 0.22, 0.025]} />
        <meshStandardMaterial color="#e6dfd0" roughness={0.5} />
      </mesh>
      {/* Brass toggle switch lever — flips up when ON, down when OFF */}
      <mesh position={[0, 0, 0.028]} rotation={[isOn ? -0.45 : 0.45, 0, 0]}>
        <boxGeometry args={[0.032, 0.065, 0.045]} />
        <meshStandardMaterial color="#d4b05c" metalness={0.65} roughness={0.3} />
      </mesh>
      {/* Tiny status indicator dot */}
      <mesh position={[0, -0.07, 0.015]}>
        <sphereGeometry args={[0.01, 6, 6]} />
        <meshBasicMaterial color={isOn ? '#ffd97a' : '#3a3836'} />
      </mesh>
    </group>
  );
}

/**
 * Smoothly animated 3D sliding wooden drawer with recessed hollow interior & brass knob.
 */
function SlidingDrawer({
  position,
  size,
  slideAxis,
  slideDistance = 0.42,
  isOpen,
  color = '#4a382c',
  children,
}: {
  position: [number, number, number];
  size: [number, number, number];
  slideAxis: 'x' | 'z';
  slideDistance?: number;
  isOpen: boolean;
  color?: string;
  children?: React.ReactNode;
}) {
  const ref = useRef<THREE.Group>(null);
  const progressRef = useRef(0);

  useFrame((_, delta) => {
    const target = isOpen ? 1 : 0;
    progressRef.current = THREE.MathUtils.lerp(progressRef.current, target, Math.min(1, delta * 9));
    if (ref.current) {
      ref.current.position.set(
        position[0] + (slideAxis === 'x' ? progressRef.current * slideDistance : 0),
        position[1],
        position[2] + (slideAxis === 'z' ? progressRef.current * slideDistance : 0),
      );
    }
  });

  const [w, h, d] = size;
  const wallT = 0.045;
  const knobPos: [number, number, number] =
    slideAxis === 'z' ? [0, 0, d / 2 + 0.045] : [w / 2 + 0.045, 0, 0];

  return (
    <group ref={ref} position={position}>
      {/* True 5-sided open-top hollow wooden drawer box so you look DOWN inside real depth! */}
      {/* Bottom floor plate */}
      <mesh position={[0, -h / 2 + wallT / 2, 0]}>
        <boxGeometry args={[w, wallT, d]} />
        <meshStandardMaterial color="#2a1e16" roughness={0.9} />
      </mesh>
      {/* Front & Back walls */}
      <mesh position={[0, 0, d / 2 - wallT / 2]}>
        <boxGeometry args={[w, h, wallT]} />
        <meshStandardMaterial color={color} roughness={0.76} />
      </mesh>
      <mesh position={[0, -0.02, -d / 2 + wallT / 2]}>
        <boxGeometry args={[w, h - 0.04, wallT]} />
        <meshStandardMaterial color="#33251b" roughness={0.86} />
      </mesh>
      {/* Left & Right side walls */}
      <mesh position={[-w / 2 + wallT / 2, -0.02, 0]}>
        <boxGeometry args={[wallT, h - 0.04, d]} />
        <meshStandardMaterial color={slideAxis === 'x' ? '#33251b' : '#3a2b20'} roughness={0.84} />
      </mesh>
      <mesh position={[w / 2 - wallT / 2, -0.02, 0]}>
        <boxGeometry args={[wallT, h - 0.04, d]} />
        <meshStandardMaterial color={slideAxis === 'x' ? color : '#3a2b20'} roughness={0.76} />
      </mesh>
      {/* Brass pull knob */}
      <mesh position={knobPos}>
        <sphereGeometry args={[0.048, 8, 8]} />
        <meshStandardMaterial color="#d4aa52" metalness={0.68} roughness={0.28} />
      </mesh>
      {children}
    </group>
  );
}

function NeighborWindowInstances({
  windows,
}: {
  windows: { x: number; y: number; lit: boolean; warm: boolean }[];
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const transform = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);
  const geometry = useMemo(() => new THREE.PlaneGeometry(1.3, 1.6), []);
  const material = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffffff' }), []);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;

    windows.forEach((window, index) => {
      transform.position.set(0, window.y, window.x);
      transform.rotation.set(0, Math.PI / 2, 0);
      transform.updateMatrix();
      mesh.setMatrixAt(index, transform.matrix);
      color.set(window.lit ? (window.warm ? '#d4b47c' : '#8ea6c9') : '#0b0d14');
      mesh.setColorAt(index, color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [windows, transform, color]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, windows.length]}
      position={[5.06, 0, 0]}
    />
  );
}

export function ApartmentScene() {
  const apartmentStage = useGameStore((s) => s.save.apartmentStage);
  const runsAttempted = useGameStore((s) => s.save.runsAttempted);
  const foundApartmentEgg = useGameStore((s) => s.save.foundApartmentEgg);
  const showApartmentEasterEgg =
    !foundApartmentEgg && (runsAttempted === 0 || getModConfig().apartment.alwaysShowKitchenDrawerEgg);
  const ownedCharms = useGameStore((s) => s.save.ownedCharms);
  const equippedCharms = useGameStore((s) => s.save.equippedCharms);
  const tvChannel = useGameStore((s) => s.save.tvChannel);
  const apt = useGameStore((s) => s.apartmentState);
  const closetOpen = ownedCharms.length > 0;
  const anomalySeed = useGameStore((s) => s.apartmentAnomalySeed);
  const flickerLightRef = useRef<THREE.PointLight>(null);
  const ceilingFanRef = useRef<THREE.Group>(null);

  // Exit 8-inspired subtlety: ~55% of visits are completely normal!
  // The other ~45% introduce ONE subtle, uncanny difference so you double-take.
  const activeAnomaly = useMemo<ApartmentAnomaly>(() => {
    const roll = anomalySeed % 100;
    if (roll < 55) return 'none';
    const pool: ApartmentAnomaly[] = [
      'chair_turned',
      'crooked_frame',
      'stray_mug',
      'hall_flicker',
      'neighbor_watcher',
      'extra_tv_channel',
      'monastery_pebble',
    ];
    return pool[Math.floor(anomalySeed / 100) % pool.length];
  }, [anomalySeed]);

  const anomalies = useMemo(() => {
    return {
      chairFacingBed: activeAnomaly === 'chair_turned',
      crookedPainting: activeAnomaly === 'crooked_frame',
      strayMugOnRug: activeAnomaly === 'stray_mug',
      flickeringHallLight: activeAnomaly === 'hall_flicker',
      neighborWindowRow: ((anomalySeed >> 4) % 5) - 2,
      neighborWindowCol: ((anomalySeed >> 5) % 5) - 2,
      hasNeighborWatcher: activeAnomaly === 'neighbor_watcher',
      extraTvChannel: activeAnomaly === 'extra_tv_channel',
      monasteryPebble: activeAnomaly === 'monastery_pebble',
    };
  }, [activeAnomaly, anomalySeed]);

  const tvTexture = useTvTexture(tvChannel, anomalies.extraTvChannel);

  const paintingTextures = useMemo(() => {
    return {
      city: createApartmentPaintingTexture('night_city', apartmentStage),
      monastery: createApartmentPaintingTexture('monastery', apartmentStage),
      doorway: createApartmentPaintingTexture('doorway', apartmentStage),
    };
  }, [apartmentStage]);

  const charmTextures = useMemo(() => {
    const map: Record<string, THREE.CanvasTexture> = {};
    for (const cid of CHARM_ORDER) {
      map[cid] = createShopPaintingTexture(cid);
    }
    return map;
  }, []);

  useEffect(() => {
    return () => {
      Object.values(charmTextures).forEach((t) => t.dispose());
    };
  }, [charmTextures]);

  const surfaceTextures = useMemo(() => {
    return {
      floorWood: createWoodPlankTexture(6, 5),
      furnitureWood: createFurnitureWoodTexture('#593b27', '#331f13'),
      wallpaper: createWallpaperTexture(6, 1),
      rug: createRugTexture(),
      quilt: createQuiltTexture(
        apartmentStage >= 2 ? '#61333d' : '#38506e',
        apartmentStage >= 2 ? '#3b1b22' : '#223347',
      ),
      bathTile: createBathroomTileTexture(4, 4),
    };
  }, [apartmentStage]);

  // True sculpted gently-arched footboard geometry (no sideways semi-circle!)
  const archedFootboardGeo = useMemo(() => {
    const shape = new THREE.Shape();
    const halfW = 1.84;
    shape.moveTo(-halfW, 0);
    shape.lineTo(halfW, 0);
    shape.lineTo(halfW, 0.72);
    shape.quadraticCurveTo(0, 1.02, -halfW, 0.72);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: false });
    geo.translate(0, 0, -0.08);
    geo.rotateY(Math.PI / 2);
    return geo;
  }, []);

  useEffect(() => {
    return () => {
      paintingTextures.city.dispose();
      paintingTextures.monastery.dispose();
      paintingTextures.doorway.dispose();
      Object.values(surfaceTextures).forEach((t) => t.dispose());
      archedFootboardGeo.dispose();
    };
  }, [paintingTextures, surfaceTextures, archedFootboardGeo]);

  useFrame(({ clock }, delta) => {
    if (ceilingFanRef.current) {
      ceilingFanRef.current.rotation.y += delta * 1.1;
    }
    if (!flickerLightRef.current) return;
    if (!apt.light_kitchen) {
      flickerLightRef.current.intensity = 0;
      return;
    }
    if (!anomalies.flickeringHallLight) {
      flickerLightRef.current.intensity = 12;
      return;
    }
    const t = clock.getElapsedTime();
    const dip = Math.sin(t * 17) * Math.sin(t * 4.3) > 0.85 ? 5.5 : 12;
    flickerLightRef.current.intensity = dip;
  });

  // Pre-calculated neighboring skyscraper windows
  const neighborWindows = useMemo(() => {
    const arr: { x: number; y: number; row: number; col: number; lit: boolean; warm: boolean }[] = [];
    for (let row = -6; row <= 8; row++) {
      for (let col = -5; col <= 5; col++) {
        const hash = Math.abs(Math.sin(row * 17.3 + col * 31.7 + (anomalySeed % 17)) * 10000) % 1;
        arr.push({
          x: col * 2.4,
          y: row * 2.6,
          row,
          col,
          lit: hash < 0.24,
          warm: hash < 0.15,
        });
      }
    }
    return arr;
  }, [anomalySeed]);

  return (
    <group>
      {/* Live 1:1 Blender Apartment 14B scene layer (models/scenes/scene_apartment.glb) */}
      {/* Fit the GLB's north/south crown moldings to the apartment's perimeter walls. */}
      <RawGlbScene
        relativePath="models/scenes/scene_apartment.glb"
        position={[0, 0.83, 0]}
        scale={[1.8, 1, 1.6]}
      />

      {/* Night sky outside */}
      <color attach="background" args={['#090c14']} />
      <fog attach="fog" args={['#090c14', 18, 52]} />

      {/* Warm apartment interior lighting — each room has a real visible light fixture! */}
      <ambientLight intensity={0.34} color="#b9c3d8" />

      {/* 1. Bedroom Ceiling Fan + Frosted Glass Dome Light */}
      <group position={[-4.5, 3.8, -0.5]}>
        <mesh position={[0, -0.06, 0]}>
          <cylinderGeometry args={[0.24, 0.28, 0.12, 12]} />
          <meshStandardMaterial color="#3b281c" roughness={0.6} />
        </mesh>
        <mesh position={[0, -0.28, 0]}>
          <cylinderGeometry args={[0.045, 0.045, 0.42, 8]} />
          <meshStandardMaterial color="#b09152" metalness={0.65} roughness={0.35} />
        </mesh>
        {/* Rotating fan hub & 4 wooden blades */}
        <group ref={ceilingFanRef} position={[0, -0.46, 0]}>
          <mesh>
            <cylinderGeometry args={[0.22, 0.2, 0.14, 12]} />
            <meshStandardMaterial color="#8f723e" metalness={0.55} roughness={0.4} />
          </mesh>
          {[0, 1, 2, 3].map((bi) => (
            <group key={bi} rotation={[0, (bi * Math.PI) / 2, 0]}>
              <mesh position={[0.78, 0, 0]} rotation={[0.14, 0, 0]}>
                <boxGeometry args={[1.18, 0.035, 0.26]} />
                <meshStandardMaterial color="#523724" roughness={0.75} />
              </mesh>
            </group>
          ))}
        </group>
        {/* Glowing frosted glass light bowl under fan */}
        <mesh position={[0, -0.62, 0]} scale={[1, 0.68, 1]}>
          <sphereGeometry args={[0.24, 12, 10]} />
          <meshStandardMaterial
            color={apt.light_bedroom ? '#fff3d6' : '#7a756b'}
            emissive="#ffd894"
            emissiveIntensity={apt.light_bedroom ? 1.4 : 0}
            roughness={0.3}
          />
        </mesh>
        <pointLight
          position={[0, -0.82, 0]}
          intensity={apt.light_bedroom ? 14 : 0}
          distance={14}
          color="#ffdba8"
          decay={2}
        />
      </group>

      {/* 2. Kitchen / Hallway Flush Ceiling Light Fixture */}
      <group position={[2.2, 3.74, -3.5]}>
        <mesh>
          <cylinderGeometry args={[0.32, 0.34, 0.08, 12]} />
          <meshStandardMaterial color="#423d38" metalness={0.4} roughness={0.5} />
        </mesh>
        <mesh position={[0, -0.1, 0]} scale={[1, 0.55, 1]}>
          <sphereGeometry args={[0.26, 12, 10]} />
          <meshStandardMaterial
            color={apt.light_kitchen ? '#f5f8ff' : '#72757c'}
            emissive="#d8e6ff"
            emissiveIntensity={apt.light_kitchen ? 1.25 : 0}
            roughness={0.25}
          />
        </mesh>
        <pointLight
          ref={flickerLightRef}
          position={[0, -0.35, 0]}
          intensity={apt.light_kitchen ? 12 : 0}
          distance={13}
          color="#e8f0ff"
          decay={2}
        />
      </group>

      {/* 3. Bathroom Ceiling Dome Light Fixture */}
      <group position={[6.2, 3.74, -5.2]}>
        <mesh>
          <cylinderGeometry args={[0.26, 0.28, 0.08, 12]} />
          <meshStandardMaterial color="#c4ccd4" metalness={0.5} roughness={0.35} />
        </mesh>
        <mesh position={[0, -0.09, 0]} scale={[1, 0.58, 1]}>
          <sphereGeometry args={[0.22, 12, 10]} />
          <meshStandardMaterial
            color={apt.light_bathroom ? '#f2faff' : '#767d84'}
            emissive="#d6f0ff"
            emissiveIntensity={apt.light_bathroom ? 1.3 : 0}
            roughness={0.2}
          />
        </mesh>
        <pointLight
          position={[0, -0.35, 0]}
          intensity={apt.light_bathroom ? 10 : 0}
          distance={10}
          color="#dcf2ff"
          decay={2}
        />
      </group>

      {/* 4. Empty Room Hanging Pendant Bulb Light Fixture */}
      <group position={[6.2, 3.8, 5.2]}>
        <mesh position={[0, -0.35, 0]}>
          <cylinderGeometry args={[0.018, 0.018, 0.7, 6]} />
          <meshStandardMaterial color="#232124" roughness={0.8} />
        </mesh>
        <mesh position={[0, -0.74, 0]}>
          <cylinderGeometry args={[0.06, 0.18, 0.18, 10]} />
          <meshStandardMaterial color="#3b322e" metalness={0.4} roughness={0.6} />
        </mesh>
        <mesh position={[0, -0.84, 0]}>
          <sphereGeometry args={[0.09, 10, 10]} />
          <meshStandardMaterial
            color={apt.light_empty ? (apartmentStage >= 2 ? '#ff9c9c' : '#fff0d6') : '#5e5a54'}
            emissive={apartmentStage >= 2 ? '#d94848' : '#ffd296'}
            emissiveIntensity={apt.light_empty ? 1.35 : 0}
          />
        </mesh>
        <pointLight
          position={[0, -1.0, 0]}
          intensity={apt.light_empty ? (apartmentStage >= 2 ? 9 : 7) : 0}
          distance={11}
          color={apartmentStage >= 2 ? '#d46a6a' : '#ffdfb8'}
          decay={2}
        />
      </group>

      {/* 4 Interactive Wall Light Switches — one right beside every room doorway! */}
      <WallLightSwitch position={[-0.17, 1.38, -2.0]} rotationY={-Math.PI / 2} isOn={apt.light_bedroom} />
      <WallLightSwitch position={[0.17, 1.38, -2.0]} rotationY={Math.PI / 2} isOn={apt.light_kitchen} />
      <WallLightSwitch position={[4.17, 1.38, -3.1]} rotationY={Math.PI / 2} isOn={apt.light_bathroom} />
      <WallLightSwitch position={[3.67, 1.38, 3.1]} rotationY={Math.PI / 2} isOn={apt.light_empty} />

      {/* Apartment Floor & Ceiling */}
      <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[18, 16]} />
        <meshStandardMaterial map={surfaceTextures.floorWood} roughness={0.78} />
      </mesh>
      <mesh position={[0, 3.8, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[18, 16]} />
        <meshStandardMaterial color="#d4cec3" roughness={0.95} />
      </mesh>

      {/* Uniform Striped Wallpaper Outer Walls (North, South split for openable Charm Closet, East, West) */}
      <UniformWall position={[0, 1.9, -8]} size={[18, 3.8, 0.4]} baseWallpaper={surfaceTextures.wallpaper} />
      {closetOpen ? (
        <>
          <UniformWall position={[-4.1, 1.9, 8]} size={[9.8, 3.8, 0.4]} baseWallpaper={surfaceTextures.wallpaper} />
          <UniformWall position={[5.9, 1.9, 8]} size={[6.2, 3.8, 0.4]} baseWallpaper={surfaceTextures.wallpaper} />
          <UniformWall position={[1.8, 3.3, 8]} size={[2.0, 1.0, 0.4]} baseWallpaper={surfaceTextures.wallpaper} />
        </>
      ) : (
        <UniformWall position={[0, 1.9, 8]} size={[18, 3.8, 0.4]} baseWallpaper={surfaceTextures.wallpaper} />
      )}
      <UniformWall position={[9, 1.9, 0]} size={[0.4, 3.8, 16]} baseWallpaper={surfaceTextures.wallpaper} />

      {/* West Wall with large NYC Window — same uniform striped wallpaper */}
      <UniformWall position={[-9, 1.9, -5.5]} size={[0.4, 3.8, 5]} baseWallpaper={surfaceTextures.wallpaper} />
      <UniformWall position={[-9, 1.9, 5.5]} size={[0.4, 3.8, 5]} baseWallpaper={surfaceTextures.wallpaper} />
      <UniformWall position={[-9, 0.45, 0]} size={[0.4, 0.9, 6]} baseWallpaper={surfaceTextures.wallpaper} />
      <UniformWall position={[-9, 3.45, 0]} size={[0.4, 0.7, 6]} baseWallpaper={surfaceTextures.wallpaper} />

      {/* Real 3D Wooden Baseboards covering the ENTIRE apartment perimeter & every interior wall */}
      <group>
        {/* Outer perimeter: North, South, West, East (split cleanly at Front Door) */}
        <mesh position={[0, 0.1, -7.76]}>
          <boxGeometry args={[17.6, 0.2, 0.08]} />
          <meshStandardMaterial color="#422d1f" roughness={0.75} />
        </mesh>
        <mesh position={[0, 0.1, 7.76]}>
          <boxGeometry args={[17.6, 0.2, 0.08]} />
          <meshStandardMaterial color="#422d1f" roughness={0.75} />
        </mesh>
        <mesh position={[-8.76, 0.1, 0]}>
          <boxGeometry args={[0.08, 0.2, 15.6]} />
          <meshStandardMaterial color="#422d1f" roughness={0.75} />
        </mesh>
        <mesh position={[8.76, 0.1, -4.3]}>
          <boxGeometry args={[0.08, 0.2, 7.0]} />
          <meshStandardMaterial color="#422d1f" roughness={0.75} />
        </mesh>
        <mesh position={[8.76, 0.1, 4.3]}>
          <boxGeometry args={[0.08, 0.2, 7.0]} />
          <meshStandardMaterial color="#422d1f" roughness={0.75} />
        </mesh>

        {/* Bedroom / Hallway divider baseboards (both faces + exposed doorway end-caps) */}
        <mesh position={[-0.17, 0.1, -4.7]}>
          <boxGeometry args={[0.06, 0.2, 6.2]} />
          <meshStandardMaterial color="#422d1f" roughness={0.75} />
        </mesh>
        <mesh position={[0.17, 0.1, -4.7]}>
          <boxGeometry args={[0.06, 0.2, 6.2]} />
          <meshStandardMaterial color="#422d1f" roughness={0.75} />
        </mesh>
        <mesh position={[0, 0.1, -1.58]}>
          <boxGeometry args={[0.4, 0.2, 0.06]} />
          <meshStandardMaterial color="#422d1f" roughness={0.75} />
        </mesh>
        <mesh position={[-0.17, 0.1, 4.7]}>
          <boxGeometry args={[0.06, 0.2, 6.2]} />
          <meshStandardMaterial color="#422d1f" roughness={0.75} />
        </mesh>
        <mesh position={[0.17, 0.1, 4.7]}>
          <boxGeometry args={[0.06, 0.2, 6.2]} />
          <meshStandardMaterial color="#422d1f" roughness={0.75} />
        </mesh>
        <mesh position={[0, 0.1, 1.58]}>
          <boxGeometry args={[0.4, 0.2, 0.06]} />
          <meshStandardMaterial color="#422d1f" roughness={0.75} />
        </mesh>

        {/* Bathroom partition baseboards (both faces + exposed doorway end-caps) */}
        <mesh position={[3.83, 0.1, -5.15]}>
          <boxGeometry args={[0.06, 0.2, 5.3]} />
          <meshStandardMaterial color="#422d1f" roughness={0.75} />
        </mesh>
        <mesh position={[4.17, 0.1, -5.15]}>
          <boxGeometry args={[0.06, 0.2, 5.3]} />
          <meshStandardMaterial color="#422d1f" roughness={0.75} />
        </mesh>
        <mesh position={[4, 0.1, -2.48]}>
          <boxGeometry args={[0.4, 0.2, 0.06]} />
          <meshStandardMaterial color="#422d1f" roughness={0.75} />
        </mesh>
        <mesh position={[7.6, 0.1, -2.67]}>
          <boxGeometry args={[2.4, 0.2, 0.06]} />
          <meshStandardMaterial color="#422d1f" roughness={0.75} />
        </mesh>
        <mesh position={[7.6, 0.1, -2.33]}>
          <boxGeometry args={[2.4, 0.2, 0.06]} />
          <meshStandardMaterial color="#422d1f" roughness={0.75} />
        </mesh>
        <mesh position={[6.38, 0.1, -2.5]}>
          <boxGeometry args={[0.06, 0.2, 0.4]} />
          <meshStandardMaterial color="#422d1f" roughness={0.75} />
        </mesh>

        {/* Empty Room partition baseboards (both faces + exposed doorway end-caps) */}
        <mesh position={[3.33, 0.1, 5.15]}>
          <boxGeometry args={[0.06, 0.2, 5.3]} />
          <meshStandardMaterial color="#422d1f" roughness={0.75} />
        </mesh>
        <mesh position={[3.67, 0.1, 5.15]}>
          <boxGeometry args={[0.06, 0.2, 5.3]} />
          <meshStandardMaterial color="#422d1f" roughness={0.75} />
        </mesh>
        <mesh position={[3.5, 0.1, 2.48]}>
          <boxGeometry args={[0.4, 0.2, 0.06]} />
          <meshStandardMaterial color="#422d1f" roughness={0.75} />
        </mesh>
        <mesh position={[7.4, 0.1, 2.33]}>
          <boxGeometry args={[2.8, 0.2, 0.06]} />
          <meshStandardMaterial color="#422d1f" roughness={0.75} />
        </mesh>
        <mesh position={[7.4, 0.1, 2.67]}>
          <boxGeometry args={[2.8, 0.2, 0.06]} />
          <meshStandardMaterial color="#422d1f" roughness={0.75} />
        </mesh>
        <mesh position={[5.98, 0.1, 2.5]}>
          <boxGeometry args={[0.06, 0.2, 0.4]} />
          <meshStandardMaterial color="#422d1f" roughness={0.75} />
        </mesh>
      </group>
      <mesh position={[-8.95, 2.0, 0]}>
        <boxGeometry args={[0.12, 2.2, 0.1]} />
        <meshStandardMaterial color="#2a2d33" metalness={0.4} roughness={0.5} />
      </mesh>
      <mesh position={[-8.95, 2.0, 0]}>
        <boxGeometry args={[0.12, 0.08, 6]} />
        <meshStandardMaterial color="#2a2d33" metalness={0.4} roughness={0.5} />
      </mesh>

      {/* Neighboring High-Rise NYC Building outside West Window */}
      <group position={[-25, -4, 0]}>
        <mesh>
          <boxGeometry args={[10, 48, 28]} />
          <meshStandardMaterial color="#131620" roughness={0.9} />
        </mesh>
        <NeighborWindowInstances windows={neighborWindows} />
        {/* Subtle dark head-and-shoulders silhouette in a randomized opposite lit window */}
        {anomalies.hasNeighborWatcher && (
          <group
            position={[
              5.1,
              anomalies.neighborWindowRow * 2.6 + 2.6,
              anomalies.neighborWindowCol * 2.4,
            ]}
          >
            {/* Ensure the watcher's window is softly lit behind them */}
            <mesh position={[-0.02, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
              <planeGeometry args={[1.3, 1.6]} />
              <meshBasicMaterial color="#d4b47c" />
            </mesh>
            <mesh position={[0.02, -0.22, 0]}>
              <boxGeometry args={[0.06, 0.85, 0.52]} />
              <meshBasicMaterial color="#050508" />
            </mesh>
            <mesh position={[0.02, 0.36, 0]}>
              <sphereGeometry args={[0.2, 8, 8]} />
              <meshBasicMaterial color="#050508" />
            </mesh>
          </group>
        )}
      </group>

      {/* Interior Walls — all matching the exact same uniform striped wallpaper */}
      {/* Bedroom / Hall divider — completely clear doorway z in [-1.6, 1.6]! */}
      <UniformWall position={[0, 1.9, -4.8]} size={[0.3, 3.8, 6.4]} baseWallpaper={surfaceTextures.wallpaper} />
      <UniformWall position={[0, 1.9, 4.8]} size={[0.3, 3.8, 6.4]} baseWallpaper={surfaceTextures.wallpaper} />
      <UniformWall position={[0, 3.3, 0]} size={[0.3, 1.0, 3.2]} baseWallpaper={surfaceTextures.wallpaper} />

      {/* Bathroom walls (NE) */}
      <UniformWall position={[4, 1.9, -5.25]} size={[0.3, 3.8, 5.5]} baseWallpaper={surfaceTextures.wallpaper} />
      <UniformWall position={[7.7, 1.9, -2.5]} size={[2.6, 3.8, 0.3]} baseWallpaper={surfaceTextures.wallpaper} />

      {/* Empty Room walls (SE) */}
      <UniformWall position={[3.5, 1.9, 5.25]} size={[0.3, 3.8, 5.5]} baseWallpaper={surfaceTextures.wallpaper} />
      <UniformWall position={[7.5, 1.9, 2.5]} size={[3.0, 3.8, 0.3]} baseWallpaper={surfaceTextures.wallpaper} />

      {/* === BEDROOM (Hello Neighbor-inspired chunky, slightly quirky stylized furniture) === */}
      {/* Chunky Bed next to window with flared headboard posts, puffy duvet & tilted pillows */}
      <group position={[-6.9, 0, -0.5]}>
        {/* Chunky bed base with woodgrain texture */}
        <mesh position={[0, 0.28, 0]}>
          <boxGeometry args={[3.05, 0.44, 3.65]} />
          <meshStandardMaterial map={surfaceTextures.furnitureWood} roughness={0.72} />
        </mesh>
        {/* Flared cartoon wooden headboard & smaller brass finials */}
        <mesh position={[-1.48, 0.98, 0]} rotation={[0, 0, 0.05]}>
          <boxGeometry args={[0.2, 1.45, 3.72]} />
          <meshStandardMaterial map={surfaceTextures.furnitureWood} color="#c7b5a3" roughness={0.75} />
        </mesh>
        {[-1.72, 1.72].map((pz, i) => (
          <group key={i} position={[-1.5, 1.68, pz]}>
            <mesh>
              <cylinderGeometry args={[0.075, 0.065, 0.24, 8]} />
              <meshStandardMaterial color="#593a25" roughness={0.7} />
            </mesh>
            <mesh position={[0, 0.14, 0]}>
              <sphereGeometry args={[0.088, 10, 10]} />
              <meshStandardMaterial color="#c99b49" metalness={0.45} roughness={0.38} />
            </mesh>
          </group>
        ))}
        {/* True Sculpted Gently-Arched Footboard (clean curved top edge, no sideways semi-circle!) */}
        <group position={[1.48, 0.22, 0]} rotation={[0, 0, -0.04]}>
          <mesh geometry={archedFootboardGeo}>
            <meshStandardMaterial map={surfaceTextures.furnitureWood} color="#c7b5a3" roughness={0.74} />
          </mesh>
          {[-1.74, 1.74].map((pz, i) => (
            <group key={i} position={[0, 0.78, pz]}>
              <mesh>
                <cylinderGeometry args={[0.06, 0.055, 0.16, 8]} />
                <meshStandardMaterial color="#593a25" roughness={0.7} />
              </mesh>
              <mesh position={[0, 0.1, 0]}>
                <sphereGeometry args={[0.07, 10, 10]} />
                <meshStandardMaterial color="#c99b49" metalness={0.45} roughness={0.38} />
              </mesh>
            </group>
          ))}
        </group>
        {/* Plump rounded mattress */}
        <mesh position={[0, 0.64, 0]}>
          <boxGeometry args={[2.76, 0.34, 3.36]} />
          <meshStandardMaterial color="#f0e9da" roughness={0.88} />
        </mesh>
        {/* Quilted stylized duvet with folded blanket collar */}
        <mesh position={[0.2, 0.76, 0.25]}>
          <boxGeometry args={[2.68, 0.28, 2.45]} />
          <meshStandardMaterial map={surfaceTextures.quilt} roughness={0.86} />
        </mesh>
        <mesh position={[-1.12, 0.82, 0.25]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.14, 0.14, 2.48, 10]} />
          <meshStandardMaterial color={apartmentStage >= 2 ? '#78414d' : '#4a6687'} roughness={0.85} />
        </mesh>
        {/* Two soft rectangular bed pillows (boxy core + gentle rounded edge bolsters, slightly askew) */}
        {[
          { z: -0.72, rotY: 0.08, rotZ: -0.1 },
          { z: 0.68, rotY: -0.09, rotZ: -0.08 },
        ].map((p, i) => (
          <group key={i} position={[-0.92, 0.91, p.z]} rotation={[0, p.rotY, p.rotZ]}>
            <mesh>
              <boxGeometry args={[0.64, 0.19, 1.02]} />
              <meshStandardMaterial color="#f7f1e3" roughness={0.84} />
            </mesh>
            <mesh position={[-0.31, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.095, 0.095, 1.0, 8]} />
              <meshStandardMaterial color="#f5eee0" roughness={0.84} />
            </mesh>
            <mesh position={[0.31, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.095, 0.095, 1.0, 8]} />
              <meshStandardMaterial color="#f5eee0" roughness={0.84} />
            </mesh>
          </group>
        ))}
        {/* Quirky tapered nightstand + flush-aligned sliding drawer + toggleable lamp! */}
        <group position={[-0.95, 0, -2.35]}>
          <mesh position={[0, 0.38, 0]} rotation={[0, Math.PI / 4, 0]}>
            <cylinderGeometry args={[0.44, 0.34, 0.68, 4]} />
            <meshStandardMaterial color="#4f3422" roughness={0.75} />
          </mesh>
          <SlidingDrawer
            position={[0.12, 0.42, 0]}
            size={[0.38, 0.24, 0.44]}
            slideAxis="x"
            slideDistance={0.32}
            isOpen={apt.drawer_nightstand}
            color="#422a1b"
          />
          {/* Lamp stem */}
          <mesh position={[0, 0.86, 0]}>
            <cylinderGeometry args={[0.045, 0.085, 0.34, 8]} />
            <meshStandardMaterial color="#b89248" metalness={0.5} roughness={0.4} />
          </mesh>
          {/* Toggleable lampshade + warm pointLight */}
          <mesh position={[0, 1.15, 0]} rotation={[0.06, 0, -0.09]}>
            <cylinderGeometry args={[0.16, 0.32, 0.42, 12]} />
            <meshStandardMaterial
              color={apt.lamp_bedside ? '#ffe4ad' : '#9c8f78'}
              emissive="#f2be66"
              emissiveIntensity={apt.lamp_bedside ? 0.95 : 0}
              roughness={0.6}
            />
          </mesh>
          <pointLight
            position={[0.1, 1.18, 0.1]}
            intensity={apt.lamp_bedside ? 5.5 : 0}
            distance={7.5}
            color="#ffd085"
            decay={2}
          />
        </group>
      </group>

      {/* Stylized Retro CRT TV & Tapered Mid-Century Mantle on NORTH bedroom wall (clear of doorway!) */}
      <group position={[-4.6, 0, -7.25]}>
        {/* Tapered console cabinet */}
        <mesh position={[0, 0.62, 0]}>
          <boxGeometry args={[2.75, 0.82, 0.9]} />
          <meshStandardMaterial color="#4a3121" roughness={0.72} />
        </mesh>
        {/* Splayed cartoon cabinet legs */}
        {[
          [-1.12, -0.32, 0.14],
          [1.12, -0.32, -0.14],
          [-1.12, 0.32, 0.14],
          [1.12, 0.32, -0.14],
        ].map(([lx, lz, rotZ], i) => (
          <mesh key={i} position={[lx, 0.14, lz]} rotation={[0, 0, rotZ]}>
            <cylinderGeometry args={[0.055, 0.032, 0.32, 6]} />
            <meshStandardMaterial color="#2e1d13" roughness={0.75} />
          </mesh>
        ))}
        {/* Sliding TV Console Drawers (Left & Right) */}
        <SlidingDrawer
          position={[-0.65, 0.62, 0.24]}
          size={[1.14, 0.62, 0.5]}
          slideAxis="z"
          slideDistance={0.42}
          isOpen={apt.drawer_tv_left}
          color="#3f281a"
        />
        <SlidingDrawer
          position={[0.65, 0.62, 0.24]}
          size={[1.14, 0.62, 0.5]}
          slideAxis="z"
          slideDistance={0.42}
          isOpen={apt.drawer_tv_right}
          color="#3f281a"
        />
        {/* Overhanging beveled top slab */}
        <mesh position={[0, 1.07, 0]}>
          <boxGeometry args={[3.0, 0.1, 1.02]} />
          <meshStandardMaterial color="#332015" roughness={0.62} />
        </mesh>
        {/* Chunky Retro Cartoon CRT TV Box */}
        <group position={[0, 1.62, 0]}>
          {/* Main woodgrain-trimmed CRT cabinet */}
          <mesh>
            <boxGeometry args={[1.68, 1.04, 0.78]} />
            <meshStandardMaterial color="#2d2629" roughness={0.58} />
          </mesh>
          {/* Chunky dark bezel around screen */}
          <mesh position={[-0.14, 0, 0.38]}>
            <boxGeometry args={[1.28, 0.86, 0.08]} />
            <meshStandardMaterial color="#18191f" roughness={0.45} />
          </mesh>
          {/* Animated TV Screen */}
          <mesh position={[-0.14, 0, 0.43]}>
            <planeGeometry args={[1.16, 0.74]} />
            <meshBasicMaterial map={tvTexture} />
          </mesh>
          {/* Big chunky cartoon tuning dials on the right */}
          {[0.2, -0.05].map((dy, i) => (
            <mesh key={i} position={[0.64, dy, 0.41]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.095, 0.105, 0.08, 10]} />
              <meshStandardMaterial color="#c9c0b2" metalness={0.4} roughness={0.35} />
            </mesh>
          ))}
          {/* Retro rabbit-ear V-antennas with quirky ball tips */}
          <mesh position={[0, 0.54, 0]}>
            <cylinderGeometry args={[0.14, 0.18, 0.08, 8]} />
            <meshStandardMaterial color="#1e1f24" roughness={0.5} />
          </mesh>
          <mesh position={[-0.32, 0.92, 0]} rotation={[0, 0, 0.58]}>
            <cylinderGeometry args={[0.016, 0.022, 0.88, 6]} />
            <meshStandardMaterial color="#b0b8c4" metalness={0.75} roughness={0.25} />
          </mesh>
          <mesh position={[-0.56, 1.29, 0]}>
            <sphereGeometry args={[0.045, 8, 8]} />
            <meshStandardMaterial color="#d4554a" roughness={0.35} />
          </mesh>
          <mesh position={[0.34, 0.94, 0]} rotation={[0, 0, -0.52]}>
            <cylinderGeometry args={[0.016, 0.022, 0.92, 6]} />
            <meshStandardMaterial color="#b0b8c4" metalness={0.75} roughness={0.25} />
          </mesh>
          <mesh position={[0.58, 1.33, 0]}>
            <sphereGeometry args={[0.045, 8, 8]} />
            <meshStandardMaterial color="#d4554a" roughness={0.35} />
          </mesh>
        </group>
      </group>

      {/* Quirky Stylized Wooden Chair — subtly turns toward the bed on some runs! */}
      <group
        position={[-2.2, 0, 5.2]}
        rotation={[0, anomalies.chairFacingBed ? -Math.PI * 0.68 : -Math.PI * 0.15, 0]}
      >
        {/* Thick contoured seat + cushion */}
        <mesh position={[0, 0.5, 0]}>
          <boxGeometry args={[0.78, 0.1, 0.78]} />
          <meshStandardMaterial color="#593c2a" roughness={0.76} />
        </mesh>
        <mesh position={[0, 0.56, 0.02]}>
          <boxGeometry args={[0.64, 0.08, 0.64]} />
          <meshStandardMaterial color="#7a423a" roughness={0.88} />
        </mesh>
        {/* Flared chunky backrest posts + slatted rails */}
        {[-0.32, 0.32].map((bx, i) => (
          <mesh key={i} position={[bx, 1.05, -0.35]} rotation={[-0.08, 0, bx < 0 ? 0.06 : -0.06]}>
            <cylinderGeometry args={[0.045, 0.05, 1.08, 7]} />
            <meshStandardMaterial color="#4a3122" roughness={0.78} />
          </mesh>
        ))}
        <mesh position={[0, 1.48, -0.38]}>
          <boxGeometry args={[0.84, 0.18, 0.09]} />
          <meshStandardMaterial color="#593c2a" roughness={0.76} />
        </mesh>
        <mesh position={[0, 1.05, -0.36]}>
          <boxGeometry args={[0.66, 0.14, 0.07]} />
          <meshStandardMaterial color="#593c2a" roughness={0.76} />
        </mesh>
        {/* Slightly splayed cartoon legs */}
        {[
          [-0.31, -0.31, 0.08, -0.08],
          [0.31, -0.31, -0.08, -0.08],
          [-0.31, 0.31, 0.08, 0.08],
          [0.31, 0.31, -0.08, 0.08],
        ].map(([lx, lz, rz, rx], i) => (
          <mesh key={i} position={[lx, 0.25, lz]} rotation={[rx, 0, rz]}>
            <cylinderGeometry args={[0.045, 0.032, 0.52, 7]} />
            <meshStandardMaterial color="#3d271b" roughness={0.8} />
          </mesh>
        ))}
      </group>

      {/* Quirky Tall Standing Floor Lamp beside the bedroom chair */}
      <group position={[-1.15, 0, 5.75]}>
        <mesh position={[0, 0.05, 0]}>
          <cylinderGeometry args={[0.24, 0.28, 0.1, 12]} />
          <meshStandardMaterial color="#3d2b20" roughness={0.68} />
        </mesh>
        <mesh position={[0, 1.05, 0]} rotation={[0.03, 0, -0.04]}>
          <cylinderGeometry args={[0.032, 0.042, 2.0, 8]} />
          <meshStandardMaterial color="#b8944c" metalness={0.62} roughness={0.35} />
        </mesh>
        <mesh position={[0.04, 2.12, -0.03]} rotation={[-0.08, 0, 0.07]}>
          <cylinderGeometry args={[0.22, 0.38, 0.5, 12]} />
          <meshStandardMaterial
            color={apt.lamp_floor ? '#ffe2b0' : '#968a76'}
            emissive="#f0bc68"
            emissiveIntensity={apt.lamp_floor ? 0.95 : 0}
            roughness={0.65}
          />
        </mesh>
        <pointLight
          position={[0.05, 2.05, -0.05]}
          intensity={apt.lamp_floor ? 6.5 : 0}
          distance={9}
          color="#ffd494"
          decay={2}
        />
      </group>

      {/* Chunky Framed Print on south bedroom wall — sometimes subtly crooked */}
      <group position={[-4.5, 2.05, 7.75]} rotation={[0, Math.PI, anomalies.crookedPainting ? 0.12 : 0]}>
        <mesh>
          <boxGeometry args={[1.56, 1.16, 0.1]} />
          <meshStandardMaterial color="#3a281d" roughness={0.68} />
        </mesh>
        <mesh position={[0, 0, 0.055]}>
          <boxGeometry args={[1.34, 0.94, 0.02]} />
          <meshStandardMaterial color="#e8dfc8" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0, 0.072]}>
          <planeGeometry args={[1.18, 0.78]} />
          <meshStandardMaterial map={paintingTextures.city} roughness={0.82} />
        </mesh>
      </group>

      {/* Patterned Woven Rug in bedroom */}
      <group position={[-3.8, 0.02, -0.5]} rotation={[0, 0.02, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[4.4, 5.0]} />
          <meshStandardMaterial map={surfaceTextures.rug} roughness={0.94} />
        </mesh>
      </group>

      {/* Subtle randomized oddity: chunky ceramic mug with handle OR monastery pebble on the rug */}
      {anomalies.strayMugOnRug && (
        <group position={[-2.9, 0.13, 0.9]} rotation={[0, 0.7, 0]}>
          <mesh>
            <cylinderGeometry args={[0.105, 0.085, 0.23, 12]} />
            <meshStandardMaterial color="#e6dfd0" roughness={0.32} />
          </mesh>
          <mesh position={[0, 0.09, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.085, 10]} />
            <meshStandardMaterial color="#2b1a10" roughness={0.2} />
          </mesh>
          <mesh position={[0.11, 0, 0]}>
            <torusGeometry args={[0.065, 0.022, 7, 12]} />
            <meshStandardMaterial color="#e6dfd0" roughness={0.32} />
          </mesh>
        </group>
      )}
      {anomalies.monasteryPebble && (
        <mesh position={[-4.6, 0.09, -1.6]} rotation={[0.4, 0.9, 0.2]}>
          <dodecahedronGeometry args={[0.12, 0]} />
          <meshStandardMaterial color="#e6dfd2" emissive="#5c4a28" emissiveIntensity={0.3} />
        </mesh>
      )}

      {/* === KITCHEN (North-Center) — Retro chunky Hello Neighbor-style appliances === */}
      <group position={[1.9, 0, -7.0]}>
        {/* Lower cabinets + chunky doors & brass knobs */}
        <mesh position={[0, 0.5, 0]}>
          <boxGeometry args={[3.2, 1.0, 1.2]} />
          <meshStandardMaterial color="#594537" roughness={0.75} />
        </mesh>
        {/* 3 Sliding Kitchen Drawers */}
        <SlidingDrawer
          position={[-1.0, 0.52, 0.36]}
          size={[0.88, 0.68, 0.56]}
          slideAxis="z"
          slideDistance={0.44}
          isOpen={apt.drawer_kitchen_left}
          color="#4a382c"
        />
        <SlidingDrawer
          position={[0, 0.52, 0.36]}
          size={[0.88, 0.68, 0.56]}
          slideAxis="z"
          slideDistance={0.44}
          isOpen={apt.drawer_kitchen_mid}
          color="#4a382c"
        >
          {/* First-visit-only Easter Egg: hidden Dream Egg tucked inside the middle kitchen drawer! */}
          {showApartmentEasterEgg && (
            <group position={[0, -0.06, 0.04]} rotation={[0.35, 0.4, 0.2]}>
              <mesh scale={[0.12, 0.17, 0.12]}>
                <sphereGeometry args={[1, 14, 12]} />
                <meshStandardMaterial color="#fff7e8" emissive="#f5d593" emissiveIntensity={0.85} roughness={0.22} />
              </mesh>
              <mesh rotation={[Math.PI / 2, 0, 0.12]}>
                <torusGeometry args={[0.125, 0.012, 8, 16]} />
                <meshStandardMaterial color="#e0b548" metalness={0.75} roughness={0.25} />
              </mesh>
            </group>
          )}
        </SlidingDrawer>
        <SlidingDrawer
          position={[1.0, 0.52, 0.36]}
          size={[0.88, 0.68, 0.56]}
          slideAxis="z"
          slideDistance={0.44}
          isOpen={apt.drawer_kitchen_right}
          color="#4a382c"
        />
        {/* Thick overhanging countertop */}
        <mesh position={[0, 1.04, 0.03]}>
          <boxGeometry args={[3.32, 0.1, 1.3]} />
          <meshStandardMaterial color="#ded8ce" roughness={0.38} />
        </mesh>
        {/* Chunky retro faucet & sink basin + toggleable running water stream */}
        <mesh position={[0.5, 1.1, 0]}>
          <boxGeometry args={[0.9, 0.04, 0.68]} />
          <meshStandardMaterial color="#8d97a3" metalness={0.6} roughness={0.3} />
        </mesh>
        <mesh position={[0.5, 1.32, -0.34]}>
          <cylinderGeometry args={[0.035, 0.04, 0.42, 8]} />
          <meshStandardMaterial color="#bfc8d4" metalness={0.75} roughness={0.22} />
        </mesh>
        <mesh position={[0.5, 1.5, -0.22]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.032, 0.032, 0.28, 8]} />
          <meshStandardMaterial color="#bfc8d4" metalness={0.75} roughness={0.22} />
        </mesh>
        {apt.faucet_kitchen && (
          <mesh position={[0.5, 1.3, -0.09]}>
            <cylinderGeometry args={[0.018, 0.024, 0.4, 8]} />
            <meshStandardMaterial color="#9cd8ff" emissive="#6cb8f0" emissiveIntensity={0.45} transparent opacity={0.75} />
          </mesh>
        )}
        {/* Hollowed 5-sided Retro Pastel-Steel Fridge — moved clear of kitchen drawers to world [0.68, 1.25, -4.2]! */}
        <group position={[-1.22, 1.25, 2.8]}>
          {/* Hollow cabinet shell: back, top, bottom, north & south walls (open on +X front!) */}
          <mesh position={[-0.44, 0, 0]}>
            <boxGeometry args={[0.08, 2.42, 1.04]} />
            <meshStandardMaterial color="#c2d1d6" roughness={0.35} metalness={0.22} />
          </mesh>
          <mesh position={[0, 1.17, 0]}>
            <boxGeometry args={[0.96, 0.08, 1.04]} />
            <meshStandardMaterial color="#c2d1d6" roughness={0.35} metalness={0.22} />
          </mesh>
          <mesh position={[0, -1.17, 0]}>
            <boxGeometry args={[0.96, 0.08, 1.04]} />
            <meshStandardMaterial color="#c2d1d6" roughness={0.35} metalness={0.22} />
          </mesh>
          <mesh position={[0, 0, -0.48]}>
            <boxGeometry args={[0.96, 2.42, 0.08]} />
            <meshStandardMaterial color="#c2d1d6" roughness={0.35} metalness={0.22} />
          </mesh>
          <mesh position={[0, 0, 0.48]}>
            <boxGeometry args={[0.96, 2.42, 0.08]} />
            <meshStandardMaterial color="#c2d1d6" roughness={0.35} metalness={0.22} />
          </mesh>
          {/* Rounded retro cap */}
          <mesh position={[0, 1.23, 0]} scale={[0.96, 0.25, 1.04]}>
            <cylinderGeometry args={[0.5, 0.54, 0.4, 8]} />
            <meshStandardMaterial color="#b4c5cb" roughness={0.35} metalness={0.22} />
          </mesh>
          {/* Real recessed interior shelves, milk carton, pickle jar & cool interior fridge light */}
          <mesh position={[0, 0.48, 0]}>
            <boxGeometry args={[0.82, 0.06, 0.88]} />
            <meshStandardMaterial color="#eef5f8" roughness={0.3} />
          </mesh>
          <mesh position={[0, -0.1, 0]}>
            <boxGeometry args={[0.8, 0.035, 0.86]} />
            <meshStandardMaterial color="#d8ebf2" transparent opacity={0.75} roughness={0.2} />
          </mesh>
          <mesh position={[0, -0.68, 0]}>
            <boxGeometry args={[0.8, 0.035, 0.86]} />
            <meshStandardMaterial color="#d8ebf2" transparent opacity={0.75} roughness={0.2} />
          </mesh>
          {/* Milk carton & green pickle jar sitting inside on the shelves */}
          <mesh position={[0.05, 0.08, -0.18]}>
            <boxGeometry args={[0.14, 0.3, 0.14]} />
            <meshStandardMaterial color="#f5f1e6" roughness={0.45} />
          </mesh>
          <mesh position={[-0.04, -0.5, 0.18]}>
            <cylinderGeometry args={[0.08, 0.08, 0.26, 10]} />
            <meshStandardMaterial color="#588a4a" roughness={0.25} />
          </mesh>
          {apt.fridge_open && (
            <group position={[0.05, 0.36, 0]}>
              <mesh>
                <sphereGeometry args={[0.07, 8, 8]} />
                <meshBasicMaterial color="#e6f7ff" />
              </mesh>
              <pointLight position={[0.25, -0.15, 0]} intensity={5.5} distance={6} color="#cdeeff" decay={2} />
            </group>
          )}
          {/* Swinging Fridge Door */}
          <group position={[0.48, 0, -0.5]} rotation={[0, apt.fridge_open ? 1.45 : 0, 0]}>
            <group position={[0, 0, 0.5]}>
              <mesh>
                <boxGeometry args={[0.08, 2.34, 1.02]} />
                <meshStandardMaterial color="#c2d1d6" roughness={0.35} metalness={0.22} />
              </mesh>
              <mesh position={[0.05, 0.48, 0]}>
                <boxGeometry args={[0.03, 0.04, 1.0]} />
                <meshStandardMaterial color="#6e7c82" />
              </mesh>
              <mesh position={[0.09, 0.8, 0.32]}>
                <capsuleGeometry args={[0.035, 0.34, 5, 8]} />
                <meshStandardMaterial color="#dce4eb" metalness={0.85} roughness={0.2} />
              </mesh>
              <mesh position={[0.09, 0.05, 0.32]}>
                <capsuleGeometry args={[0.035, 0.52, 5, 8]} />
                <meshStandardMaterial color="#dce4eb" metalness={0.85} roughness={0.2} />
              </mesh>
            </group>
          </group>
        </group>
      </group>

      {/* Openable Paneled Charm Closet opposite kitchen (South-Center, x=1.8, z=7.6) */}
      <group position={[1.8, 0, 7.6]}>
        {/* Left & Right swinging closet doors — swing wide open once you own any Charm! */}
        <group position={[-1.02, 1.35, 0]} rotation={[0, closetOpen ? -1.85 : 0, 0]}>
          <mesh position={[0.51, 0, 0]}>
            <boxGeometry args={[1.02, 2.74, 0.12]} />
            <meshStandardMaterial color="#4f3728" roughness={0.78} />
          </mesh>
          <mesh position={[0.51, 0, -0.07]}>
            <boxGeometry args={[0.74, 2.24, 0.04]} />
            <meshStandardMaterial color="#3d2a1e" roughness={0.82} />
          </mesh>
          <mesh position={[0.88, -0.05, -0.11]}>
            <sphereGeometry args={[0.07, 10, 10]} />
            <meshStandardMaterial color="#d4b05c" metalness={0.7} roughness={0.28} />
          </mesh>
        </group>
        <group position={[1.02, 1.35, 0]} rotation={[0, closetOpen ? 1.85 : 0, 0]}>
          <mesh position={[-0.51, 0, 0]}>
            <boxGeometry args={[1.02, 2.74, 0.12]} />
            <meshStandardMaterial color="#4f3728" roughness={0.78} />
          </mesh>
          <mesh position={[-0.51, 0, -0.07]}>
            <boxGeometry args={[0.74, 2.24, 0.04]} />
            <meshStandardMaterial color="#3d2a1e" roughness={0.82} />
          </mesh>
          <mesh position={[-0.88, -0.05, -0.11]}>
            <sphereGeometry args={[0.07, 10, 10]} />
            <meshStandardMaterial color="#d4b05c" metalness={0.7} roughness={0.28} />
          </mesh>
        </group>

        {/* Walk-In Charm Painting Gallery Room behind the open closet doors! */}
        {closetOpen && (
          <group position={[0, 0, 2.2]}>
            {/* Floor & Ceiling */}
            <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[4.4, 4.0]} />
              <meshStandardMaterial color="#453022" roughness={0.82} />
            </mesh>
            <mesh position={[0, 3.4, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <planeGeometry args={[4.4, 4.0]} />
              <meshStandardMaterial color="#3b291d" roughness={0.9} />
            </mesh>
            {/* Cedar-lined gallery walls */}
            <mesh position={[0, 1.7, 2.0]}>
              <boxGeometry args={[4.4, 3.4, 0.2]} />
              <meshStandardMaterial color="#38251a" roughness={0.86} />
            </mesh>
            <mesh position={[-2.2, 1.7, 0]}>
              <boxGeometry args={[0.2, 3.4, 4.0]} />
              <meshStandardMaterial color="#38251a" roughness={0.86} />
            </mesh>
            <mesh position={[2.2, 1.7, 0]}>
              <boxGeometry args={[0.2, 3.4, 4.0]} />
              <meshStandardMaterial color="#38251a" roughness={0.86} />
            </mesh>
            {/* Warm gallery ceiling light */}
            <mesh position={[0, 3.3, 0]}>
              <sphereGeometry args={[0.16, 10, 8]} />
              <meshStandardMaterial color="#fff0c8" emissive="#f0bc68" emissiveIntensity={1.4} />
            </mesh>
            <pointLight position={[0, 2.9, 0]} intensity={7} distance={7} color="#ffd89e" decay={2} />

            {/* One Framed Painting for EACH owned Charm! Glowing gold border = Equipped! */}
            {ownedCharms.map((cid, idx) => {
              const isEq = equippedCharms.includes(cid);
              // Arrange up to 5 paintings around the 3 gallery walls cleanly
              const slots: { pos: [number, number, number]; rotY: number }[] = [
                { pos: [-1.2, 1.8, 1.84], rotY: Math.PI },
                { pos: [0, 1.8, 1.84], rotY: Math.PI },
                { pos: [1.2, 1.8, 1.84], rotY: Math.PI },
                { pos: [-2.04, 1.8, 0.2], rotY: Math.PI / 2 },
                { pos: [2.04, 1.8, 0.2], rotY: -Math.PI / 2 },
              ];
              const slot = slots[idx % slots.length];
              return (
                <group key={cid} position={slot.pos} rotation={[0, slot.rotY, 0]}>
                  <mesh>
                    <boxGeometry args={[0.96, 1.24, 0.08]} />
                    <meshStandardMaterial
                      color={isEq ? '#f0c859' : '#634d39'}
                      emissive={isEq ? '#c49424' : '#000000'}
                      emissiveIntensity={isEq ? 0.65 : 0}
                      metalness={0.45}
                      roughness={0.4}
                    />
                  </mesh>
                  <mesh position={[0, 0, 0.05]}>
                    <planeGeometry args={[0.78, 1.04]} />
                    <meshStandardMaterial map={charmTextures[cid]} roughness={0.65} />
                  </mesh>
                </group>
              );
            })}
          </group>
        )}
      </group>

      {/* === BATHROOM (North-East) — Full quirky Hello Neighbor-style bathroom! === */}
      <mesh position={[6.5, 0.02, -5.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[4.8, 5.2]} />
        <meshStandardMaterial map={surfaceTextures.bathTile} roughness={0.38} />
      </mesh>
      {/* Cozy woven bathmat beside tub */}
      <mesh position={[6.6, 0.035, -6.2]} rotation={[-Math.PI / 2, 0, 0.04]}>
        <planeGeometry args={[0.95, 1.55]} />
        <meshStandardMaterial color="#4b6b7a" roughness={0.95} />
      </mesh>

      {/* True Hollowed Porcelain Bathtub + Tall Curved Shower + Curtain Rod & Drape */}
      <group position={[8.0, 0, -6.5]}>
        {/* Recessed tub floor + chrome drain grate */}
        <mesh position={[0, 0.14, 0]}>
          <boxGeometry args={[1.44, 0.24, 2.44]} />
          <meshStandardMaterial color="#dce5eb" roughness={0.24} />
        </mesh>
        <mesh position={[0, 0.265, -0.78]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.075, 10]} />
          <meshStandardMaterial color="#8d99a6" metalness={0.75} roughness={0.25} />
        </mesh>
        {/* 4 Hollowed Perimeter Porcelain Tub Walls (West, East, North, South) */}
        <mesh position={[-0.63, 0.55, 0]}>
          <boxGeometry args={[0.18, 0.72, 2.48]} />
          <meshStandardMaterial color="#eff2f4" roughness={0.24} />
        </mesh>
        <mesh position={[0.63, 0.55, 0]}>
          <boxGeometry args={[0.18, 0.72, 2.48]} />
          <meshStandardMaterial color="#eff2f4" roughness={0.24} />
        </mesh>
        <mesh position={[0, 0.55, -1.14]}>
          <boxGeometry args={[1.44, 0.72, 0.2]} />
          <meshStandardMaterial color="#eff2f4" roughness={0.24} />
        </mesh>
        <mesh position={[0, 0.55, 1.14]}>
          <boxGeometry args={[1.44, 0.72, 0.2]} />
          <meshStandardMaterial color="#eff2f4" roughness={0.24} />
        </mesh>
        {/* Tub spout & chunky temperature knobs */}
        <mesh position={[0, 1.05, -1.16]}>
          <cylinderGeometry args={[0.04, 0.05, 0.35, 8]} />
          <meshStandardMaterial color="#c9a555" metalness={0.75} roughness={0.25} />
        </mesh>
        {[-0.22, 0.22].map((kx, i) => (
          <mesh key={i} position={[kx, 1.15, -1.18]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.06, 0.06, 0.08, 8]} />
            <meshStandardMaterial color="#d4b05c" metalness={0.7} roughness={0.28} />
          </mesh>
        ))}
        {/* Tall Chrome Shower Riser Pipe + Curved Neck + Oversized Cartoon Showerhead */}
        <mesh position={[0, 1.9, -1.2]}>
          <cylinderGeometry args={[0.032, 0.035, 1.65, 8]} />
          <meshStandardMaterial color="#cfd7e0" metalness={0.8} roughness={0.22} />
        </mesh>
        <mesh position={[0, 2.66, -1.02]} rotation={[Math.PI / 2.6, 0, 0]}>
          <cylinderGeometry args={[0.028, 0.03, 0.42, 8]} />
          <meshStandardMaterial color="#cfd7e0" metalness={0.8} roughness={0.22} />
        </mesh>
        <mesh position={[0, 2.52, -0.85]} rotation={[0.45, 0, 0]}>
          <coneGeometry args={[0.19, 0.22, 10]} />
          <meshStandardMaterial color="#dce3eb" metalness={0.8} roughness={0.2} />
        </mesh>
        {/* Shower Curtain Rod + Pulled-back Stylized Curtain Folds */}
        <mesh position={[-0.72, 2.55, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.025, 0.025, 2.5, 8]} />
          <meshStandardMaterial color="#cfd7e0" metalness={0.8} roughness={0.22} />
        </mesh>
        {[0.55, 0.78, 0.98, 1.15].map((cz, i) => (
          <mesh key={i} position={[-0.72 + (i % 2 === 0 ? 0.03 : -0.03), 1.48, cz]}>
            <cylinderGeometry args={[0.1, 0.13, 2.1, 8]} />
            <meshStandardMaterial color="#dce6ed" roughness={0.82} />
          </mesh>
        ))}
      </group>

      {/* Chunky Bathroom Sink Vanity + Faucet + Toothbrush Mug + Tilted Framed Mirror (West bathroom wall) */}
      <group position={[4.58, 0, -6.3]}>
        {/* Wooden cabinet base */}
        <mesh position={[0, 0.44, 0]}>
          <boxGeometry args={[0.82, 0.88, 1.65]} />
          <meshStandardMaterial color="#4e5d69" roughness={0.75} />
        </mesh>
        {/* 2 Sliding Bathroom Vanity Drawers */}
        <SlidingDrawer
          position={[0.22, 0.44, -0.38]}
          size={[0.48, 0.62, 0.64]}
          slideAxis="x"
          slideDistance={0.38}
          isOpen={apt.drawer_bath_left}
          color="#3e4b56"
        />
        <SlidingDrawer
          position={[0.22, 0.44, 0.38]}
          size={[0.48, 0.62, 0.64]}
          slideAxis="x"
          slideDistance={0.38}
          isOpen={apt.drawer_bath_right}
          color="#3e4b56"
        />
        {/* Porcelain countertop & sunken oval sink basin */}
        <mesh position={[0.02, 0.91, 0]}>
          <boxGeometry args={[0.9, 0.08, 1.74]} />
          <meshStandardMaterial color="#f0f4f7" roughness={0.25} />
        </mesh>
        <mesh position={[0.06, 0.96, 0]} scale={[1.0, 0.35, 1.35]}>
          <cylinderGeometry args={[0.28, 0.22, 0.12, 12]} />
          <meshStandardMaterial color="#cad7e0" roughness={0.22} />
        </mesh>
        {/* Curved Brass Faucet + toggleable running water stream */}
        <mesh position={[-0.24, 1.12, 0]}>
          <cylinderGeometry args={[0.03, 0.038, 0.34, 8]} />
          <meshStandardMaterial color="#d4b05c" metalness={0.78} roughness={0.24} />
        </mesh>
        <mesh position={[-0.12, 1.26, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.028, 0.028, 0.24, 8]} />
          <meshStandardMaterial color="#d4b05c" metalness={0.78} roughness={0.24} />
        </mesh>
        {apt.faucet_bathroom && (
          <mesh position={[-0.01, 1.11, 0]}>
            <cylinderGeometry args={[0.015, 0.022, 0.3, 8]} />
            <meshStandardMaterial color="#9cd8ff" emissive="#6cb8f0" emissiveIntensity={0.45} transparent opacity={0.78} />
          </mesh>
        )}
        {/* Quirky blue toothbrush cup on vanity */}
        <mesh position={[0.05, 1.04, 0.58]}>
          <cylinderGeometry args={[0.065, 0.055, 0.18, 10]} />
          <meshStandardMaterial color="#5c9ead" roughness={0.35} />
        </mesh>
        <mesh position={[0.04, 1.17, 0.59]} rotation={[0.2, 0, 0.18]}>
          <cylinderGeometry args={[0.012, 0.012, 0.22, 6]} />
          <meshStandardMaterial color="#e06753" roughness={0.4} />
        </mesh>
        {/* Real Planar-Reflection Bathroom Mirror Cabinet (reflects the bathroom & animated SimplePlayerGuy!) */}
        <group position={[-0.36, 1.72, 0]} rotation={[0, Math.PI / 2, 0]}>
          <mesh>
            <boxGeometry args={[1.22, 1.4, 0.1]} />
            <meshStandardMaterial color="#3b4652" roughness={0.68} />
          </mesh>
          <BathroomMirror width={1.06} height={1.24} position={[0, 0, 0.056]} />
        </group>
      </group>

      {/* Reflection-only Animated 3D Player Character (rendered on layer 1 -> visible in bathroom mirror!) */}
      <SimplePlayerGuy />

      {/* Chunky Stylized Toilet + Wall Toilet Paper Roll (North bathroom wall) */}
      <group position={[6.15, 0, -7.35]}>
        {/* Pedestal & rounded bowl */}
        <mesh position={[0, 0.24, 0.1]}>
          <cylinderGeometry args={[0.2, 0.26, 0.48, 10]} />
          <meshStandardMaterial color="#f2f5f7" roughness={0.22} />
        </mesh>
        <mesh position={[0, 0.5, 0.18]} scale={[0.92, 0.65, 1.18]}>
          <sphereGeometry args={[0.3, 12, 10]} />
          <meshStandardMaterial color="#f2f5f7" roughness={0.22} />
        </mesh>
        {/* Chunky toilet lid */}
        <mesh position={[0, 0.64, 0.18]} rotation={[0.06, 0, 0]}>
          <cylinderGeometry args={[0.29, 0.29, 0.06, 12]} />
          <meshStandardMaterial color="#e5ebf0" roughness={0.25} />
        </mesh>
        {/* Tall chunky rear water tank & brass flush lever */}
        <mesh position={[0, 0.85, -0.22]}>
          <boxGeometry args={[0.58, 0.72, 0.34]} />
          <meshStandardMaterial color="#eff3f5" roughness={0.22} />
        </mesh>
        <mesh position={[0, 1.23, -0.22]}>
          <boxGeometry args={[0.64, 0.07, 0.38]} />
          <meshStandardMaterial color="#e4eaef" roughness={0.22} />
        </mesh>
        <mesh position={[0.33, 1.08, -0.18]} rotation={[0, 0, -0.2]}>
          <boxGeometry args={[0.14, 0.04, 0.04]} />
          <meshStandardMaterial color="#d4b05c" metalness={0.75} roughness={0.25} />
        </mesh>
        {/* Toilet paper roll mounted nearby */}
        <mesh position={[-0.68, 0.68, -0.34]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.085, 0.085, 0.16, 10]} />
          <meshStandardMaterial color="#f7f4ed" roughness={0.9} />
        </mesh>
      </group>

      {/* Wall Towel Bar with Hanging Towel (South bathroom wall) */}
      <group position={[7.6, 1.45, -2.72]}>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.022, 0.022, 0.85, 8]} />
          <meshStandardMaterial color="#cfd7e0" metalness={0.78} roughness={0.25} />
        </mesh>
        <mesh position={[0, -0.26, -0.02]}>
          <boxGeometry args={[0.56, 0.54, 0.08]} />
          <meshStandardMaterial color="#c9795b" roughness={0.92} />
        </mesh>
      </group>

      {/* === EMPTY ROOM (South-East, beside entrance) === */}
      <group position={[7.8, 0.78, 6.8]} rotation={[0, -Math.PI * 0.75, -0.14]}>
        <mesh>
          <boxGeometry args={[1.38, 1.58, 0.1]} />
          <meshStandardMaterial color="#38251a" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0, 0.06]}>
          <planeGeometry args={[1.18, 1.38]} />
          <meshStandardMaterial
            map={paintingTextures.monastery}
            emissive={apartmentStage >= 2 ? '#4d1414' : '#182436'}
            emissiveIntensity={0.25}
          />
        </mesh>
      </group>
      <group position={[6.5, 0.68, 7.5]} rotation={[-0.12, Math.PI, 0.04]}>
        <mesh>
          <boxGeometry args={[1.18, 1.32, 0.1]} />
          <meshStandardMaterial color="#38251a" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0, 0.06]}>
          <planeGeometry args={[0.98, 1.12]} />
          <meshStandardMaterial
            map={paintingTextures.doorway}
            emissive={apartmentStage >= 2 ? '#3d1010' : '#211a12'}
            emissiveIntensity={0.25}
          />
        </mesh>
      </group>

      {/* Stylized Paneled Empty Room Closet Door */}
      <group position={[4.8, 1.35, 7.65]}>
        <mesh>
          <boxGeometry args={[1.55, 2.74, 0.26]} />
          <meshStandardMaterial color="#4a3528" roughness={0.82} />
        </mesh>
        <mesh position={[0, 0.55, -0.14]}>
          <boxGeometry args={[1.1, 0.92, 0.05]} />
          <meshStandardMaterial color="#3b291e" roughness={0.85} />
        </mesh>
        <mesh position={[0, -0.58, -0.14]}>
          <boxGeometry args={[1.1, 0.92, 0.05]} />
          <meshStandardMaterial color="#3b291e" roughness={0.85} />
        </mesh>
        <mesh position={[0.48, -0.04, -0.2]}>
          <sphereGeometry args={[0.075, 10, 10]} />
          <meshStandardMaterial color="#d4b05c" metalness={0.7} roughness={0.28} />
        </mesh>
      </group>

      {apartmentStage >= 2 && (
        <group position={[8.65, 1.5, 5.0]}>
          <mesh>
            <boxGeometry args={[0.18, 2.68, 1.38]} />
            <meshStandardMaterial
              color="#3d1812"
              emissive="#6e1a1a"
              emissiveIntensity={0.42}
              roughness={0.86}
            />
          </mesh>
          <mesh position={[-0.12, -0.05, 0.45]}>
            <sphereGeometry args={[0.09, 10, 10]} />
            <meshStandardMaterial color="#e0b254" emissive="#8c5a14" emissiveIntensity={0.4} metalness={0.7} roughness={0.28} />
          </mesh>
        </group>
      )}

      {/* Stylized Apartment Entrance Door (East Wall) with trim & oversized brass doorknob */}
      <group position={[8.75, 1.32, 0]}>
        <mesh>
          <boxGeometry args={[0.18, 2.68, 1.38]} />
          <meshStandardMaterial color="#473022" roughness={0.78} />
        </mesh>
        <mesh position={[-0.1, 0.55, 0]}>
          <boxGeometry args={[0.05, 0.92, 0.96]} />
          <meshStandardMaterial color="#38251a" roughness={0.8} />
        </mesh>
        <mesh position={[-0.1, -0.58, 0]}>
          <boxGeometry args={[0.05, 0.92, 0.96]} />
          <meshStandardMaterial color="#38251a" roughness={0.8} />
        </mesh>
        <mesh position={[-0.16, -0.04, 0.45]}>
          <sphereGeometry args={[0.085, 10, 10]} />
          <meshStandardMaterial color="#d9b259" metalness={0.72} roughness={0.28} />
        </mesh>
      </group>
    </group>
  );
}
