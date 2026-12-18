import { useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { DreamRoom } from './types';

export interface CastleMaterials {
  ashlarWall: THREE.MeshStandardMaterial;
  carvedTrim: THREE.MeshStandardMaterial;
  flagstoneFloor: THREE.MeshStandardMaterial;
  floorAccent: THREE.MeshStandardMaterial;
  vaultStone: THREE.MeshStandardMaterial;
  darkBasalt: THREE.MeshStandardMaterial;
  wroughtIron: THREE.MeshStandardMaterial;
  oakWood: THREE.MeshStandardMaterial;
  bookcaseFront: THREE.MeshStandardMaterial;
  parchment: THREE.MeshStandardMaterial;
  crimsonTapestry: THREE.MeshStandardMaterial;
  lancetGlass: THREE.MeshStandardMaterial;
  gildedBronze: THREE.MeshStandardMaterial;
  flameGlow: THREE.MeshBasicMaterial;
  cloud: THREE.MeshStandardMaterial;
  distantTower: THREE.MeshStandardMaterial;
  horrorEyeWhite: THREE.MeshBasicMaterial;
  horrorArm: THREE.MeshStandardMaterial;
  textures: THREE.CanvasTexture[];
}

/**
 * Generates deeply detailed, Dark Souls / Bloodborne gothic castle masonry textures.
 */
function makeAshlarTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Deep recessed dark mortar base
  ctx.fillStyle = '#242026';
  ctx.fillRect(0, 0, 512, 512);

  const rows = 10;
  const rowH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const cols = r % 2 === 0 ? 5 : 4;
    const offset = r % 2 === 0 ? 0 : 48;
    const colW = 512 / cols;
    for (let col = -1; col <= cols; col++) {
      const seed = (r * 37 + col * 19 + 11) % 100;
      const x = col * colW + offset + 3;
      const y = r * rowH + 3;
      const w = colW - 6;
      const h = rowH - 6;

      // Subtle weathered warm-grey gothic limestone variation
      const base = 78 + (seed % 26);
      const warm = 4 + (seed % 7);
      const damp = r >= 7 ? -14 : 0; // damp moss darkening near floor
      ctx.fillStyle = `rgb(${base + warm + damp}, ${base + damp}, ${base - 4 + damp})`;
      ctx.fillRect(x, y, w, h);

      // Top highlight bevel
      ctx.fillStyle = 'rgba(235, 224, 206, 0.14)';
      ctx.fillRect(x, y, w, 3);
      // Bottom shadow bevel
      ctx.fillStyle = 'rgba(12, 10, 16, 0.34)';
      ctx.fillRect(x, y + h - 4, w, 4);

      // Chiseled stone grain speckles
      ctx.fillStyle = 'rgba(22, 18, 24, 0.18)';
      for (let g = 0; g < 6; g++) {
        const gx = x + ((seed * (g + 3) * 13) % Math.max(8, Math.floor(w - 6)));
        const gy = y + ((seed * (g + 5) * 7) % Math.max(6, Math.floor(h - 6)));
        ctx.fillRect(gx, gy, 5, 2);
      }
    }
  }

  // Subtle vertical water/moss weathering streaks from top cornice
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, 'rgba(18, 16, 22, 0.25)');
  grad.addColorStop(0.5, 'rgba(0, 0, 0, 0)');
  grad.addColorStop(1, 'rgba(14, 16, 14, 0.38)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 1);
  return tex;
}

function makeBookshelfTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Dark oak shelf interior shadow
  ctx.fillStyle = '#1c120d';
  ctx.fillRect(0, 0, 256, 256);

  const spineColors = ['#6e2228', '#273a59', '#2b4a34', '#7a5828', '#4d3048', '#5c3926', '#8a6f45'];
  const shelves = 4;
  const sh = 256 / shelves;

  for (let s = 0; s < shelves; s++) {
    const yBottom = (s + 1) * sh - 8;
    // Draw tightly packed vertical leather-bound books
    let x = 6;
    let idx = s * 17;
    while (x < 244) {
      const bw = 10 + ((idx * 13) % 10);
      const bh = sh * (0.62 + ((idx * 7) % 24) / 100);
      ctx.fillStyle = spineColors[idx % spineColors.length];
      ctx.fillRect(x, yBottom - bh, bw - 2, bh);
      // Gold spine bands
      ctx.fillStyle = 'rgba(218, 184, 108, 0.55)';
      ctx.fillRect(x + 1, yBottom - bh + 5, bw - 4, 2);
      ctx.fillRect(x + 1, yBottom - 8, bw - 4, 2);
      x += bw;
      idx++;
    }
    // Thick oak shelf plank
    ctx.fillStyle = '#4a3222';
    ctx.fillRect(0, yBottom, 256, 8);
    ctx.fillStyle = '#684933';
    ctx.fillRect(0, yBottom, 256, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 1);
  return tex;
}

/**
 * Cached world-space UV-tiled BoxGeometry: guarantees 1:1 real-world texture density
 * across EVERY mesh size (never stretches or squishes a texture across different dimensions!).
 */
const tiledBoxCache = new Map<string, THREE.BoxGeometry>();

function getWorldTiledBoxGeometry(w: number, h: number, d: number, tileSize = 4): THREE.BoxGeometry {
  const rw = Math.round(w * 20) / 20;
  const rh = Math.round(h * 20) / 20;
  const rd = Math.round(d * 20) / 20;
  const key = `${rw}_${rh}_${rd}_${tileSize}`;
  const cached = tiledBoxCache.get(key);
  if (cached) return cached;

  const geo = new THREE.BoxGeometry(rw, rh, rd);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  // Three.js BoxGeometry face order: +X(0..3), -X(4..7), +Y(8..11), -Y(12..15), +Z(16..19), -Z(20..23)
  const faceScales: [number, number][] = [
    [rd / tileSize, rh / tileSize], // +X
    [rd / tileSize, rh / tileSize], // -X
    [rw / tileSize, rd / tileSize], // +Y
    [rw / tileSize, rd / tileSize], // -Y
    [rw / tileSize, rh / tileSize], // +Z
    [rw / tileSize, rh / tileSize], // -Z
  ];
  for (let f = 0; f < 6; f++) {
    const [su, sv] = faceScales[f];
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
    }
  }
  uv.needsUpdate = true;
  tiledBoxCache.set(key, geo);
  return geo;
}

function TiledBox({
  position,
  rotation,
  size,
  tileSize = 4,
  material,
}: {
  position?: [number, number, number];
  rotation?: [number, number, number];
  size: [number, number, number];
  tileSize?: number;
  material: THREE.Material;
}) {
  const geo = getWorldTiledBoxGeometry(size[0], size[1], size[2], tileSize);
  return <mesh position={position} rotation={rotation} geometry={geo} material={material} />;
}

function makeFlagstoneTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#1b181f';
  ctx.fillRect(0, 0, 512, 512);

  const grid = 6;
  const step = 512 / grid;
  for (let gx = 0; gx < grid; gx++) {
    for (let gy = 0; gy < grid; gy++) {
      const seed = (gx * 29 + gy * 43 + 7) % 100;
      const v = 56 + (seed % 20);
      ctx.fillStyle = `rgb(${v + 4}, ${v + 1}, ${v + 6})`;
      ctx.fillRect(gx * step + 4, gy * step + 4, step - 8, step - 8);

      // Subtle worn stone center sheen
      ctx.fillStyle = 'rgba(218, 206, 188, 0.08)';
      ctx.fillRect(gx * step + 8, gy * step + 8, step - 16, 4);

      // Hairline stone crack on some slabs
      if (seed % 4 === 0) {
        ctx.strokeStyle = 'rgba(12, 10, 15, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(gx * step + 12, gy * step + 14);
        ctx.lineTo(gx * step + step * 0.55, gy * step + step * 0.48);
        ctx.lineTo(gx * step + step - 14, gy * step + step - 18);
        ctx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 1);
  return tex;
}

function makeLancetGlassTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#3e4c7a');
  grad.addColorStop(0.45, '#7e688c');
  grad.addColorStop(0.8, '#d99e66');
  grad.addColorStop(1, '#f2ca88');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);

  // Gothic rose tracery & diamond lead muntins
  ctx.strokeStyle = '#1b1620';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(64, 58, 34, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 3;
  for (let y = 96; y < 256; y += 28) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(128, y);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(64, 24);
  ctx.lineTo(64, 256);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  return tex;
}

export function createCastleMaterials(): CastleMaterials {
  const ashlarTex = makeAshlarTexture();
  const flagstoneTex = makeFlagstoneTexture();
  const lancetTex = makeLancetGlassTexture();
  const bookshelfTex = makeBookshelfTexture();

  return {
    ashlarWall: new THREE.MeshStandardMaterial({
      map: ashlarTex,
      color: '#b8b0a4',
      roughness: 0.9,
      metalness: 0.05,
    }),
    carvedTrim: new THREE.MeshStandardMaterial({
      color: '#9c9284',
      roughness: 0.84,
      metalness: 0.06,
    }),
    flagstoneFloor: new THREE.MeshStandardMaterial({
      color: '#d8d0c2',
      roughness: 0.85,
      metalness: 0.04,
    }),
    floorAccent: new THREE.MeshStandardMaterial({
      color: '#b5a894',
      roughness: 0.78,
      metalness: 0.05,
    }),
    vaultStone: new THREE.MeshStandardMaterial({
      color: '#57505c',
      roughness: 0.93,
      metalness: 0.04,
    }),
    darkBasalt: new THREE.MeshStandardMaterial({
      color: '#2c2730',
      roughness: 0.92,
      metalness: 0.1,
    }),
    wroughtIron: new THREE.MeshStandardMaterial({
      color: '#2a282e',
      roughness: 0.48,
      metalness: 0.78,
    }),
    oakWood: new THREE.MeshStandardMaterial({
      color: '#4e3726',
      roughness: 0.86,
      metalness: 0.04,
    }),
    bookcaseFront: new THREE.MeshStandardMaterial({
      map: bookshelfTex,
      roughness: 0.82,
      metalness: 0.05,
    }),
    parchment: new THREE.MeshStandardMaterial({
      color: '#e5d8bc',
      roughness: 0.9,
    }),
    crimsonTapestry: new THREE.MeshStandardMaterial({
      color: '#6e1f28',
      roughness: 0.92,
      side: THREE.DoubleSide,
    }),
    lancetGlass: new THREE.MeshStandardMaterial({
      map: lancetTex,
      emissive: new THREE.Color('#c8925a'),
      emissiveIntensity: 0.55,
      roughness: 0.35,
    }),
    gildedBronze: new THREE.MeshStandardMaterial({
      color: '#c9a355',
      roughness: 0.38,
      metalness: 0.72,
    }),
    flameGlow: new THREE.MeshBasicMaterial({
      color: '#ffd27a',
    }),
    cloud: new THREE.MeshStandardMaterial({
      color: '#ddd5e8',
      emissive: new THREE.Color('#5a4e6b'),
      emissiveIntensity: 0.28,
      roughness: 0.96,
    }),
    distantTower: new THREE.MeshStandardMaterial({
      color: '#4a4354',
      roughness: 0.95,
    }),
    horrorEyeWhite: new THREE.MeshBasicMaterial({
      color: '#ebe1d0',
      transparent: true,
      opacity: 0,
    }),
    horrorArm: new THREE.MeshStandardMaterial({
      color: '#281822',
      roughness: 0.9,
      transparent: true,
      opacity: 0,
    }),
    textures: [ashlarTex, flagstoneTex, lancetTex, bookshelfTex],
  };
}

/**
 * Reusable Dark Souls / Bloodborne Gothic Pointed Archway with clustered jamb columns,
 * molded capitals, angled voussoir arch shoulders, and carved keystone.
 */
function GothicArchway({
  width,
  height,
  thickness,
  mats,
  isCrouchPortcullis,
}: {
  width: number;
  height: number;
  thickness: number;
  mats: CastleMaterials;
  isCrouchPortcullis?: boolean;
}) {
  const halfW = width / 2;
  const openH = 4.55;
  const lintelH = Math.max(0.8, height - openH);

  return (
    <group>
      {/* Upper masonry spandrel & molded hood-cornice (world-tiled UVs -> zero stretching!) */}
      <TiledBox position={[0, openH + lintelH / 2, 0]} size={[width + 0.6, lintelH, thickness]} tileSize={4} material={mats.ashlarWall} />
      <mesh position={[0, openH + 0.2, 0]} material={mats.carvedTrim}>
        <boxGeometry args={[width + 1.1, 0.34, thickness + 0.3]} />
      </mesh>
      {/* Angled Gothic Pointed Arch Voussoir Shoulders */}
      <mesh position={[-halfW + 0.52, openH - 0.38, 0]} rotation={[0, 0, -0.58]} material={mats.carvedTrim}>
        <boxGeometry args={[1.35, 0.42, thickness + 0.2]} />
      </mesh>
      <mesh position={[halfW - 0.52, openH - 0.38, 0]} rotation={[0, 0, 0.58]} material={mats.carvedTrim}>
        <boxGeometry args={[1.35, 0.42, thickness + 0.2]} />
      </mesh>
      {/* Twin Gothic Jamb Piers */}
      <mesh position={[-halfW - 0.16, openH / 2, 0]} material={mats.carvedTrim}>
        <boxGeometry args={[0.56, openH, thickness + 0.22]} />
      </mesh>
      <mesh position={[halfW + 0.16, openH / 2, 0]} material={mats.carvedTrim}>
        <boxGeometry args={[0.56, openH, thickness + 0.22]} />
      </mesh>

      {/* HALF-LOWERED WROUGHT-IRON CASTLE PORTCULLIS — Press C to crouch underneath! */}
      {isCrouchPortcullis && (
        <group>
          <mesh position={[0, 1.5, 0]} material={mats.wroughtIron}>
            <boxGeometry args={[width + 0.1, 0.16, 0.16]} />
          </mesh>
          <mesh position={[0, 3.0, 0]} material={mats.wroughtIron}>
            <boxGeometry args={[width + 0.1, 0.14, 0.16]} />
          </mesh>
          {[-1.5, -0.75, 0, 0.75, 1.5].map((px, i) => (
            <mesh key={i} position={[px, 2.95, 0]} material={mats.wroughtIron}>
              <cylinderGeometry args={[0.06, 0.06, 3.2, 5]} />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
}

/**
 * Lightweight Wrought-Iron Wall Torch Sconce (2 draw calls, shared emissive material).
 */
function IronWallTorch({
  position,
  rotationY = 0,
  mats,
}: {
  position: [number, number, number];
  rotationY?: number;
  mats: CastleMaterials;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 0, 0.22]} rotation={[0.35, 0, 0]} material={mats.wroughtIron}>
        <cylinderGeometry args={[0.09, 0.04, 0.48, 5]} />
      </mesh>
      <mesh position={[0, 0.3, 0.3]} material={mats.flameGlow}>
        <dodecahedronGeometry args={[0.16, 0]} />
      </mesh>
    </group>
  );
}

/**
 * Lightweight Forged-Iron Cathedral Ring Chandelier (3 draw calls instead of 20!).
 */
function CathedralChandelier({
  y,
  mats,
}: {
  y: number;
  mats: CastleMaterials;
}) {
  return (
    <group position={[0, y, 0]}>
      <mesh position={[0, 1.35, 0]} material={mats.wroughtIron}>
        <cylinderGeometry args={[0.045, 0.045, 2.7, 5]} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} material={mats.wroughtIron}>
        <torusGeometry args={[1.45, 0.09, 5, 12]} />
      </mesh>
      <mesh position={[0, 0.16, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.flameGlow}>
        <torusGeometry args={[1.45, 0.07, 4, 10]} />
      </mesh>
    </group>
  );
}

/** Tall Gothic Oak Bookshelf with world-scale 1:1 book-spine texture (never stretches!) */
function GothicBookshelf({
  position,
  rotationY = 0,
  width = 2.8,
  height = 3.6,
  mats,
}: {
  position: [number, number, number];
  rotationY?: number;
  width?: number;
  height?: number;
  mats: CastleMaterials;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, height / 2, 0]} material={mats.oakWood}>
        <boxGeometry args={[width, height, 0.72]} />
      </mesh>
      <TiledBox
        position={[0, height / 2, 0.37]}
        size={[width - 0.24, height - 0.34, 0.04]}
        tileSize={2.2}
        material={mats.bookcaseFront}
      />
    </group>
  );
}

/** Carved Dark-Oak Cathedral Pew Bench */
function CathedralPew({
  position,
  rotationY = 0,
  length = 4.2,
  mats,
}: {
  position: [number, number, number];
  rotationY?: number;
  length?: number;
  mats: CastleMaterials;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 0.46, 0]} material={mats.oakWood}>
        <boxGeometry args={[length, 0.12, 0.62]} />
      </mesh>
      <mesh position={[0, 0.88, -0.26]} material={mats.oakWood}>
        <boxGeometry args={[length, 0.82, 0.12]} />
      </mesh>
      <mesh position={[-length / 2 + 0.1, 0.45, 0]} material={mats.oakWood}>
        <boxGeometry args={[0.16, 0.9, 0.68]} />
      </mesh>
      <mesh position={[length / 2 - 0.1, 0.45, 0]} material={mats.oakWood}>
        <boxGeometry args={[0.16, 0.9, 0.68]} />
      </mesh>
    </group>
  );
}

/** Scholar's Oak Study Desk with open parchment manuscript & glowing candle */
function StudyDesk({
  position,
  rotationY = 0,
  mats,
}: {
  position: [number, number, number];
  rotationY?: number;
  mats: CastleMaterials;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 0.84, 0]} material={mats.oakWood}>
        <boxGeometry args={[2.2, 0.12, 1.15]} />
      </mesh>
      <mesh position={[-0.92, 0.42, 0]} material={mats.oakWood}>
        <boxGeometry args={[0.18, 0.84, 0.95]} />
      </mesh>
      <mesh position={[0.92, 0.42, 0]} material={mats.oakWood}>
        <boxGeometry args={[0.18, 0.84, 0.95]} />
      </mesh>
      {/* Open parchment manuscript */}
      <mesh position={[-0.25, 0.93, 0.05]} rotation={[0, 0.14, 0]} material={mats.parchment}>
        <boxGeometry args={[0.62, 0.05, 0.44]} />
      </mesh>
      {/* Brass candlestick + flame */}
      <mesh position={[0.68, 1.04, -0.22]} material={mats.gildedBronze}>
        <cylinderGeometry args={[0.06, 0.1, 0.28, 6]} />
      </mesh>
      <mesh position={[0.68, 1.24, -0.22]} material={mats.flameGlow}>
        <sphereGeometry args={[0.08, 6, 6]} />
      </mesh>
    </group>
  );
}

/** Tall Wrought-Iron Floor Candelabra */
function FloorCandelabra({
  position,
  mats,
}: {
  position: [number, number, number];
  mats: CastleMaterials;
}) {
  return (
    <group position={position}>
      <mesh position={[0, 1.05, 0]} material={mats.wroughtIron}>
        <cylinderGeometry args={[0.06, 0.22, 2.1, 6]} />
      </mesh>
      <mesh position={[0, 2.02, 0]} material={mats.wroughtIron}>
        <boxGeometry args={[0.68, 0.08, 0.08]} />
      </mesh>
      <mesh position={[0, 2.2, 0]} material={mats.flameGlow}>
        <sphereGeometry args={[0.14, 6, 6]} />
      </mesh>
    </group>
  );
}

/**
 * True Multi-Cell 3D Bloodborne Chalice Dungeon × Dark Souls Gothic Castle Room Renderer.
 * Renders ANY spanX × spanZ × spanY room (from 4×1 corridors up to colossal 6×6×2 & 9×3×2 cathedrals!):
 * - Iterates every 8m perimeter cell-edge across every vertical floor level
 * - Active portals -> Intricate Gothic Pointed Archways (or Crouch-Under Iron Portcullises)
 * - Unused edges -> Automatically sealed into Gothic Castle Wall Bays (lancet windows, torches, tapestries, tombs)
 *   OR Open-Air Crenellated Cliffside Lookout Parapets overlooking the clouds & floating towers!
 * - Restores the warm alabaster inlaid monastery floor across the full room footprint.
 */
export function CastleChunkMesh({
  room,
  mats,
  cellSize,
  wallHeight,
  doorwayWidth,
  wallThickness,
  hasRoomBelow,
}: {
  room: DreamRoom;
  mats: CastleMaterials;
  cellSize: number;
  wallHeight: number;
  doorwayWidth: number;
  wallThickness: number;
  crouchEdges?: Set<string>;
  openEdges?: Set<string>;
  hasRoomAbove?: boolean;
  hasRoomBelow: boolean;
}) {
  const sx = room.spanX ?? 1;
  const sy = room.spanY ?? 1;
  const sz = room.spanZ ?? 1;
  const widthX = sx * cellSize;
  const widthZ = sz * cellSize;
  const totalH = sy * wallHeight;
  const halfX = widthX / 2;
  const halfZ = widthZ / 2;
  const variant = room.variant ?? room.type;
  const segW = (cellSize - doorwayWidth) / 2;
  const sideOff = (doorwayWidth + segW) / 2;
  const groupRef = useRef<THREE.Group>(null);

  // Imperative distance-based room visibility culling (0 React re-renders, huge FPS boost!)
  useFrame(({ camera }) => {
    if (!groupRef.current) return;
    const dx = camera.position.x - room.center.x;
    const dz = camera.position.z - room.center.z;
    const maxVis = Math.max(halfX, halfZ) + 64;
    groupRef.current.visible = dx * dx + dz * dz <= maxVis * maxVis;
  });

  // === RUINED CLOUD VIADUCT (JUMPABLE SKY CHASM) ===
  if (room.isCloud) {
    return (
      <group position={[room.center.x, room.center.y, room.center.z]}>
        {/* Central Cloud-Shrouded Ruined Castle Bridge Island */}
        <mesh position={[0, -0.5, 0]} material={mats.flagstoneFloor}>
          <boxGeometry args={[6.6, 0.9, 6.6]} />
        </mesh>
        <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.gildedBronze}>
          <ringGeometry args={[1.7, 2.15, 8]} />
        </mesh>
        {[
          [-3.2, -0.9, -3.2],
          [3.2, -0.9, -3.2],
          [-3.2, -0.9, 3.2],
          [3.2, -0.9, 3.2],
          [0, -1.6, 0],
        ].map(([cx, cy, cz], i) => (
          <mesh key={i} position={[cx, cy, cz]} material={mats.cloud}>
            <dodecahedronGeometry args={[1.8, 0]} />
          </mesh>
        ))}
        {[
          [-2.9, -2.9, 3.8],
          [2.9, -2.9, 5.1],
          [-2.9, 2.9, 2.9],
          [2.9, 2.9, 4.4],
        ].map(([px, pz, ph], i) => (
          <TiledBox key={i} position={[px, ph / 2, pz]} size={[0.72, ph, 0.72]} tileSize={4} material={mats.ashlarWall} />
        ))}
        {/* Takeoff bridge ledges aligned to each exact portal */}
        {(room.portals ?? []).map((p, idx) => {
          const lx = p.worldX - room.center.x;
          const lz = p.worldZ - room.center.z;
          const isNS = p.dir === 'north' || p.dir === 'south';
          const inward = p.dir === 'north' || p.dir === 'west' ? 1.6 : -1.6;
          return (
            <mesh
              key={idx}
              position={[isNS ? lx : lx + inward, -0.4, isNS ? lz + inward : lz]}
              material={mats.carvedTrim}
            >
              <boxGeometry args={isNS ? [4.6, 0.8, 3.2] : [3.2, 0.8, 4.6]} />
            </mesh>
          );
        })}
      </group>
    );
  }

  // Render ONE 8m-wide perimeter bay (either Gothic Portal Archway, Cliffside Lookout Parapet, or Gothic Castle Wall Bay)
  const renderWallBay = (
    dir: 'north' | 'south' | 'east' | 'west',
    ci: number,
    fo: number,
  ) => {
    const isNS = dir === 'north' || dir === 'south';
    const localY = fo * wallHeight;
    const localX = isNS ? -halfX + (ci + 0.5) * cellSize : dir === 'west' ? -halfX : halfX;
    const localZ = isNS ? (dir === 'north' ? -halfZ : halfZ) : -halfZ + (ci + 0.5) * cellSize;
    const rotY = isNS ? (dir === 'north' ? 0 : Math.PI) : dir === 'west' ? Math.PI / 2 : -Math.PI / 2;

    const portal = room.portals?.find((p) => p.dir === dir && p.cellOffset === ci && p.floorOffset === fo);

    if (portal) {
      return (
        <group key={`${dir}_${ci}_${fo}`} position={[localX, localY, localZ]} rotation={[0, rotY, 0]}>
          <TiledBox position={[-sideOff, wallHeight / 2, 0]} size={[segW, wallHeight, wallThickness]} tileSize={4} material={mats.ashlarWall} />
          <TiledBox position={[sideOff, wallHeight / 2, 0]} size={[segW, wallHeight, wallThickness]} tileSize={4} material={mats.ashlarWall} />
          <GothicArchway
            width={doorwayWidth}
            height={wallHeight}
            thickness={wallThickness}
            mats={mats}
            isCrouchPortcullis={portal.isCrouch}
          />
        </group>
      );
    }

    // Open-air Cliffside Lookout / Bell Belfry panoramic parapet overlooking the clouds & floating towers!
    if ((variant === 'cliffside_lookout' || variant === 'bell_belfry') && room.lookoutDir === dir) {
      return (
        <group key={`${dir}_${ci}_${fo}`} position={[localX, localY, localZ]} rotation={[0, rotY, 0]}>
          <mesh position={[0, 0.58, 0]} material={mats.carvedTrim}>
            <boxGeometry args={[cellSize, 1.16, wallThickness]} />
          </mesh>
          {[-2.4, 0, 2.4].map((mx, mi) => (
            <mesh key={mi} position={[mx, 1.32, 0]} material={mats.carvedTrim}>
              <boxGeometry args={[1.0, 0.4, wallThickness + 0.14]} />
            </mesh>
          ))}
          <TiledBox position={[-cellSize / 2 + 0.36, wallHeight / 2, 0]} size={[0.72, wallHeight, wallThickness + 0.1]} tileSize={4} material={mats.ashlarWall} />
          <mesh position={[0, wallHeight - 0.38, 0]} material={mats.carvedTrim}>
            <boxGeometry args={[cellSize, 0.76, wallThickness + 0.14]} />
          </mesh>
        </group>
      );
    }

    // Lean High-FPS 8m Gothic Castle Wall Bay (world-scale 1:1 brick UVs -> zero stretching!)
    const showTapestry = (variant === 'colossal_cathedral' || variant === 'grand_nave_hall' || variant === 'sanctuary_apse') && ci % 2 === 0;
    const showTomb = (variant === 'dungeon_cellblock' || variant === 'sacrificial_hall' || variant === 'cistern_vault') && fo === 0 && ci % 2 === 0;

    return (
      <group key={`${dir}_${ci}_${fo}`} position={[localX, localY, localZ]} rotation={[0, rotY, 0]}>
        <TiledBox position={[0, wallHeight / 2, 0]} size={[cellSize, wallHeight, wallThickness]} tileSize={4} material={mats.ashlarWall} />
        {/* Single gothic buttress pilaster at bay seam */}
        <mesh position={[-cellSize / 2 + 0.28, wallHeight / 2, wallThickness / 2 + 0.2]} material={mats.carvedTrim}>
          <boxGeometry args={[0.56, wallHeight, 0.4]} />
        </mesh>

        {showTomb ? (
          <mesh position={[0, 0.65, wallThickness / 2 + 0.45]} material={mats.darkBasalt}>
            <boxGeometry args={[2.9, 0.95, 0.8]} />
          </mesh>
        ) : (
          <>
            {ci % 2 === 0 && (
              <mesh position={[0, 3.8, wallThickness / 2 + 0.08]} material={mats.lancetGlass}>
                <planeGeometry args={[1.95, 3.5]} />
              </mesh>
            )}
            {showTapestry && (
              <mesh position={[2.45, 3.9, wallThickness / 2 + 0.14]} material={mats.crimsonTapestry}>
                <planeGeometry args={[1.05, 2.8]} />
              </mesh>
            )}
            {ci % 2 === 1 && <IronWallTorch position={[0, 2.8, wallThickness / 2 + 0.04]} mats={mats} />}
          </>
        )}
      </group>
    );
  };

  const wallBays: ReactNode[] = [];
  for (let fo = 0; fo < sy; fo++) {
    for (let ci = 0; ci < sx; ci++) {
      wallBays.push(renderWallBay('north', ci, fo));
      wallBays.push(renderWallBay('south', ci, fo));
    }
    for (let ci = 0; ci < sz; ci++) {
      wallBays.push(renderWallBay('west', ci, fo));
      wallBays.push(renderWallBay('east', ci, fo));
    }
  }

  const isSpiral = variant === 'spiral_tower' || variant === 'bell_belfry';
  const hasMezzanine =
    sy === 2 &&
    (variant === 'colossal_cathedral' ||
      variant === 'grand_nave_hall' ||
      variant === 'mezzanine_library' ||
      variant === 'vaulted_rotunda');
  const isOpenSky = room.type === 'start';
  const ringR = Math.min(halfX, halfZ) * 0.65;

  return (
    <group ref={groupRef} position={[room.center.x, room.center.y, room.center.z]}>
      {/* 1. RESTORED ORIGINAL INLAID MONASTERY FLOOR across the full multi-cell footprint! */}
      <mesh position={[0, -0.3, 0]} material={mats.flagstoneFloor}>
        <boxGeometry args={[widthX, 0.6, widthZ]} />
      </mesh>
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.floorAccent}>
        <ringGeometry args={[Math.max(2.2, ringR - 0.55), Math.max(2.75, ringR), 4]} />
      </mesh>

      {/* Castle foundation stone skirt strictly on Floor 0 (!hasRoomBelow) */}
      {!hasRoomBelow && (
        <mesh position={[0, -5.5, 0]} material={mats.vaultStone}>
          <boxGeometry args={[widthX - 0.6, 10, widthZ - 0.6]} />
        </mesh>
      )}

      {/* 2. CEILING — Open-Sky Crenellated Battlements in Start Courtyard, else Soaring Gothic Vaulted Ceiling at totalH! */}
      {isOpenSky ? (
        <group position={[0, totalH, 0]}>
          {Array.from({ length: sx * 2 }).map((_, i) => {
            const ox = -halfX + 2 + i * 4;
            return (
              <group key={`ns_${i}`}>
                <mesh position={[ox, 0.55, -halfZ]} material={mats.carvedTrim}>
                  <boxGeometry args={[1.4, 1.1, 0.9]} />
                </mesh>
                <mesh position={[ox, 0.55, halfZ]} material={mats.carvedTrim}>
                  <boxGeometry args={[1.4, 1.1, 0.9]} />
                </mesh>
              </group>
            );
          })}
          {Array.from({ length: sz * 2 }).map((_, i) => {
            const oz = -halfZ + 2 + i * 4;
            return (
              <group key={`ew_${i}`}>
                <mesh position={[-halfX, 0.55, oz]} material={mats.carvedTrim}>
                  <boxGeometry args={[0.9, 1.1, 1.4]} />
                </mesh>
                <mesh position={[halfX, 0.55, oz]} material={mats.carvedTrim}>
                  <boxGeometry args={[0.9, 1.1, 1.4]} />
                </mesh>
              </group>
            );
          })}
        </group>
      ) : (
        <group>
          <mesh position={[0, totalH + 0.25, 0]} material={mats.vaultStone}>
            <boxGeometry args={[widthX, 0.5, widthZ]} />
          </mesh>
          {/* Transverse Gothic Vault Ribs spaced every 8m along the room! */}
          {Array.from({ length: Math.max(1, sx - 1) }).map((_, i) => (
            <mesh key={`rx_${i}`} position={[-halfX + (i + 1) * cellSize, totalH - 0.22, 0]} material={mats.carvedTrim}>
              <boxGeometry args={[0.56, 0.52, widthZ]} />
            </mesh>
          ))}
          {Array.from({ length: Math.max(1, sz - 1) }).map((_, i) => (
            <mesh key={`rz_${i}`} position={[0, totalH - 0.22, -halfZ + (i + 1) * cellSize]} material={mats.carvedTrim}>
              <boxGeometry args={[widthX, 0.52, 0.56]} />
            </mesh>
          ))}
          {/* Hanging Iron Cathedral Chandeliers */}
          <CathedralChandelier y={totalH - 2.4} mats={mats} />
          {sx >= 5 && (
            <>
              <group position={[-widthX * 0.28, 0, 0]}>
                <CathedralChandelier y={totalH - 2.4} mats={mats} />
              </group>
              <group position={[widthX * 0.28, 0, 0]}>
                <CathedralChandelier y={totalH - 2.4} mats={mats} />
              </group>
            </>
          )}
        </group>
      )}

      {/* 3. WALKABLE 20-STEP SPIRAL STONE STAIRCASE TOWER (spiral_tower & bell_belfry, 2×2×2) */}
      {isSpiral && (
        <group>
          <mesh position={[0, wallHeight + 0.5, 0]} material={mats.carvedTrim}>
            <cylinderGeometry args={[0.98, 1.12, wallHeight * 2 - 1.0, 12]} />
          </mesh>
          {Array.from({ length: 20 }).map((_, s) => {
            const ang = (s / 20) * Math.PI * 2 - Math.PI / 2;
            const stepTop = (s + 1) * (wallHeight / 20);
            const rMid = 3.0;
            return (
              <group
                key={s}
                position={[Math.cos(ang) * rMid, stepTop - 0.2, Math.sin(ang) * rMid]}
                rotation={[0, -ang, 0]}
              >
                <TiledBox size={[3.4, 0.4, 1.25]} tileSize={4} material={s % 2 === 0 ? mats.carvedTrim : mats.ashlarWall} />
                <mesh position={[1.55, 0.55, 0]} material={mats.wroughtIron}>
                  <cylinderGeometry args={[0.045, 0.05, 0.96, 6]} />
                </mesh>
              </group>
            );
          })}
          {/* Upper floor perimeter walkway ring at y = wallHeight around open spiral shaft */}
          <mesh position={[0, wallHeight - 0.25, -(halfZ + 4.4) / 2]} material={mats.flagstoneFloor}>
            <boxGeometry args={[widthX, 0.5, halfZ - 4.4]} />
          </mesh>
          <mesh position={[0, wallHeight - 0.25, (halfZ + 4.4) / 2]} material={mats.flagstoneFloor}>
            <boxGeometry args={[widthX, 0.5, halfZ - 4.4]} />
          </mesh>
          <mesh position={[-(halfX + 4.4) / 2, wallHeight - 0.25, 0]} material={mats.flagstoneFloor}>
            <boxGeometry args={[halfX - 4.4, 0.5, 8.8]} />
          </mesh>
          <mesh position={[(halfX + 4.4) / 2, wallHeight - 0.25, 0]} material={mats.flagstoneFloor}>
            <boxGeometry args={[halfX - 4.4, 0.5, 8.8]} />
          </mesh>
          {/* Top spiral landing bridge */}
          <mesh position={[0, wallHeight - 0.25, -3.1]} material={mats.carvedTrim}>
            <boxGeometry args={[4.4, 0.5, 3.5]} />
          </mesh>
          {/* Giant Bronze Bell in Bell Belfry */}
          {variant === 'bell_belfry' && (
            <group position={[0, totalH - 1.6, 0]}>
              <mesh material={mats.gildedBronze}>
                <coneGeometry args={[1.15, 1.75, 12]} />
              </mesh>
            </group>
          )}
        </group>
      )}

      {/* 4. TWO-LEVELS-IN-ONE-ROOM UPPER PERIMETER MEZZANINE GALLERY + 18-STEP GRAND STAIRCASE
             (colossal_cathedral 6×6×2, grand_nave_hall 9×3×2, mezzanine_library 4×3×2, vaulted_rotunda 3×3×2) */}
      {hasMezzanine && (
        <group>
          {/* Upper Gallery Deck at y = wallHeight (6.8m) */}
          <mesh position={[0, wallHeight - 0.25, -halfZ + 2.1]} material={mats.flagstoneFloor}>
            <boxGeometry args={[widthX, 0.5, 4.2]} />
          </mesh>
          <mesh position={[0, wallHeight - 0.25, halfZ - 2.1]} material={mats.flagstoneFloor}>
            <boxGeometry args={[widthX, 0.5, 4.2]} />
          </mesh>
          <mesh position={[-halfX + 2.1, wallHeight - 0.25, 0]} material={mats.flagstoneFloor}>
            <boxGeometry args={[4.2, 0.5, widthZ - 8.4]} />
          </mesh>
          <mesh position={[halfX - 2.1, wallHeight - 0.25, 0]} material={mats.flagstoneFloor}>
            <boxGeometry args={[4.2, 0.5, widthZ - 8.4]} />
          </mesh>
          {/* Gothic Stone Mezzanine Balustrade Railings */}
          <mesh position={[0, wallHeight + 0.45, -halfZ + 4.15]} material={mats.carvedTrim}>
            <boxGeometry args={[widthX - 8.4, 0.9, 0.26]} />
          </mesh>
          <mesh position={[0, wallHeight + 0.45, halfZ - 4.15]} material={mats.carvedTrim}>
            <boxGeometry args={[widthX - 8.4, 0.9, 0.26]} />
          </mesh>
          {/* Towering Clustered Cathedral Nave Columns supporting the Upper Gallery! */}
          {Array.from({ length: Math.max(2, sx - 1) }).map((_, i) => {
            const cx = -halfX + 4.4 + (i * (widthX - 8.8)) / Math.max(1, sx - 2);
            return (
              <group key={`col_${i}`}>
                <mesh position={[cx, totalH / 2, -halfZ + 4.1]} material={mats.carvedTrim}>
                  <cylinderGeometry args={[0.45, 0.55, totalH, 8]} />
                </mesh>
                <mesh position={[cx, totalH / 2, halfZ - 4.1]} material={mats.carvedTrim}>
                  <cylinderGeometry args={[0.45, 0.55, totalH, 8]} />
                </mesh>
              </group>
            );
          })}
          {/* Grand 18-Step Stone Staircase climbing from ground floor -> upper gallery! */}
          {Array.from({ length: 18 }).map((_, s) => {
            const stTop = (s + 1) * (wallHeight / 18);
            const stX = -halfX + 4.2 + (17 - s) * 0.72;
            return (
              <mesh key={`st_${s}`} position={[stX, stTop / 2, -halfZ + 5.6]} material={mats.carvedTrim}>
                <boxGeometry args={[0.76, stTop, 2.8]} />
              </mesh>
            );
          })}
          {/* Richly Furnished Mezzanine Library: 2 levels of oak bookshelves + scholar reading desks */}
          {variant === 'mezzanine_library' && (
            <group>
              {[-8.5, -4.5, 4.5, 8.5].map((bx, i) => (
                <GothicBookshelf key={`lb_${i}`} position={[bx, 0, halfZ - 1.2]} rotationY={Math.PI} width={3.0} height={3.8} mats={mats} />
              ))}
              {[-7.5, 0, 7.5].map((bx, i) => (
                <GothicBookshelf key={`ub_${i}`} position={[bx, wallHeight, halfZ - 1.2]} rotationY={Math.PI} width={3.0} height={3.4} mats={mats} />
              ))}
              <StudyDesk position={[-4.5, 0, 1.8]} rotationY={0.15} mats={mats} />
              <StudyDesk position={[4.5, 0, -1.8]} rotationY={-0.12} mats={mats} />
              <FloorCandelabra position={[0, 0, 0]} mats={mats} />
            </group>
          )}

          {/* Colossal Cathedral (6×6×2) & Grand Nave Hall (9×3×2): Crimson aisle carpet, cathedral pews, gilded pulpit & candelabras */}
          {(variant === 'colossal_cathedral' || variant === 'grand_nave_hall') && (
            <group>
              {/* Grand Crimson Sanctuary Carpet Runner down the nave */}
              <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.crimsonTapestry}>
                <planeGeometry args={[widthX - 10, 3.6]} />
              </mesh>
              {/* Rows of Carved Oak Cathedral Pews flanking both sides of the nave */}
              {[-10, -4, 4, 10].map((px, i) => (
                <group key={`pew_${i}`}>
                  <CathedralPew position={[px, 0, -5.2]} rotationY={0} length={4.2} mats={mats} />
                  <CathedralPew position={[px, 0, 5.2]} rotationY={Math.PI} length={4.2} mats={mats} />
                </group>
              ))}
              {/* Central Gilded Bronze Pulpit Lectern */}
              <group position={[0, 0, -3.2]}>
                <mesh position={[0, 0.72, 0]} material={mats.oakWood}>
                  <boxGeometry args={[0.9, 1.44, 0.75]} />
                </mesh>
                <mesh position={[0, 1.5, 0]} rotation={[0.25, 0, 0]} material={mats.parchment}>
                  <boxGeometry args={[0.65, 0.08, 0.48]} />
                </mesh>
              </group>
              <FloorCandelabra position={[-14, 0, -3.4]} mats={mats} />
              <FloorCandelabra position={[14, 0, -3.4]} mats={mats} />
              <FloorCandelabra position={[-14, 0, 3.4]} mats={mats} />
              <FloorCandelabra position={[14, 0, 3.4]} mats={mats} />
              <GothicBookshelf position={[-halfX + 6.5, wallHeight, -halfZ + 1.2]} width={3.0} height={3.4} mats={mats} />
              <GothicBookshelf position={[halfX - 6.5, wallHeight, halfZ - 1.2]} rotationY={Math.PI} width={3.0} height={3.4} mats={mats} />
            </group>
          )}

          {/* Vaulted Rotunda (3×3×2): Ornate central compass dais, ring of 6 candelabras & scholar desks */}
          {variant === 'vaulted_rotunda' && (
            <group>
              <mesh position={[0, 0.14, 0]} material={mats.carvedTrim}>
                <cylinderGeometry args={[3.4, 3.8, 0.28, 12]} />
              </mesh>
              <mesh position={[0, 0.3, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.gildedBronze}>
                <ringGeometry args={[2.1, 2.55, 12]} />
              </mesh>
              {Array.from({ length: 6 }).map((_, i) => {
                const a = (i / 6) * Math.PI * 2;
                return <FloorCandelabra key={i} position={[Math.cos(a) * 5.2, 0, Math.sin(a) * 5.2]} mats={mats} />;
              })}
              <StudyDesk position={[0, 0.28, 0]} mats={mats} />
            </group>
          )}
        </group>
      )}

      {/* 5. ARCHETYPE-SPECIFIC CENTERPIECES & HIDING PROPS */}
      {room.type === 'start' && (
        <group>
          <mesh position={[0, 0.1, 0]} material={mats.carvedTrim}>
            <cylinderGeometry args={[3.8, 4.2, 0.2, 8]} />
          </mesh>
          <mesh position={[0, 0.22, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.gildedBronze}>
            <ringGeometry args={[2.7, 3.05, 8]} />
          </mesh>
          {[
            [-6.5, -6.5],
            [6.5, -6.5],
            [-6.5, 6.5],
            [6.5, 6.5],
          ].map(([bx, bz], i) => (
            <group key={i} position={[bx, 0, bz]}>
              <mesh position={[0, 0.72, 0]} material={mats.carvedTrim}>
                <cylinderGeometry args={[0.45, 0.6, 1.44, 8]} />
              </mesh>
              <mesh position={[0, 1.65, 0]}>
                <dodecahedronGeometry args={[0.32, 0]} />
                <meshBasicMaterial color="#ffd480" />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {room.type === 'egg_room' && (
        <group>
          {[
            { w: 7.4, h: 0.3, y: 0.15 },
            { w: 6.0, h: 0.3, y: 0.45 },
            { w: 4.6, h: 0.3, y: 0.75 },
            { w: 3.2, h: 0.3, y: 1.05 },
          ].map((tier, idx) => (
            <TiledBox
              key={idx}
              position={[0, tier.y, 0]}
              size={[tier.w, tier.h, tier.w]}
              tileSize={4}
              material={idx % 2 === 0 ? mats.carvedTrim : mats.ashlarWall}
            />
          ))}
          <mesh position={[0, 1.22, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.gildedBronze}>
            <ringGeometry args={[0.9, 1.25, 16]} />
          </mesh>
          <FloorCandelabra position={[-5.4, 0, -5.4]} mats={mats} />
          <FloorCandelabra position={[5.4, 0, -5.4]} mats={mats} />
          <FloorCandelabra position={[-5.4, 0, 5.4]} mats={mats} />
          <FloorCandelabra position={[5.4, 0, 5.4]} mats={mats} />
          <CathedralPew position={[0, 0, 6.2]} rotationY={Math.PI} length={4.6} mats={mats} />
        </group>
      )}

      {room.type === 'mouth_room' && (
        <group>
          <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.darkBasalt}>
            <ringGeometry args={[1.65, 3.3, 16]} />
          </mesh>
          {[
            [-4.6, -4.6],
            [4.6, -4.6],
            [-4.6, 4.6],
            [4.6, 4.6],
          ].map(([bx, bz], i) => (
            <group key={i} position={[bx, 0, bz]}>
              <mesh position={[0, 0.52, 0]} material={mats.darkBasalt}>
                <cylinderGeometry args={[0.42, 0.34, 1.04, 8]} />
              </mesh>
              <mesh position={[0, 1.16, 0]}>
                <dodecahedronGeometry args={[0.24, 0]} />
                <meshBasicMaterial color="#ff9d5c" />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {variant === 'dungeon_cellblock' && (
        <group>
          {[-10, -4, 4, 10].map((cx, ci) => (
            <group key={ci} position={[cx, 0, -halfZ + 4.2]}>
              {[-1.8, -1.0, 1.0, 1.8].map((bx, bi) => (
                <mesh key={bi} position={[bx, 2.2, 0]} material={mats.wroughtIron}>
                  <cylinderGeometry args={[0.06, 0.06, 4.4, 6]} />
                </mesh>
              ))}
              <mesh position={[0, 4.35, 0]} material={mats.wroughtIron}>
                <boxGeometry args={[4.4, 0.18, 0.18]} />
              </mesh>
            </group>
          ))}
          {/* Hanging iron gibbet cages & guard desk */}
          {[-6.5, 6.5].map((gx, gi) => (
            <group key={`cg_${gi}`} position={[gx, 4.2, 2.5]}>
              <mesh position={[0, 1.4, 0]} material={mats.wroughtIron}>
                <cylinderGeometry args={[0.04, 0.04, 2.6, 5]} />
              </mesh>
              <mesh material={mats.wroughtIron}>
                <cylinderGeometry args={[0.68, 0.68, 1.5, 8, 1, true]} />
              </mesh>
            </group>
          ))}
          <StudyDesk position={[0, 0, 4.2]} rotationY={Math.PI} mats={mats} />
        </group>
      )}

      {variant === 'barrel_cellar' && (
        <group>
          {[
            [-7, -3.5],
            [-5.8, -4.0],
            [6.5, 3.5],
            [5.2, 4.2],
            [-6.5, 3.8],
            [0, -4.5],
          ].map(([bx, bz], i) => (
            <group key={i} position={[bx, 0, bz]}>
              <mesh position={[0, 0.56, 0]} material={mats.oakWood}>
                <cylinderGeometry args={[0.44, 0.48, 1.12, 10]} />
              </mesh>
              <mesh position={[0, 0.25, 0]} material={mats.wroughtIron}>
                <cylinderGeometry args={[0.48, 0.49, 0.08, 10]} />
              </mesh>
              <mesh position={[0, 0.86, 0]} material={mats.wroughtIron}>
                <cylinderGeometry args={[0.46, 0.47, 0.08, 10]} />
              </mesh>
            </group>
          ))}
          {/* Stacked wooden crates & cellar storage shelves */}
          {[
            [6.8, 0.48, -3.8],
            [5.6, 0.48, -4.0],
            [6.2, 1.42, -3.9],
          ].map(([cx, cy, cz], ci) => (
            <mesh key={`cr_${ci}`} position={[cx, cy, cz]} material={mats.oakWood}>
              <boxGeometry args={[0.96, 0.96, 0.96]} />
            </mesh>
          ))}
          <GothicBookshelf position={[0, 0, halfZ - 1.1]} rotationY={Math.PI} width={3.2} height={3.2} mats={mats} />
        </group>
      )}

      {variant === 'refectory_banquet' && (
        <group>
          {[-9, 0, 9].map((tx, i) => (
            <group key={i} position={[tx, 0, 0]}>
              <mesh position={[0, 0.88, 0]} material={mats.oakWood}>
                <boxGeometry args={[6.4, 0.16, 2.2]} />
              </mesh>
              <mesh position={[-2.4, 0.44, 0]} material={mats.oakWood}>
                <boxGeometry args={[0.26, 0.88, 1.8]} />
              </mesh>
              <mesh position={[2.4, 0.44, 0]} material={mats.oakWood}>
                <boxGeometry args={[0.26, 0.88, 1.8]} />
              </mesh>
              {/* Banquet benches on both sides + gilded candlesticks */}
              <mesh position={[0, 0.45, -1.65]} material={mats.oakWood}>
                <boxGeometry args={[5.8, 0.12, 0.5]} />
              </mesh>
              <mesh position={[0, 0.45, 1.65]} material={mats.oakWood}>
                <boxGeometry args={[5.8, 0.12, 0.5]} />
              </mesh>
              <mesh position={[0, 1.12, 0]} material={mats.gildedBronze}>
                <cylinderGeometry args={[0.07, 0.12, 0.34, 6]} />
              </mesh>
              <mesh position={[0, 1.35, 0]} material={mats.flameGlow}>
                <sphereGeometry args={[0.09, 6, 6]} />
              </mesh>
            </group>
          ))}
          <GothicBookshelf position={[-12, 0, halfZ - 1.1]} rotationY={Math.PI} width={3.0} height={3.4} mats={mats} />
          <GothicBookshelf position={[12, 0, halfZ - 1.1]} rotationY={Math.PI} width={3.0} height={3.4} mats={mats} />
        </group>
      )}

      {/* Long Gothic Corridors (4×1 & 1×4): Crimson runner carpet, wall bookcases & candelabras */}
      {(variant === 'long_corridor' || variant === 'north_corridor') && (
        <group>
          <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.crimsonTapestry}>
            <planeGeometry args={sx > sz ? [widthX - 2, 2.2] : [2.2, widthZ - 2]} />
          </mesh>
          {sx > sz ? (
            <>
              <GothicBookshelf position={[-6, 0, -halfZ + 0.9]} width={2.6} height={3.2} mats={mats} />
              <GothicBookshelf position={[6, 0, halfZ - 0.9]} rotationY={Math.PI} width={2.6} height={3.2} mats={mats} />
              <FloorCandelabra position={[0, 0, -halfZ + 1.2]} mats={mats} />
            </>
          ) : (
            <>
              <GothicBookshelf position={[-halfX + 0.9, 0, -6]} rotationY={Math.PI / 2} width={2.6} height={3.2} mats={mats} />
              <GothicBookshelf position={[halfX - 0.9, 0, 6]} rotationY={-Math.PI / 2} width={2.6} height={3.2} mats={mats} />
              <FloorCandelabra position={[-halfX + 1.2, 0, 0]} mats={mats} />
            </>
          )}
        </group>
      )}

      {/* Cliffside Lookout (4×2): Brass astrolabe pedestal, stone viewing benches & fire braziers */}
      {variant === 'cliffside_lookout' && (
        <group>
          <mesh position={[0, 0.65, 0]} material={mats.carvedTrim}>
            <cylinderGeometry args={[0.55, 0.72, 1.3, 8]} />
          </mesh>
          <mesh position={[0, 1.65, 0]} rotation={[0.45, 0.3, 0]} material={mats.gildedBronze}>
            <torusGeometry args={[0.62, 0.06, 6, 14]} />
          </mesh>
          <CathedralPew position={[-6.5, 0, 0]} rotationY={Math.PI / 2} length={3.8} mats={mats} />
          <CathedralPew position={[6.5, 0, 0]} rotationY={-Math.PI / 2} length={3.8} mats={mats} />
          <FloorCandelabra position={[-10.5, 0, -4.5]} mats={mats} />
          <FloorCandelabra position={[10.5, 0, -4.5]} mats={mats} />
        </group>
      )}

      {/* Weeping Cloister & Great Cloister & Sanctuary Apse: Choir pews, tall bookcases & candelabras */}
      {(variant === 'weeping_cloister' || variant === 'great_cloister' || variant === 'sanctuary_apse') && (
        <group>
          <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.crimsonTapestry}>
            <planeGeometry args={[Math.max(3, widthX - 8), 2.8]} />
          </mesh>
          <CathedralPew position={[-4.5, 0, -3.8]} length={3.6} mats={mats} />
          <CathedralPew position={[4.5, 0, 3.8]} rotationY={Math.PI} length={3.6} mats={mats} />
          <FloorCandelabra position={[-6.2, 0, -4.2]} mats={mats} />
          <FloorCandelabra position={[6.2, 0, 4.2]} mats={mats} />
          <StudyDesk position={[0, 0, halfZ - 2.2]} rotationY={Math.PI} mats={mats} />
        </group>
      )}

      {variant === 'cistern_vault' && (
        <group>
          <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[14, 14]} />
            <meshStandardMaterial color="#1d3540" roughness={0.14} metalness={0.55} />
          </mesh>
          <mesh position={[0, 0.07, 0]} material={mats.carvedTrim}>
            <boxGeometry args={[14.4, 0.08, 3.0]} />
          </mesh>
          <mesh position={[0, 0.07, 0]} material={mats.carvedTrim}>
            <boxGeometry args={[3.0, 0.08, 14.4]} />
          </mesh>
        </group>
      )}

      {variant === 'collapsed_nave' && (
        <group>
          <mesh position={[-6, 0.6, 3.2]} rotation={[0.1, 0.4, Math.PI / 2]} material={mats.carvedTrim}>
            <cylinderGeometry args={[0.56, 0.6, 4.4, 8]} />
          </mesh>
          <mesh position={[6, 0.55, -3.5]} rotation={[0, -0.5, Math.PI / 2]} material={mats.ashlarWall}>
            <cylinderGeometry args={[0.52, 0.56, 4.0, 8]} />
          </mesh>
        </group>
      )}

      {variant === 'curved_gallery' && (
        <mesh position={[0, wallHeight / 2, 0]} material={mats.carvedTrim}>
          <cylinderGeometry args={[1.6, 1.85, wallHeight, 10]} />
        </mesh>
      )}

      {wallBays}
    </group>
  );
}
