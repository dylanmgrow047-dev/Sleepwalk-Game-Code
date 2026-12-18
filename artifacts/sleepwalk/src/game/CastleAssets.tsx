import type { ReactNode } from 'react';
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
  crimsonTapestry: THREE.MeshStandardMaterial;
  lancetGlass: THREE.MeshStandardMaterial;
  gildedBronze: THREE.MeshStandardMaterial;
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
  tex.repeat.set(2, 1);
  return tex;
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
  tex.repeat.set(3, 3);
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
    textures: [ashlarTex, flagstoneTex, lancetTex],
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
      {/* Upper masonry spandrel above pointed arch */}
      <mesh position={[0, openH + lintelH / 2, 0]} material={mats.ashlarWall}>
        <boxGeometry args={[width + 0.6, lintelH, thickness]} />
      </mesh>
      {/* Molded gothic stone hood-molding cornice */}
      <mesh position={[0, openH + 0.24, 0]} material={mats.carvedTrim}>
        <boxGeometry args={[width + 1.15, 0.34, thickness + 0.34]} />
      </mesh>
      {/* Angled Gothic Pointed Arch Voussoir Shoulders */}
      <mesh position={[-halfW + 0.52, openH - 0.38, 0]} rotation={[0, 0, -0.58]} material={mats.carvedTrim}>
        <boxGeometry args={[1.35, 0.42, thickness + 0.22]} />
      </mesh>
      <mesh position={[halfW - 0.52, openH - 0.38, 0]} rotation={[0, 0, 0.58]} material={mats.carvedTrim}>
        <boxGeometry args={[1.35, 0.42, thickness + 0.22]} />
      </mesh>
      {/* Carved Central Keystone */}
      <mesh position={[0, openH + 0.08, 0]} material={mats.carvedTrim}>
        <boxGeometry args={[0.52, 0.68, thickness + 0.38]} />
      </mesh>

      {/* Twin Clustered Gothic Jamb Shafts with Plinths & Capitals */}
      {[-halfW - 0.16, halfW + 0.16].map((jx, idx) => (
        <group key={idx} position={[jx, 0, 0]}>
          {/* Stepped stone plinth */}
          <mesh position={[0, 0.32, 0]} material={mats.carvedTrim}>
            <boxGeometry args={[0.72, 0.64, thickness + 0.32]} />
          </mesh>
          {/* Main square pier */}
          <mesh position={[0, openH / 2, 0]} material={mats.carvedTrim}>
            <boxGeometry args={[0.54, openH, thickness + 0.18]} />
          </mesh>
          {/* Attached cylindrical gothic colonnette shafts on both faces */}
          <mesh position={[0, openH / 2, thickness / 2 + 0.1]} material={mats.carvedTrim}>
            <cylinderGeometry args={[0.14, 0.16, openH - 0.6, 8]} />
          </mesh>
          <mesh position={[0, openH / 2, -thickness / 2 - 0.1]} material={mats.carvedTrim}>
            <cylinderGeometry args={[0.14, 0.16, openH - 0.6, 8]} />
          </mesh>
          {/* Carved capital */}
          <mesh position={[0, openH - 0.24, 0]} material={mats.carvedTrim}>
            <boxGeometry args={[0.78, 0.42, thickness + 0.36]} />
          </mesh>
        </group>
      ))}

      {/* HALF-LOWERED WROUGHT-IRON CASTLE PORTCULLIS — Press C to crouch underneath! */}
      {isCrouchPortcullis && (
        <group>
          {/* Horizontal iron crossbars */}
          {[1.48, 2.35, 3.25, 4.1].map((py, i) => (
            <mesh key={i} position={[0, py, 0]} material={mats.wroughtIron}>
              <boxGeometry args={[width + 0.1, 0.14, 0.16]} />
            </mesh>
          ))}
          {/* Vertical iron spears with sharp bottom spikes hovering at y = 1.38m */}
          {Array.from({ length: 7 }).map((_, i) => {
            const px = -halfW + 0.35 + (i * (width - 0.7)) / 6;
            return (
              <group key={i} position={[px, 0, 0]}>
                <mesh position={[0, 2.95, 0]} material={mats.wroughtIron}>
                  <cylinderGeometry args={[0.055, 0.055, 3.1, 6]} />
                </mesh>
                <mesh position={[0, 1.34, 0]} rotation={[Math.PI, 0, 0]} material={mats.wroughtIron}>
                  <coneGeometry args={[0.085, 0.24, 6]} />
                </mesh>
              </group>
            );
          })}
        </group>
      )}
    </group>
  );
}

/**
 * Forged Wrought-Iron Wall Torch Sconce with glowing amber flame (0 point lights, pure crisp emissive).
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
      <mesh position={[0, 0, 0.06]} material={mats.wroughtIron}>
        <boxGeometry args={[0.16, 0.52, 0.08]} />
      </mesh>
      <mesh position={[0, -0.05, 0.24]} rotation={[0.42, 0, 0]} material={mats.wroughtIron}>
        <cylinderGeometry args={[0.04, 0.03, 0.44, 6]} />
      </mesh>
      <mesh position={[0, 0.18, 0.34]} material={mats.wroughtIron}>
        <cylinderGeometry args={[0.16, 0.08, 0.24, 6]} />
      </mesh>
      <mesh position={[0, 0.38, 0.34]}>
        <dodecahedronGeometry args={[0.16, 0]} />
        <meshBasicMaterial color="#ffc46b" />
      </mesh>
    </group>
  );
}

/**
 * Hanging Forged-Iron Cathedral Ring Chandelier with warm candle tapers.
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
      {/* Iron suspension chain */}
      <mesh position={[0, 1.35, 0]} material={mats.wroughtIron}>
        <cylinderGeometry args={[0.045, 0.045, 2.7, 6]} />
      </mesh>
      {/* Iron wheel ring */}
      <mesh rotation={[Math.PI / 2, 0, 0]} material={mats.wroughtIron}>
        <torusGeometry args={[1.45, 0.08, 6, 16]} />
      </mesh>
      {/* Cross iron spokes */}
      <mesh material={mats.wroughtIron}>
        <boxGeometry args={[2.9, 0.06, 0.08]} />
      </mesh>
      <mesh material={mats.wroughtIron}>
        <boxGeometry args={[0.08, 0.06, 2.9]} />
      </mesh>
      {/* 8 glowing wax candle tapers around the ring */}
      {Array.from({ length: 8 }).map((_, i) => {
        const a = (i / 8) * Math.PI * 2;
        return (
          <group key={i} position={[Math.cos(a) * 1.45, 0.2, Math.sin(a) * 1.45]}>
            <mesh>
              <cylinderGeometry args={[0.045, 0.05, 0.28, 6]} />
              <meshStandardMaterial color="#ece2cc" roughness={0.85} />
            </mesh>
            <mesh position={[0, 0.2, 0]}>
              <sphereGeometry args={[0.07, 6, 6]} />
              <meshBasicMaterial color="#ffd788" />
            </mesh>
          </group>
        );
      })}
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
          <mesh key={i} position={[px, ph / 2, pz]} material={mats.ashlarWall}>
            <boxGeometry args={[0.72, ph, 0.72]} />
          </mesh>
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
          <mesh position={[-sideOff, wallHeight / 2, 0]} material={mats.ashlarWall}>
            <boxGeometry args={[segW, wallHeight, wallThickness]} />
          </mesh>
          <mesh position={[sideOff, wallHeight / 2, 0]} material={mats.ashlarWall}>
            <boxGeometry args={[segW, wallHeight, wallThickness]} />
          </mesh>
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
          <mesh position={[-cellSize / 2 + 0.36, wallHeight / 2, 0]} material={mats.ashlarWall}>
            <boxGeometry args={[0.72, wallHeight, wallThickness + 0.1]} />
          </mesh>
          <mesh position={[0, wallHeight - 0.38, 0]} material={mats.carvedTrim}>
            <boxGeometry args={[cellSize, 0.76, wallThickness + 0.14]} />
          </mesh>
        </group>
      );
    }

    // Sealed 8m Gothic Castle Wall Bay (buttresses, dado plinth, lancet stained-glass window, torches/tapestries/tombs!)
    const showTapestry = (variant === 'colossal_cathedral' || variant === 'grand_nave_hall' || variant === 'sanctuary_apse') && ci % 2 === 0;
    const showTomb = (variant === 'dungeon_cellblock' || variant === 'sacrificial_hall' || variant === 'cistern_vault') && fo === 0 && ci % 2 === 0;

    return (
      <group key={`${dir}_${ci}_${fo}`} position={[localX, localY, localZ]} rotation={[0, rotY, 0]}>
        <mesh position={[0, wallHeight / 2, 0]} material={mats.ashlarWall}>
          <boxGeometry args={[cellSize, wallHeight, wallThickness]} />
        </mesh>
        {/* Stepped stone dado plinth */}
        <mesh position={[0, 0.4, wallThickness / 2 + 0.12]} material={mats.carvedTrim}>
          <boxGeometry args={[cellSize - 0.2, 0.8, 0.22]} />
        </mesh>
        {/* Gothic cornice */}
        <mesh position={[0, wallHeight - 0.34, wallThickness / 2 + 0.12]} material={mats.carvedTrim}>
          <boxGeometry args={[cellSize, 0.42, 0.28]} />
        </mesh>
        {/* Flanking gothic buttress pilasters */}
        <mesh position={[-cellSize / 2 + 0.28, wallHeight / 2, wallThickness / 2 + 0.2]} material={mats.carvedTrim}>
          <boxGeometry args={[0.56, wallHeight - 0.4, 0.42]} />
        </mesh>
        <mesh position={[cellSize / 2 - 0.28, wallHeight / 2, wallThickness / 2 + 0.2]} material={mats.carvedTrim}>
          <boxGeometry args={[0.56, wallHeight - 0.4, 0.42]} />
        </mesh>

        {showTomb ? (
          <group position={[0, 0, wallThickness / 2 + 0.1]}>
            <mesh position={[0, 0.65, 0.4]} material={mats.darkBasalt}>
              <boxGeometry args={[2.9, 0.9, 0.78]} />
            </mesh>
            <mesh position={[0, 1.18, 0.4]} material={mats.carvedTrim}>
              <boxGeometry args={[3.15, 0.18, 0.88]} />
            </mesh>
            <IronWallTorch position={[0, 3.0, 0]} mats={mats} />
          </group>
        ) : (
          <group position={[0, 0, wallThickness / 2 + 0.06]}>
            {/* Tall Gothic Stained-Glass Lancet Window */}
            <mesh position={[0, 3.8, 0.04]} material={mats.lancetGlass}>
              <planeGeometry args={[1.9, 3.5]} />
            </mesh>
            <mesh position={[-1.02, 3.8, 0.1]} material={mats.carvedTrim}>
              <boxGeometry args={[0.22, 3.7, 0.2]} />
            </mesh>
            <mesh position={[1.02, 3.8, 0.1]} material={mats.carvedTrim}>
              <boxGeometry args={[0.22, 3.7, 0.2]} />
            </mesh>
            <mesh position={[0, 5.65, 0.12]} material={mats.carvedTrim}>
              <boxGeometry args={[2.35, 0.3, 0.24]} />
            </mesh>
            <mesh position={[0, 3.8, 0.1]} material={mats.wroughtIron}>
              <boxGeometry args={[0.07, 3.5, 0.07]} />
            </mesh>
            {showTapestry && (
              <group position={[2.45, 3.9, 0.14]}>
                <mesh material={mats.crimsonTapestry}>
                  <planeGeometry args={[1.05, 2.8]} />
                </mesh>
              </group>
            )}
            {ci % 2 === 0 && <IronWallTorch position={[-2.4, 2.7, 0.04]} mats={mats} />}
          </group>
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
    <group position={[room.center.x, room.center.y, room.center.z]}>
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
                <mesh material={s % 2 === 0 ? mats.carvedTrim : mats.ashlarWall}>
                  <boxGeometry args={[3.4, 0.4, 1.25]} />
                </mesh>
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
          {/* Tall Oak Bookshelves in Mezzanine Library */}
          {variant === 'mezzanine_library' && (
            <group>
              {[-6, 0, 6].map((bx, i) => (
                <mesh key={i} position={[bx, 2.1, halfZ - 1.4]} material={mats.oakWood}>
                  <boxGeometry args={[3.4, 4.2, 0.9]} />
                </mesh>
              ))}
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
            </group>
          ))}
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
