import { useMemo, useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getRoomInteriorProps, type RoomInteriorProp } from './castleGenerator';
import { CustomModel } from './CustomModels';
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
  // Pure sculpted architectural materials — NO flat 2D brick or bookshelf textures!
  return {
    ashlarWall: new THREE.MeshStandardMaterial({
      color: '#888078',
      roughness: 0.9,
      metalness: 0.04,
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
      color: '#2b3e58',
      roughness: 0.8,
      metalness: 0.06,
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
      color: '#cad8f0',
      emissive: new THREE.Color('#7f97c4'),
      emissiveIntensity: 0.62,
      roughness: 0.2,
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
    textures: [],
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
      {/* Upper masonry spandrel & molded hood-cornice */}
      <mesh position={[0, openH + lintelH / 2, 0]} material={mats.ashlarWall}>
        <boxGeometry args={[width + 0.6, lintelH, thickness]} />
      </mesh>
      <mesh position={[0, openH + 0.2, 0]} material={mats.carvedTrim}>
        <boxGeometry args={[width + 1.1, 0.34, thickness + 0.3]} />
      </mesh>
      {/* Carved central gothic keystone */}
      <mesh position={[0, openH + 0.06, 0]} material={mats.carvedTrim}>
        <boxGeometry args={[0.48, 0.62, thickness + 0.38]} />
      </mesh>
      {/* Angled Gothic Pointed Arch Voussoir Shoulders */}
      <mesh position={[-halfW + 0.52, openH - 0.38, 0]} rotation={[0, 0, -0.58]} material={mats.carvedTrim}>
        <boxGeometry args={[1.35, 0.42, thickness + 0.2]} />
      </mesh>
      <mesh position={[halfW - 0.52, openH - 0.38, 0]} rotation={[0, 0, 0.58]} material={mats.carvedTrim}>
        <boxGeometry args={[1.35, 0.42, thickness + 0.2]} />
      </mesh>
      {/* Twin Gothic Jamb Piers with stepped bases & molded capitals */}
      {[-halfW - 0.16, halfW + 0.16].map((jx, idx) => (
        <group key={idx} position={[jx, 0, 0]}>
          <mesh position={[0, 0.28, 0]} material={mats.carvedTrim}>
            <boxGeometry args={[0.74, 0.56, thickness + 0.32]} />
          </mesh>
          <mesh position={[0, openH / 2, 0]} material={mats.carvedTrim}>
            <boxGeometry args={[0.56, openH, thickness + 0.22]} />
          </mesh>
          <mesh position={[0, openH - 0.22, 0]} material={mats.carvedTrim}>
            <boxGeometry args={[0.76, 0.36, thickness + 0.34]} />
          </mesh>
        </group>
      ))}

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
            <group key={i} position={[px, 0, 0]}>
              <mesh position={[0, 2.98, 0]} material={mats.wroughtIron}>
                <cylinderGeometry args={[0.055, 0.055, 3.1, 5]} />
              </mesh>
              <mesh position={[0, 1.32, 0]} rotation={[Math.PI, 0, 0]} material={mats.wroughtIron}>
                <coneGeometry args={[0.085, 0.24, 5]} />
              </mesh>
            </group>
          ))}
        </group>
      )}
    </group>
  );
}

/**
 * Forged Wrought-Iron Wall Torch Sconce with wall plate, angled bracket & warm flame.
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
      <mesh position={[0, -0.05, 0.04]} material={mats.wroughtIron}>
        <boxGeometry args={[0.18, 0.56, 0.06]} />
      </mesh>
      <mesh position={[0, 0.28, 0.05]} material={mats.wroughtIron}>
        <coneGeometry args={[0.09, 0.16, 4]} />
      </mesh>
      <mesh position={[0, -0.38, 0.05]} rotation={[Math.PI, 0, 0]} material={mats.wroughtIron}>
        <coneGeometry args={[0.09, 0.16, 4]} />
      </mesh>
      <mesh position={[0, -0.02, 0.16]} rotation={[Math.PI / 2, 0, 0]} material={mats.gildedBronze}>
        <torusGeometry args={[0.08, 0.018, 5, 10]} />
      </mesh>
      <mesh position={[0, 0.04, 0.22]} rotation={[0.36, 0, 0]} material={mats.wroughtIron}>
        <cylinderGeometry args={[0.12, 0.038, 0.54, 6]} />
      </mesh>
      <mesh position={[0, 0.26, 0.31]} rotation={[0.36, 0, 0]} material={mats.gildedBronze}>
        <torusGeometry args={[0.11, 0.02, 5, 10]} />
      </mesh>
      <mesh position={[0, 0.36, 0.33]} material={mats.flameGlow}>
        <dodecahedronGeometry args={[0.13, 0]} />
      </mesh>
    </group>
  );
}

/**
 * User's Custom Sculpted Blender Iron Chandelier (.glb)
 */
function CathedralChandelier({
  y,
}: {
  y: number;
  mats: CastleMaterials;
}) {
  return (
    <CustomModel
      name="iron_chandelier"
      position={[0, y + 1.4, 0]}
      targetHeight={2.8}
      anchor="top"
    />
  );
}

/**
 * 3D-Modeled Gothic Oak Bookshelf — carved cornice crown, stepped base, 4 physical shelves & varied/tilted 3D leather tomes.
 */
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
  const shelfYs = [0.24, height * 0.31, height * 0.56, height * 0.8];
  const bookMats = [mats.crimsonTapestry, mats.bookcaseFront, mats.parchment, mats.gildedBronze];
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Back panel, stepped plinth base, & overhanging gothic cornice crown */}
      <mesh position={[0, height / 2, -0.3]} material={mats.oakWood}>
        <boxGeometry args={[width, height, 0.12]} />
      </mesh>
      <mesh position={[0, 0.1, 0.03]} material={mats.oakWood}>
        <boxGeometry args={[width + 0.12, 0.2, 0.8]} />
      </mesh>
      <mesh position={[0, height - 0.09, 0.04]} material={mats.oakWood}>
        <boxGeometry args={[width + 0.18, 0.18, 0.84]} />
      </mesh>
      <mesh position={[-width / 2 + 0.08, height / 2, 0]} material={mats.oakWood}>
        <boxGeometry args={[0.16, height, 0.72]} />
      </mesh>
      <mesh position={[width / 2 - 0.08, height / 2, 0]} material={mats.oakWood}>
        <boxGeometry args={[0.16, height, 0.72]} />
      </mesh>
      {/* 4 Physical 3D Shelves + Thin Realistic Individual 3D Leather Books (0.055-0.085m thick!) */}
      {shelfYs.map((sy, si) => {
        const innerW = width - 0.36;
        const bookCount = 12;
        const slotW = innerW / bookCount;
        return (
          <group key={si} position={[0, sy, 0]}>
            <mesh material={mats.oakWood}>
              <boxGeometry args={[width - 0.24, 0.08, 0.68]} />
            </mesh>
            {Array.from({ length: bookCount }).map((_, bi) => {
              const seed = si * 19 + bi * 7;
              if (seed % 7 === 0) return null; // natural small gap on shelf
              const isTilted = seed % 11 === 0;
              const bw = 0.055 + (seed % 4) * 0.01;
              const bh = 0.3 + (seed % 5) * 0.035;
              const bd = 0.26 + (seed % 3) * 0.03;
              const bx = -innerW / 2 + (bi + 0.5) * slotW;
              return (
                <mesh
                  key={bi}
                  position={[bx, bh / 2 + 0.04, 0.06]}
                  rotation={[0, 0, isTilted ? -0.22 : 0]}
                  material={bookMats[(si + bi) % bookMats.length]}
                >
                  <boxGeometry args={[bw, bh, bd]} />
                </mesh>
              );
            })}
          </group>
        );
      })}
    </group>
  );
}

/** Sculpted Dark-Oak Cathedral Pew with angled backrest, pointed gothic poppyhead finials & kneeler rail */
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
      <mesh position={[0, 0.46, 0.04]} material={mats.oakWood}>
        <boxGeometry args={[length, 0.1, 0.56]} />
      </mesh>
      <mesh position={[0, 0.88, -0.26]} rotation={[-0.1, 0, 0]} material={mats.oakWood}>
        <boxGeometry args={[length, 0.78, 0.1]} />
      </mesh>
      {/* Kneeler rail */}
      <mesh position={[0, 0.16, 0.32]} material={mats.oakWood}>
        <boxGeometry args={[length - 0.2, 0.07, 0.2]} />
      </mesh>
      {/* Left & Right Gothic Pew Ends with Pointed Finials */}
      {[-length / 2 + 0.09, length / 2 - 0.09].map((ex, i) => (
        <group key={i} position={[ex, 0, 0]}>
          <mesh position={[0, 0.5, 0]} material={mats.oakWood}>
            <boxGeometry args={[0.16, 1.0, 0.68]} />
          </mesh>
          <mesh position={[0, 1.12, -0.18]} material={mats.oakWood}>
            <coneGeometry args={[0.14, 0.32, 4]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Scholar's Oak Study Desk with carved apron, V-shaped open parchment tome, crimson cover & brass candlestick */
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
      <mesh position={[0, 0.86, 0]} material={mats.oakWood}>
        <boxGeometry args={[2.24, 0.11, 1.16]} />
      </mesh>
      <mesh position={[0, 0.74, 0]} material={mats.oakWood}>
        <boxGeometry args={[1.95, 0.16, 0.94]} />
      </mesh>
      <mesh position={[-0.92, 0.42, 0]} material={mats.oakWood}>
        <boxGeometry args={[0.18, 0.84, 0.96]} />
      </mesh>
      <mesh position={[0.92, 0.42, 0]} material={mats.oakWood}>
        <boxGeometry args={[0.18, 0.84, 0.96]} />
      </mesh>
      {/* Open Book: Crimson leather cover + angled left/right parchment pages */}
      <group position={[-0.25, 0.93, 0.06]} rotation={[0, 0.15, 0]}>
        <mesh material={mats.crimsonTapestry}>
          <boxGeometry args={[0.68, 0.03, 0.46]} />
        </mesh>
        <mesh position={[-0.15, 0.03, 0]} rotation={[0, 0, -0.14]} material={mats.parchment}>
          <boxGeometry args={[0.3, 0.03, 0.42]} />
        </mesh>
        <mesh position={[0.15, 0.03, 0]} rotation={[0, 0, 0.14]} material={mats.parchment}>
          <boxGeometry args={[0.3, 0.03, 0.42]} />
        </mesh>
      </group>
      {/* Brass candlestick + wax taper + flame */}
      <mesh position={[0.68, 1.0, -0.22]} material={mats.gildedBronze}>
        <cylinderGeometry args={[0.04, 0.11, 0.18, 6]} />
      </mesh>
      <mesh position={[0.68, 1.16, -0.22]} material={mats.parchment}>
        <cylinderGeometry args={[0.035, 0.038, 0.2, 5]} />
      </mesh>
      <mesh position={[0.68, 1.3, -0.22]} material={mats.flameGlow}>
        <sphereGeometry args={[0.065, 5, 5]} />
      </mesh>
    </group>
  );
}

/** Tall 3-Branch Wrought-Iron Floor Candelabra with tripod base & 3 wax tapers */
function FloorCandelabra({
  position,
  mats,
}: {
  position: [number, number, number];
  mats: CastleMaterials;
}) {
  return (
    <group position={position}>
      {/* Tripod footed base */}
      <mesh position={[0, 0.12, 0]} material={mats.wroughtIron}>
        <cylinderGeometry args={[0.12, 0.34, 0.24, 6]} />
      </mesh>
      {/* Fluted iron stem */}
      <mesh position={[0, 1.05, 0]} material={mats.wroughtIron}>
        <cylinderGeometry args={[0.045, 0.075, 1.9, 6]} />
      </mesh>
      {/* 3-branch cross-arm */}
      <mesh position={[0, 1.94, 0]} material={mats.wroughtIron}>
        <boxGeometry args={[0.74, 0.06, 0.06]} />
      </mesh>
      {/* 3 Wax Tapers + Flames */}
      {[-0.32, 0, 0.32].map((tx, ti) => (
        <group key={ti} position={[tx, ti === 1 ? 2.12 : 2.04, 0]}>
          <mesh material={mats.parchment}>
            <cylinderGeometry args={[0.035, 0.04, ti === 1 ? 0.28 : 0.2, 5]} />
          </mesh>
          <mesh position={[0, ti === 1 ? 0.19 : 0.15, 0]} material={mats.flameGlow}>
            <sphereGeometry args={[0.07, 5, 5]} />
          </mesh>
        </group>
      ))}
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
  occupiedCells,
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
  occupiedCells?: Set<string>;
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

    // Check if the grid cell directly outside this wall bay (and 1 cell beyond) is truly OPEN SKY (no room behind it!)
    const gy = room.gridY ?? 0;
    const ny = gy + fo;
    const dxOut = dir === 'east' ? 1 : dir === 'west' ? -1 : 0;
    const dzOut = dir === 'south' ? 1 : dir === 'north' ? -1 : 0;
    const nx = isNS ? room.gridX + ci : dir === 'west' ? room.gridX - 1 : room.gridX + sx;
    const nz = isNS ? (dir === 'north' ? room.gridZ - 1 : room.gridZ + sz) : room.gridZ + ci;
    const facesOpenSky =
      !!occupiedCells &&
      !occupiedCells.has(`${nx},${ny},${nz}`) &&
      !occupiedCells.has(`${nx + dxOut},${ny},${nz + dzOut}`);

    // Carve a REAL OPEN-AIR tall gothic castle window ONLY when this bay truly faces the open sky!
    const wallSpan = isNS ? sx : sz;
    const isCenterBay = ci === Math.floor(wallSpan / 2) || (wallSpan >= 5 && (ci === 1 || ci === wallSpan - 2));
    const hasPortalOnWall = (room.portals ?? []).some((p) => p.dir === dir && p.floorOffset === fo);
    const showRealOpenWindow = facesOpenSky && isCenterBay && !hasPortalOnWall;
    const showTapestry = !showRealOpenWindow && (variant === 'colossal_cathedral' || variant === 'grand_nave_hall' || variant === 'sanctuary_apse') && ci % 2 === 0;
    const showTomb = !showRealOpenWindow && (variant === 'dungeon_cellblock' || variant === 'sacrificial_hall' || variant === 'cistern_vault') && fo === 0 && ci % 2 === 0;

    if (showRealOpenWindow) {
      // Physically carve a 2.4m wide × 4.0m tall OPEN-AIR gothic castle window you can actually look right out of!
      const winW = 2.4;
      const sideW = (cellSize - winW) / 2; // 2.8m left & right stone wall piers
      const sideX = (winW + sideW) / 2;
      const sillH = 1.9;
      const winTop = 5.95;
      const topH = Math.max(0.4, wallHeight - winTop);
      const winH = winTop - sillH;
      const winMidY = sillH + winH / 2;

      return (
        <group key={`${dir}_${ci}_${fo}`} position={[localX, localY, localZ]} rotation={[0, rotY, 0]}>
          {/* Left & Right Solid Stone Wall Piers flanking the open window */}
          <mesh position={[-sideX, wallHeight / 2, 0]} material={mats.ashlarWall}>
            <boxGeometry args={[sideW, wallHeight, wallThickness]} />
          </mesh>
          <mesh position={[sideX, wallHeight / 2, 0]} material={mats.ashlarWall}>
            <boxGeometry args={[sideW, wallHeight, wallThickness]} />
          </mesh>
          {/* Lower Stone Sill Wall (waist-high parapet) + Upper Stone Spandrel */}
          <mesh position={[0, sillH / 2, 0]} material={mats.ashlarWall}>
            <boxGeometry args={[winW + 0.08, sillH, wallThickness]} />
          </mesh>
          <mesh position={[0, winTop + topH / 2, 0]} material={mats.ashlarWall}>
            <boxGeometry args={[winW + 0.08, topH, wallThickness]} />
          </mesh>
          {/* Sculpted Buttress Pilaster & Dado Plinth */}
          <mesh position={[-cellSize / 2 + 0.28, wallHeight / 2, wallThickness / 2 + 0.2]} material={mats.carvedTrim}>
            <boxGeometry args={[0.56, wallHeight, 0.4]} />
          </mesh>
          <mesh position={[0, 0.36, wallThickness / 2 + 0.1]} material={mats.carvedTrim}>
            <boxGeometry args={[cellSize, 0.72, 0.2]} />
          </mesh>
          {/* Real 3D Carved Gothic Window Embrasure, Pointed Arch Shoulders & Slim Stone Mullions (100% OPEN TO THE SKY!) */}
          <mesh position={[-winW / 2 - 0.1, winMidY, 0]} material={mats.carvedTrim}>
            <boxGeometry args={[0.24, winH + 0.2, wallThickness + 0.22]} />
          </mesh>
          <mesh position={[winW / 2 + 0.1, winMidY, 0]} material={mats.carvedTrim}>
            <boxGeometry args={[0.24, winH + 0.2, wallThickness + 0.22]} />
          </mesh>
          <mesh position={[0, sillH, 0]} material={mats.carvedTrim}>
            <boxGeometry args={[winW + 0.56, 0.24, wallThickness + 0.3]} />
          </mesh>
          <mesh position={[0, winTop, 0]} material={mats.carvedTrim}>
            <boxGeometry args={[winW + 0.56, 0.28, wallThickness + 0.26]} />
          </mesh>
          {/* Pointed gothic arch shoulders framing the top of the open view */}
          <mesh position={[-0.68, winTop - 0.34, 0]} rotation={[0, 0, -0.58]} material={mats.carvedTrim}>
            <boxGeometry args={[1.15, 0.26, wallThickness + 0.14]} />
          </mesh>
          <mesh position={[0.68, winTop - 0.34, 0]} rotation={[0, 0, 0.58]} material={mats.carvedTrim}>
            <boxGeometry args={[1.15, 0.26, wallThickness + 0.14]} />
          </mesh>
          {/* Slim central stone mullion & upper transom bar */}
          <mesh position={[0, winMidY, 0]} material={mats.carvedTrim}>
            <boxGeometry args={[0.14, winH, 0.22]} />
          </mesh>
          <mesh position={[0, winMidY + 0.55, 0]} material={mats.carvedTrim}>
            <boxGeometry args={[winW, 0.12, 0.22]} />
          </mesh>
        </group>
      );
    }

    return (
      <group key={`${dir}_${ci}_${fo}`} position={[localX, localY, localZ]} rotation={[0, rotY, 0]}>
        <mesh position={[0, wallHeight / 2, 0]} material={mats.ashlarWall}>
          <boxGeometry args={[cellSize, wallHeight, wallThickness]} />
        </mesh>
        {/* Sculpted gothic buttress pilaster + stone dado plinth */}
        <mesh position={[-cellSize / 2 + 0.28, wallHeight / 2, wallThickness / 2 + 0.2]} material={mats.carvedTrim}>
          <boxGeometry args={[0.56, wallHeight, 0.4]} />
        </mesh>
        <mesh position={[0, 0.36, wallThickness / 2 + 0.1]} material={mats.carvedTrim}>
          <boxGeometry args={[cellSize, 0.72, 0.2]} />
        </mesh>

        {showTomb ? (
          <mesh position={[0, 0.65, wallThickness / 2 + 0.45]} material={mats.darkBasalt}>
            <boxGeometry args={[2.9, 0.95, 0.8]} />
          </mesh>
        ) : (
          <>
            {showTapestry && (
              <mesh position={[0, 3.9, wallThickness / 2 + 0.12]} material={mats.crimsonTapestry}>
                <planeGeometry args={[1.35, 3.0]} />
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
  const interiorProps = useMemo(() => getRoomInteriorProps(room), [room]);
  const isOpenSky = room.type === 'start';
  const ringR = Math.min(halfX, halfZ) * 0.65;

  return (
    <group ref={groupRef} position={[room.center.x, room.center.y, room.center.z]}>
      {/* 1. RESTORED ORIGINAL INLAID MONASTERY FLOOR across the full multi-cell footprint! */}
      <mesh position={[0, -0.18, 0]} material={mats.flagstoneFloor}>
        <boxGeometry args={[widthX, 0.34, widthZ]} />
      </mesh>
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.floorAccent}>
        <ringGeometry args={[Math.max(2.2, ringR - 0.55), Math.max(2.75, ringR), 4]} />
      </mesh>

      {/* Castle foundation stone skirt STRICTLY on Ground Floor (elevation <= 0.5) — NEVER hangs into lower rooms! */}
      {room.elevation <= 0.5 && !hasRoomBelow && (
        <mesh position={[0, -5.4, 0]} material={mats.vaultStone}>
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
          {/* Ceiling slab strictly flush BELOW totalH (y = totalH - 0.30 .. totalH - 0.02) so it NEVER pokes through Floor 2! */}
          <mesh position={[0, totalH - 0.16, 0]} material={mats.vaultStone}>
            <boxGeometry args={[widthX, 0.28, widthZ]} />
          </mesh>
          {/* Transverse Gothic Vault Ribs spaced every 8m along the room! */}
          {Array.from({ length: Math.max(1, sx - 1) }).map((_, i) => (
            <mesh key={`rx_${i}`} position={[-halfX + (i + 1) * cellSize, totalH - 0.44, 0]} material={mats.carvedTrim}>
              <boxGeometry args={[0.56, 0.38, widthZ]} />
            </mesh>
          ))}
          {Array.from({ length: Math.max(1, sz - 1) }).map((_, i) => (
            <mesh key={`rz_${i}`} position={[0, totalH - 0.44, -halfZ + (i + 1) * cellSize]} material={mats.carvedTrim}>
              <boxGeometry args={[widthX, 0.38, 0.56]} />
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
          {/* Sculpted Central Stone Newel Column with stepped plinth, carved collar rings & iron wall torches */}
          <mesh position={[0, 0.35, 0]} material={mats.carvedTrim}>
            <cylinderGeometry args={[1.28, 1.42, 0.7, 10]} />
          </mesh>
          <mesh position={[0, wallHeight + 0.5, 0]} material={mats.carvedTrim}>
            <cylinderGeometry args={[0.98, 1.12, wallHeight * 2 - 1.0, 12]} />
          </mesh>
          {[2.2, 4.5, 6.8, 9.4, 11.8].map((ry, ri) => (
            <mesh key={`nr_${ri}`} position={[0, ry, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.darkBasalt}>
              <torusGeometry args={[1.08, 0.12, 6, 12]} />
            </mesh>
          ))}
          <IronWallTorch position={[0, 2.8, 1.06]} rotationY={0} mats={mats} />
          <IronWallTorch position={[0, 6.2, -1.06]} rotationY={Math.PI} mats={mats} />

          {Array.from({ length: 20 }).map((_, s) => {
            const ang = (s / 20) * Math.PI * 2 - Math.PI / 2;
            const nextAng = ((s + 1) / 20) * Math.PI * 2 - Math.PI / 2;
            const stepTop = (s + 1) * (wallHeight / 20);
            const rMid = 3.0;
            const rRail = 4.55;
            const x1 = Math.cos(ang) * rRail;
            const z1 = Math.sin(ang) * rRail;
            const y1 = stepTop + 0.92;
            const x2 = Math.cos(nextAng) * rRail;
            const z2 = Math.sin(nextAng) * rRail;
            const y2 = stepTop + wallHeight / 20 + 0.92;
            const segLen = Math.hypot(x2 - x1, y2 - y1, z2 - z1);
            const segYaw = Math.atan2(x2 - x1, z2 - z1);
            const segPitch = -Math.asin((y2 - y1) / Math.max(0.01, segLen));

            return (
              <group key={s}>
                <group
                  position={[Math.cos(ang) * rMid, stepTop - 0.2, Math.sin(ang) * rMid]}
                  rotation={[0, -ang, 0]}
                >
                  {/* Carved stone step block */}
                  <TiledBox size={[3.4, 0.38, 1.24]} tileSize={4} material={s % 2 === 0 ? mats.carvedTrim : mats.ashlarWall} />
                  {/* Molded projecting stone tread nosing lip */}
                  <mesh position={[0, 0.17, 0.04]} material={mats.carvedTrim}>
                    <boxGeometry args={[3.46, 0.08, 1.32]} />
                  </mesh>
                  {/* Underside tapered stone corbel bracket */}
                  <mesh position={[-0.35, -0.28, 0]} material={mats.darkBasalt}>
                    <boxGeometry args={[2.5, 0.18, 0.56]} />
                  </mesh>
                  {/* Outer wrought-iron baluster post + gilded brass collar & finial */}
                  <mesh position={[1.55, 0.62, 0]} material={mats.wroughtIron}>
                    <cylinderGeometry args={[0.048, 0.058, 1.06, 6]} />
                  </mesh>
                  <mesh position={[1.55, 0.64, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.gildedBronze}>
                    <torusGeometry args={[0.068, 0.02, 5, 8]} />
                  </mesh>
                  <mesh position={[1.55, 1.15, 0]} material={mats.gildedBronze}>
                    <sphereGeometry args={[0.062, 6, 6]} />
                  </mesh>
                </group>
                {/* Continuous angled wrought-iron spiral handrail bridging step s -> step s+1 */}
                {s < 19 && (
                  <mesh
                    position={[(x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2]}
                    rotation={[segPitch, segYaw, 0]}
                    material={mats.wroughtIron}
                  >
                    <boxGeometry args={[0.08, 0.07, segLen + 0.06]} />
                  </mesh>
                )}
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
          {/* Upper spiral shaft wrought-iron safety railing & stone curb (South, West, East edges) */}
          <mesh position={[0, wallHeight + 0.14, 4.45]} material={mats.carvedTrim}>
            <boxGeometry args={[9.0, 0.28, 0.24]} />
          </mesh>
          <mesh position={[0, wallHeight + 0.98, 4.45]} material={mats.wroughtIron}>
            <boxGeometry args={[9.0, 0.08, 0.1]} />
          </mesh>
          <mesh position={[-4.45, wallHeight + 0.14, 0]} material={mats.carvedTrim}>
            <boxGeometry args={[0.24, 0.28, 9.0]} />
          </mesh>
          <mesh position={[-4.45, wallHeight + 0.98, 0]} material={mats.wroughtIron}>
            <boxGeometry args={[0.1, 0.08, 9.0]} />
          </mesh>
          <mesh position={[4.45, wallHeight + 0.14, 0]} material={mats.carvedTrim}>
            <boxGeometry args={[0.24, 0.28, 9.0]} />
          </mesh>
          <mesh position={[4.45, wallHeight + 0.98, 0]} material={mats.wroughtIron}>
            <boxGeometry args={[0.1, 0.08, 9.0]} />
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
          {/* Towering Clustered Cathedral Nave Columns supporting the Upper Gallery (with sculpted plinths & capitals!) */}
          {Array.from({ length: Math.max(2, sx - 1) }).map((_, i) => {
            const cx = -halfX + 4.4 + (i * (widthX - 8.8)) / Math.max(1, sx - 2);
            return (
              <group key={`col_${i}`}>
                {[-halfZ + 4.1, halfZ - 4.1].map((cz, ci) => (
                  <group key={ci} position={[cx, 0, cz]}>
                    <mesh position={[0, 0.35, 0]} material={mats.darkBasalt}>
                      <boxGeometry args={[1.28, 0.7, 1.28]} />
                    </mesh>
                    <mesh position={[0, totalH / 2, 0]} material={mats.carvedTrim}>
                      <cylinderGeometry args={[0.45, 0.55, totalH, 8]} />
                    </mesh>
                    <mesh position={[0, wallHeight - 0.25, 0]} material={mats.carvedTrim}>
                      <boxGeometry args={[1.22, 0.45, 1.22]} />
                    </mesh>
                    <mesh position={[0, totalH - 0.4, 0]} material={mats.carvedTrim}>
                      <boxGeometry args={[1.28, 0.55, 1.28]} />
                    </mesh>
                  </group>
                ))}
              </group>
            );
          })}
          {/* Grand 18-Step Gothic Stone Staircase: molded treads, crimson carpet runner + brass stair rods,
              sloped stringer, wrought-iron balustrade, recessed under-stair blind arches & glowing newel lanterns! */}
          <group>
            {Array.from({ length: 18 }).map((_, s) => {
              const stepRise = wallHeight / 18;
              const stTop = (s + 1) * stepRise;
              const stX = -halfX + 4.2 + (17 - s) * 0.72;
              const stairZ = -halfZ + 5.6;
              return (
                <group key={`st_${s}`}>
                  {/* Solid stone step body */}
                  <mesh position={[stX, stTop / 2, stairZ]} material={s % 2 === 0 ? mats.carvedTrim : mats.ashlarWall}>
                    <boxGeometry args={[0.76, stTop, 2.8]} />
                  </mesh>
                  {/* Projecting carved stone tread nosing lip */}
                  <mesh position={[stX + 0.03, stTop - 0.035, stairZ]} material={mats.carvedTrim}>
                    <boxGeometry args={[0.82, 0.075, 2.88]} />
                  </mesh>
                  {/* Crimson velvet stair runner hugging tread & riser */}
                  <mesh position={[stX, stTop + 0.012, stairZ]} material={mats.crimsonTapestry}>
                    <boxGeometry args={[0.74, 0.024, 1.48]} />
                  </mesh>
                  <mesh position={[stX + 0.375, stTop - stepRise / 2, stairZ]} material={mats.crimsonTapestry}>
                    <boxGeometry args={[0.024, stepRise, 1.48]} />
                  </mesh>
                  {/* Gilded brass stair rod tucked into every step corner */}
                  <mesh position={[stX - 0.35, stTop + 0.03, stairZ]} rotation={[Math.PI / 2, 0, 0]} material={mats.gildedBronze}>
                    <cylinderGeometry args={[0.018, 0.018, 1.56, 6]} />
                  </mesh>
                  {/* Outer south stone curb + wrought-iron baluster every 2 steps */}
                  <mesh position={[stX, stTop + 0.12, stairZ + 1.38]} material={mats.darkBasalt}>
                    <boxGeometry args={[0.78, 0.24, 0.22]} />
                  </mesh>
                  {s % 2 === 0 && (
                    <group position={[stX, stTop + 0.66, stairZ + 1.38]}>
                      <mesh material={mats.wroughtIron}>
                        <cylinderGeometry args={[0.042, 0.052, 1.02, 6]} />
                      </mesh>
                      <mesh position={[0, 0.06, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.gildedBronze}>
                        <torusGeometry args={[0.062, 0.018, 5, 8]} />
                      </mesh>
                    </group>
                  )}
                  {/* Recessed Gothic Blind Arches along the tall outer south stone wall of the staircase */}
                  {s >= 5 && s % 3 === 0 && (
                    <group position={[stX, Math.max(0.95, stTop * 0.42), stairZ + 1.42]}>
                      <mesh material={mats.darkBasalt}>
                        <boxGeometry args={[1.32, Math.min(2.6, stTop * 0.68), 0.08]} />
                      </mesh>
                      <mesh position={[0, Math.min(1.3, stTop * 0.34), 0.04]} material={mats.carvedTrim}>
                        <boxGeometry args={[1.52, 0.16, 0.12]} />
                      </mesh>
                    </group>
                  )}
                </group>
              );
            })}
            {/* Continuous sloped wrought-iron handrail running from bottom newel to top newel */}
            {(() => {
              const runLen = 17 * 0.72;
              const diagLen = Math.hypot(runLen, wallHeight);
              const slopeAngle = Math.atan2(wallHeight, runLen);
              const midX = -halfX + 4.2 + (17 * 0.72) / 2;
              const midY = wallHeight / 2 + 1.18;
              const railZ = -halfZ + 6.98;
              return (
                <group>
                  <mesh position={[midX, midY, railZ]} rotation={[0, 0, -slopeAngle]} material={mats.wroughtIron}>
                    <boxGeometry args={[diagLen + 0.6, 0.1, 0.14]} />
                  </mesh>
                  <mesh position={[midX, midY - 0.14, railZ]} rotation={[0, 0, -slopeAngle]} material={mats.gildedBronze}>
                    <boxGeometry args={[diagLen + 0.4, 0.035, 0.08]} />
                  </mesh>
                  {/* Bottom & Top Carved Stone Newel Pillars crowned with Glowing Iron Lanterns */}
                  {[
                    { nx: -halfX + 4.2 + 17 * 0.72 + 0.55, ny: 0 },
                    { nx: -halfX + 4.2 - 0.45, ny: wallHeight },
                  ].map((np, ni) => (
                    <group key={ni} position={[np.nx, np.ny, railZ]}>
                      <mesh position={[0, 0.15, 0]} material={mats.darkBasalt}>
                        <boxGeometry args={[0.56, 0.3, 0.56]} />
                      </mesh>
                      <mesh position={[0, 0.75, 0]} material={mats.carvedTrim}>
                        <boxGeometry args={[0.38, 1.15, 0.38]} />
                      </mesh>
                      <mesh position={[0, 1.38, 0]} material={mats.darkBasalt}>
                        <boxGeometry args={[0.48, 0.14, 0.48]} />
                      </mesh>
                      <mesh position={[0, 1.62, 0]} material={mats.wroughtIron}>
                        <cylinderGeometry args={[0.14, 0.1, 0.32, 6]} />
                      </mesh>
                      <mesh position={[0, 1.64, 0]} material={mats.flameGlow}>
                        <sphereGeometry args={[0.1, 7, 7]} />
                      </mesh>
                      <mesh position={[0, 1.88, 0]} material={mats.wroughtIron}>
                        <coneGeometry args={[0.18, 0.22, 6]} />
                      </mesh>
                    </group>
                  ))}
                </group>
              );
            })()}
          </group>
          {/* Crimson Sanctuary Carpet Runner in Cathedrals & Grand Naves */}
          {(variant === 'colossal_cathedral' || variant === 'grand_nave_hall') && (
            <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.crimsonTapestry}>
              <planeGeometry args={[widthX - 10, 3.6]} />
            </mesh>
          )}
        </group>
      )}

      {/* 5. ARCHITECTURAL FLOOR ACCENTS (Fixed Starting Courtyard Bed & Runner, Egg Altars, Mouth Ring) */}
      {room.type === 'start' && (
        <group>
          {/* Fixed dark crimson courtyard runner leading straight to the single North Archway */}
          <mesh position={[0, 0.025, -2.6]} rotation={[-Math.PI / 2, 0, 0]} material={mats.crimsonTapestry}>
            <planeGeometry args={[3.4, 16.5]} />
          </mesh>
          {/* Weathered Dream Bedstead behind spawn — unmistakable always-the-same Starting Courtyard landmark! */}
          <group position={[0, 0, 6.4]}>
            <mesh position={[0, 0.28, 0]} material={mats.oakWood}>
              <boxGeometry args={[2.5, 0.36, 3.1]} />
            </mesh>
            <mesh position={[0, 0.56, 0]} material={mats.ashlarWall}>
              <boxGeometry args={[2.25, 0.28, 2.85]} />
            </mesh>
            <mesh position={[0, 1.05, 1.48]} material={mats.oakWood}>
              <boxGeometry args={[2.6, 1.5, 0.18]} />
            </mesh>
            <mesh position={[0, 0.72, -1.48]} material={mats.oakWood}>
              <boxGeometry args={[2.6, 0.85, 0.18]} />
            </mesh>
            <mesh position={[-0.52, 0.76, 1.02]} material={mats.carvedTrim}>
              <boxGeometry args={[0.8, 0.18, 0.52]} />
            </mesh>
            <mesh position={[0.52, 0.76, 1.02]} material={mats.carvedTrim}>
              <boxGeometry args={[0.8, 0.18, 0.52]} />
            </mesh>
          </group>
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
            <mesh key={idx} position={[0, tier.y, 0]} material={idx % 2 === 0 ? mats.carvedTrim : mats.ashlarWall}>
              <boxGeometry args={[tier.w, tier.h, tier.w]} />
            </mesh>
          ))}
          <mesh position={[0, 1.22, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.gildedBronze}>
            <ringGeometry args={[0.9, 1.25, 16]} />
          </mesh>
        </group>
      )}

      {room.type === 'mouth_room' && (
        <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.darkBasalt}>
          <ringGeometry args={[1.65, 3.3, 16]} />
        </mesh>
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
          {[-6.5, 6.5].map((gx, gi) => (
            <CustomModel
              key={`cg_${gi}`}
              name="gibbet_cage"
              position={[gx, 6.2, 2.5]}
              targetHeight={2.6}
              anchor="top"
            />
          ))}
        </group>
      )}

      {(variant === 'long_corridor' || variant === 'north_corridor') && (
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.crimsonTapestry}>
          <planeGeometry args={sx > sz ? [widthX - 2, 2.2] : [2.2, widthZ - 2]} />
        </mesh>
      )}

      {(variant === 'weeping_cloister' || variant === 'great_cloister' || variant === 'sanctuary_apse') && (
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.crimsonTapestry}>
          <planeGeometry args={[Math.max(3, widthX - 8), 2.8]} />
        </mesh>
      )}

      {/* 6. COLLISION-SYNCED, PORTAL-CLEAR, NON-OVERLAPPING 3D INTERIOR PROPS (Custom Blender .glb + Matched Gothic Craft!) */}
      {interiorProps.map((prop: RoomInteriorProp, idx: number) => {
        if (prop.kind === 'bookshelf') {
          return (
            <CustomModel
              key={`ip_${idx}`}
              name="gothic_bookshelf"
              position={[prop.x, prop.y, prop.z]}
              rotation={[0, prop.rotY, 0]}
              targetHeight={prop.h}
              anchor="bottom"
            />
          );
        }
        if (prop.kind === 'pew') {
          return (
            <CustomModel
              key={`ip_${idx}`}
              name="cathedral_pew"
              position={[prop.x, prop.y, prop.z]}
              rotation={[0, prop.rotY, 0]}
              targetHeight={1.08}
              anchor="bottom"
            />
          );
        }
        if (prop.kind === 'desk') {
          return (
            <group key={`ip_${idx}`} position={[prop.x, prop.y, prop.z]} rotation={[0, prop.rotY, 0]}>
              {/* Carved gothic scholar desk matching the user's dark-oak & brass intricacy */}
              <mesh position={[0, 0.86, 0]} material={mats.oakWood}>
                <boxGeometry args={[1.82, 0.1, 0.96]} />
              </mesh>
              <mesh position={[0, 0.92, 0]} material={mats.crimsonTapestry}>
                <boxGeometry args={[1.1, 0.015, 0.64]} />
              </mesh>
              <mesh position={[-0.76, 0.42, 0]} material={mats.oakWood}>
                <boxGeometry args={[0.16, 0.84, 0.82]} />
              </mesh>
              <mesh position={[0.76, 0.42, 0]} material={mats.oakWood}>
                <boxGeometry args={[0.16, 0.84, 0.82]} />
              </mesh>
              <mesh position={[0, 0.22, -0.25]} material={mats.oakWood}>
                <boxGeometry args={[1.5, 0.08, 0.08]} />
              </mesh>
              {/* Brass corner brackets + inkwell + stacked tomes + open parchment scroll + candle */}
              <mesh position={[-0.18, 0.94, 0.05]} rotation={[0, 0.14, 0]} material={mats.parchment}>
                <boxGeometry args={[0.52, 0.025, 0.36]} />
              </mesh>
              <mesh position={[-0.62, 0.96, -0.18]} rotation={[0, 0.18, 0]} material={mats.crimsonTapestry}>
                <boxGeometry args={[0.28, 0.08, 0.36]} />
              </mesh>
              <mesh position={[-0.6, 1.03, -0.17]} rotation={[0, -0.1, 0]} material={mats.bookcaseFront}>
                <boxGeometry args={[0.24, 0.06, 0.32]} />
              </mesh>
              <mesh position={[0.28, 0.96, -0.2]} material={mats.wroughtIron}>
                <cylinderGeometry args={[0.04, 0.05, 0.09, 6]} />
              </mesh>
              <mesh position={[0.58, 1.04, -0.18]} material={mats.gildedBronze}>
                <cylinderGeometry args={[0.06, 0.09, 0.08, 8]} />
              </mesh>
              <mesh position={[0.58, 1.18, -0.18]} material={mats.parchment}>
                <cylinderGeometry args={[0.035, 0.042, 0.22, 6]} />
              </mesh>
              <mesh position={[0.58, 1.32, -0.18]} material={mats.flameGlow}>
                <sphereGeometry args={[0.055, 5, 5]} />
              </mesh>
              <mesh position={[0, 0.25, 0.68]} material={mats.oakWood}>
                <cylinderGeometry args={[0.24, 0.2, 0.48, 8]} />
              </mesh>
            </group>
          );
        }
        if (prop.kind === 'candelabra') {
          return (
            <CustomModel
              key={`ip_${idx}`}
              name="floor_candelabra"
              position={[prop.x, prop.y, prop.z]}
              targetHeight={2.3}
              anchor="bottom"
            />
          );
        }
        if (prop.kind === 'pulpit') {
          return (
            <group key={`ip_${idx}`} position={[prop.x, prop.y, prop.z]} rotation={[0, prop.rotY, 0]}>
              <mesh position={[0, 0.1, 0]} material={mats.carvedTrim}>
                <boxGeometry args={[1.06, 0.2, 0.92]} />
              </mesh>
              <mesh position={[0, 0.78, 0]} material={mats.oakWood}>
                <boxGeometry args={[0.84, 1.24, 0.72]} />
              </mesh>
              <mesh position={[0, 1.44, 0]} rotation={[0.26, 0, 0]} material={mats.oakWood}>
                <boxGeometry args={[1.02, 0.1, 0.78]} />
              </mesh>
              <mesh position={[0, 1.52, 0]} rotation={[0.26, 0, 0]} material={mats.crimsonTapestry}>
                <boxGeometry args={[0.76, 0.03, 0.56]} />
              </mesh>
              <mesh position={[0, 1.56, 0]} rotation={[0.26, 0, 0]} material={mats.parchment}>
                <boxGeometry args={[0.62, 0.07, 0.44]} />
              </mesh>
            </group>
          );
        }
        if (prop.kind === 'dais') {
          return (
            <group key={`ip_${idx}`} position={[prop.x, prop.y, prop.z]}>
              <mesh position={[0, 0.14, 0]} material={mats.carvedTrim}>
                <cylinderGeometry args={[2.7, 3.0, 0.28, 12]} />
              </mesh>
              <mesh position={[0, 0.3, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.gildedBronze}>
                <ringGeometry args={[1.9, 2.3, 12]} />
              </mesh>
            </group>
          );
        }
        if (prop.kind === 'astrolabe') {
          return (
            <CustomModel
              key={`ip_${idx}`}
              name="astrolabe"
              position={[prop.x, prop.y, prop.z]}
              targetHeight={2.35}
              anchor="bottom"
            />
          );
        }
        if (prop.kind === 'brazier') {
          return (
            <CustomModel
              key={`ip_${idx}`}
              name="brazier"
              position={[prop.x, prop.y, prop.z]}
              targetHeight={1.68}
              anchor="bottom"
            />
          );
        }
        if (prop.kind === 'barrel') {
          return (
            <group key={`ip_${idx}`} position={[prop.x, prop.y, prop.z]}>
              <mesh position={[0, 0.56, 0]} material={mats.oakWood}>
                <cylinderGeometry args={[0.42, 0.46, 1.12, 12]} />
              </mesh>
              <mesh position={[0, 0.56, 0]} scale={[1.06, 0.55, 1.06]} material={mats.oakWood}>
                <sphereGeometry args={[0.45, 12, 8]} />
              </mesh>
              {[0.18, 0.42, 0.72, 0.94].map((by, bi) => (
                <mesh key={bi} position={[0, by, 0]} material={mats.wroughtIron}>
                  <cylinderGeometry args={[0.47, 0.47, 0.055, 12]} />
                </mesh>
              ))}
              <mesh position={[0, 1.12, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.wroughtIron}>
                <torusGeometry args={[0.41, 0.025, 5, 12]} />
              </mesh>
            </group>
          );
        }
        if (prop.kind === 'crate') {
          return (
            <group key={`ip_${idx}`} position={[prop.x, prop.y + 0.48, prop.z]}>
              <mesh material={mats.oakWood}>
                <boxGeometry args={[0.88, 0.88, 0.88]} />
              </mesh>
              <mesh position={[0, 0.44, 0]} material={mats.oakWood}>
                <boxGeometry args={[0.98, 0.09, 0.98]} />
              </mesh>
              <mesh position={[0, -0.44, 0]} material={mats.oakWood}>
                <boxGeometry args={[0.98, 0.09, 0.98]} />
              </mesh>
              {[
                [-0.45, -0.45],
                [0.45, -0.45],
                [-0.45, 0.45],
                [0.45, 0.45],
              ].map(([cx, cz], ci) => (
                <mesh key={ci} position={[cx, 0, cz]} material={mats.wroughtIron}>
                  <boxGeometry args={[0.09, 0.96, 0.09]} />
                </mesh>
              ))}
              <mesh position={[0, 0, 0.46]} rotation={[0, 0, 0.78]} material={mats.wroughtIron}>
                <boxGeometry args={[1.05, 0.07, 0.035]} />
              </mesh>
              <mesh position={[0, 0, -0.46]} rotation={[0, 0, -0.78]} material={mats.wroughtIron}>
                <boxGeometry args={[1.05, 0.07, 0.035]} />
              </mesh>
            </group>
          );
        }
        if (prop.kind === 'table') {
          return (
            <CustomModel
              key={`ip_${idx}`}
              name="banquet_table"
              position={[prop.x, prop.y, prop.z]}
              targetHeight={1.42}
              anchor="bottom"
            />
          );
        }
        return null;
      })}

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
