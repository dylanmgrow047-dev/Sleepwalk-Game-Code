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
 * Brand-New Bloodborne Chalice Dungeon × Dark Souls Gothic Castle Chunk.
 * Snaps cleanly on CELL_SIZE = 16, WALL_HEIGHT = 7.4 with zero overlap, intricate castle walls,
 * gothic pointed archways, crouch-under portcullises, vaulted groin ceilings, and ruined sky viaducts.
 */
export function CastleChunkMesh({
  room,
  mats,
  cellSize,
  wallHeight,
  doorwayWidth,
  wallThickness,
  crouchEdges,
  openEdges,
  hasRoomAbove,
  hasRoomBelow,
}: {
  room: DreamRoom;
  mats: CastleMaterials;
  cellSize: number;
  wallHeight: number;
  doorwayWidth: number;
  wallThickness: number;
  crouchEdges: Set<string>;
  openEdges: Set<string>;
  hasRoomAbove: boolean;
  hasRoomBelow: boolean;
}) {
  const half = cellSize / 2;
  const segW = (cellSize - doorwayWidth) / 2;
  const sideOffset = (doorwayWidth + segW) / 2;
  const variant = room.variant ?? room.type;
  const isStair = !!(room.connections.up || room.connections.down);

  const edgeKeyOf = (neighborId?: string) => {
    if (!neighborId) return '';
    return room.id < neighborId ? `${room.id}|${neighborId}` : `${neighborId}|${room.id}`;
  };
  const isCrouchDir = (neighborId?: string) => {
    const k = edgeKeyOf(neighborId);
    return !!k && crouchEdges.has(k);
  };
  const isOpenDir = (neighborId?: string) => {
    const k = edgeKeyOf(neighborId);
    return !!k && openEdges.has(k);
  };

  // === CHUNK: RUINED SKY VIADUCT (JUMPABLE CLOUD CHASM) ===
  if (room.isCloud) {
    const ledgeLen = half - 5.2;
    const ledgeCenter = 5.2 + ledgeLen / 2;
    return (
      <group position={[room.center.x, room.center.y, room.center.z]}>
        {/* Central Cloud-Shrouded Ruined Castle Bridge Island */}
        <mesh position={[0, -0.5, 0]} material={mats.flagstoneFloor}>
          <boxGeometry args={[6.2, 0.9, 6.2]} />
        </mesh>
        <mesh position={[0, -0.1, 0]} material={mats.carvedTrim}>
          <boxGeometry args={[6.6, 0.25, 6.6]} />
        </mesh>
        <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.gildedBronze}>
          <ringGeometry args={[1.6, 2.05, 8]} />
        </mesh>

        {/* Billowing clouds cradling the ruined bridge span */}
        {[
          [-3.1, -0.85, -3.1],
          [3.1, -0.85, -3.1],
          [-3.1, -0.85, 3.1],
          [3.1, -0.85, 3.1],
          [0, -1.5, 0],
        ].map(([cx, cy, cz], i) => (
          <mesh key={i} position={[cx, cy, cz]} material={mats.cloud}>
            <dodecahedronGeometry args={[1.7, 0]} />
          </mesh>
        ))}

        {/* Ruined Gothic Viaduct Corner Piers & Broken Parapets */}
        {[
          [-2.8, -2.8, 3.8],
          [2.8, -2.8, 5.1],
          [-2.8, 2.8, 2.9],
          [2.8, 2.8, 4.4],
        ].map(([px, pz, ph], i) => (
          <group key={i} position={[px, 0, pz]}>
            <mesh position={[0, 0.35, 0]} material={mats.carvedTrim}>
              <boxGeometry args={[0.92, 0.7, 0.92]} />
            </mesh>
            <mesh position={[0, ph / 2, 0]} material={mats.ashlarWall}>
              <boxGeometry args={[0.68, ph, 0.68]} />
            </mesh>
          </group>
        ))}

        {/* Ruined Castle Takeoff Bridge Ledges (jump across the open sky chasm!) */}
        {room.connections.north && (
          <group position={[0, 0, -ledgeCenter]}>
            <mesh position={[0, -0.4, 0]} material={mats.flagstoneFloor}>
              <boxGeometry args={[4.6, 0.8, ledgeLen]} />
            </mesh>
            <mesh position={[-2.15, 0.45, 0]} material={mats.carvedTrim}>
              <boxGeometry args={[0.35, 0.9, ledgeLen]} />
            </mesh>
            <mesh position={[2.15, 0.45, 0]} material={mats.carvedTrim}>
              <boxGeometry args={[0.35, 0.9, ledgeLen]} />
            </mesh>
          </group>
        )}
        {room.connections.south && (
          <group position={[0, 0, ledgeCenter]}>
            <mesh position={[0, -0.4, 0]} material={mats.flagstoneFloor}>
              <boxGeometry args={[4.6, 0.8, ledgeLen]} />
            </mesh>
            <mesh position={[-2.15, 0.45, 0]} material={mats.carvedTrim}>
              <boxGeometry args={[0.35, 0.9, ledgeLen]} />
            </mesh>
            <mesh position={[2.15, 0.45, 0]} material={mats.carvedTrim}>
              <boxGeometry args={[0.35, 0.9, ledgeLen]} />
            </mesh>
          </group>
        )}
        {room.connections.east && (
          <group position={[ledgeCenter, 0, 0]}>
            <mesh position={[0, -0.4, 0]} material={mats.flagstoneFloor}>
              <boxGeometry args={[ledgeLen, 0.8, 4.6]} />
            </mesh>
            <mesh position={[0, 0.45, -2.15]} material={mats.carvedTrim}>
              <boxGeometry args={[ledgeLen, 0.9, 0.35]} />
            </mesh>
            <mesh position={[0, 0.45, 2.15]} material={mats.carvedTrim}>
              <boxGeometry args={[ledgeLen, 0.9, 0.35]} />
            </mesh>
          </group>
        )}
        {room.connections.west && (
          <group position={[-ledgeCenter, 0, 0]}>
            <mesh position={[0, -0.4, 0]} material={mats.flagstoneFloor}>
              <boxGeometry args={[ledgeLen, 0.8, 4.6]} />
            </mesh>
            <mesh position={[0, 0.45, -2.15]} material={mats.carvedTrim}>
              <boxGeometry args={[ledgeLen, 0.9, 0.35]} />
            </mesh>
            <mesh position={[0, 0.45, 2.15]} material={mats.carvedTrim}>
              <boxGeometry args={[ledgeLen, 0.9, 0.35]} />
            </mesh>
          </group>
        )}
      </group>
    );
  }

  // === INTRICATE GOTHIC CASTLE WALL RENDERER ===
  const renderCastleWall = (dir: 'north' | 'south' | 'east' | 'west', neighborId?: string) => {
    const hasConn = !!neighborId;
    const isNS = dir === 'north' || dir === 'south';
    const pos: [number, number, number] = isNS
      ? [0, 0, dir === 'north' ? -half : half]
      : [dir === 'west' ? -half : half, 0, 0];
    const rotY = isNS ? (dir === 'north' ? 0 : Math.PI) : dir === 'west' ? Math.PI / 2 : -Math.PI / 2;

    // MERGED OPEN CATHEDRAL EDGE -> No dividing wall! Just a soaring gothic transverse nave arch overhead!
    if (hasConn && isOpenDir(neighborId)) {
      return (
        <group key={dir} position={pos} rotation={[0, rotY, 0]}>
          <mesh position={[0, wallHeight - 0.45, 0]} material={mats.carvedTrim}>
            <boxGeometry args={[cellSize, 0.9, 0.72]} />
          </mesh>
        </group>
      );
    }

    // OPEN-AIR CLIFFSIDE LOOKOUT BALCONY -> Low crenellated gothic stone parapet overlooking the clouds & floating towers!
    if (!hasConn && (variant === 'cliffside_lookout' || variant === 'bell_belfry') && (!room.lookoutDir || room.lookoutDir === dir)) {
      return (
        <group key={dir} position={pos} rotation={[0, rotY, 0]}>
          {/* Low stone balcony parapet wall */}
          <mesh position={[0, 0.58, 0]} material={mats.carvedTrim}>
            <boxGeometry args={[cellSize, 1.16, wallThickness]} />
          </mesh>
          {/* Crenellated stone merlons */}
          {[-6, -3, 0, 3, 6].map((mx, mi) => (
            <mesh key={mi} position={[mx, 1.32, 0]} material={mats.carvedTrim}>
              <boxGeometry args={[1.1, 0.42, wallThickness + 0.14]} />
            </mesh>
          ))}
          {/* Framing stone lookout columns at left & right edges */}
          {[-half + 0.85, half - 0.85].map((cx, ci) => (
            <mesh key={ci} position={[cx, wallHeight / 2, 0]} material={mats.ashlarWall}>
              <boxGeometry args={[1.1, wallHeight, wallThickness + 0.12]} />
            </mesh>
          ))}
          {/* Upper gothic lookout lintel */}
          <mesh position={[0, wallHeight - 0.42, 0]} material={mats.carvedTrim}>
            <boxGeometry args={[cellSize, 0.84, wallThickness + 0.16]} />
          </mesh>
        </group>
      );
    }

    if (!hasConn) {
      const showTapestry = room.type === 'grand_hall' || room.type === 'exit_room' || room.type === 'egg_room';
      const showCryptTomb = room.type === 'catacomb' || room.type === 'mouth_room';

      return (
        <group key={dir} position={pos} rotation={[0, rotY, 0]}>
          {/* Solid Ashlar Castle Masonry Wall */}
          <mesh position={[0, wallHeight / 2, 0]} material={mats.ashlarWall}>
            <boxGeometry args={[cellSize, wallHeight, wallThickness]} />
          </mesh>
          {/* Heavy Stepped Stone Dado Plinth + Molded Stringcourse */}
          <mesh position={[0, 0.42, wallThickness / 2 + 0.12]} material={mats.carvedTrim}>
            <boxGeometry args={[cellSize - 0.6, 0.84, 0.24]} />
          </mesh>
          <mesh position={[0, 1.85, wallThickness / 2 + 0.08]} material={mats.carvedTrim}>
            <boxGeometry args={[cellSize - 0.6, 0.2, 0.18]} />
          </mesh>
          {/* Upper Gothic Corbel Cornice */}
          <mesh position={[0, wallHeight - 0.35, wallThickness / 2 + 0.14]} material={mats.carvedTrim}>
            <boxGeometry args={[cellSize - 0.4, 0.44, 0.32]} />
          </mesh>

          {/* 3-Bay Gothic Buttress Pilasters dividing the wall into cathedral bays */}
          {[-5.2, -2.0, 2.0, 5.2].map((bx, i) => (
            <group key={i} position={[bx, 0, wallThickness / 2 + 0.22]}>
              <mesh position={[0, wallHeight / 2, 0]} material={mats.carvedTrim}>
                <boxGeometry args={[0.56, wallHeight - 0.5, 0.44]} />
              </mesh>
              <mesh position={[0, 0.48, 0.08]} material={mats.carvedTrim}>
                <boxGeometry args={[0.76, 0.96, 0.54]} />
              </mesh>
              <mesh position={[0, wallHeight - 0.65, 0.06]} material={mats.carvedTrim}>
                <boxGeometry args={[0.78, 0.42, 0.54]} />
              </mesh>
            </group>
          ))}

          {/* Center Bay Feature: Gothic Lancet Window, Crimson Castle Banner, or Crypt Sarcophagus */}
          {showCryptTomb ? (
            <group position={[0, 0, wallThickness / 2 + 0.1]}>
              {/* Recessed Stone Sarcophagus Tomb */}
              <mesh position={[0, 0.72, 0.42]} material={mats.darkBasalt}>
                <boxGeometry args={[3.1, 1.0, 0.82]} />
              </mesh>
              <mesh position={[0, 1.28, 0.42]} material={mats.carvedTrim}>
                <boxGeometry args={[3.35, 0.2, 0.92]} />
              </mesh>
              {/* Pointed dark recess arch above tomb */}
              <mesh position={[0, 3.6, 0.04]} material={mats.darkBasalt}>
                <boxGeometry args={[2.4, 3.4, 0.08]} />
              </mesh>
              <IronWallTorch position={[-3.6, 3.1, 0]} mats={mats} />
              <IronWallTorch position={[3.6, 3.1, 0]} mats={mats} />
            </group>
          ) : (
            <group position={[0, 0, wallThickness / 2 + 0.06]}>
              {/* Tall Gothic Stained-Glass Lancet Window with Iron Muntin Frame */}
              <mesh position={[0, 4.15, 0.04]} material={mats.lancetGlass}>
                <planeGeometry args={[2.2, 4.0]} />
              </mesh>
              <mesh position={[-1.18, 4.15, 0.1]} material={mats.carvedTrim}>
                <boxGeometry args={[0.24, 4.2, 0.22]} />
              </mesh>
              <mesh position={[1.18, 4.15, 0.1]} material={mats.carvedTrim}>
                <boxGeometry args={[0.24, 4.2, 0.22]} />
              </mesh>
              <mesh position={[0, 6.22, 0.12]} material={mats.carvedTrim}>
                <boxGeometry args={[2.7, 0.34, 0.26]} />
              </mesh>
              {/* Iron window bars */}
              <mesh position={[0, 4.15, 0.1]} material={mats.wroughtIron}>
                <boxGeometry args={[0.08, 4.0, 0.08]} />
              </mesh>
              <mesh position={[0, 4.15, 0.1]} material={mats.wroughtIron}>
                <boxGeometry args={[2.2, 0.08, 0.08]} />
              </mesh>

              {/* Flanking Tattered Crimson Castle Tapestries in Grand/Sanctuary Chunks */}
              {showTapestry && (
                <>
                  {[-3.6, 3.6].map((tx, ti) => (
                    <group key={ti} position={[tx, 4.3, 0.14]}>
                      <mesh position={[0, 1.55, 0]} material={mats.gildedBronze}>
                        <cylinderGeometry args={[0.05, 0.05, 1.45, 6]} />
                      </mesh>
                      <mesh material={mats.crimsonTapestry}>
                        <planeGeometry args={[1.15, 3.0]} />
                      </mesh>
                      <mesh position={[0, -1.45, 0.02]} material={mats.gildedBronze}>
                        <planeGeometry args={[1.15, 0.14]} />
                      </mesh>
                    </group>
                  ))}
                </>
              )}

              {/* Twin Wrought-Iron Wall Torches */}
              <IronWallTorch position={[-3.6, 2.75, 0.04]} mats={mats} />
              <IronWallTorch position={[3.6, 2.75, 0.04]} mats={mats} />
            </group>
          )}
        </group>
      );
    }

    // Connected Gothic Pointed Archway (or Half-Lowered Crouch-Under Portcullis!)
    return (
      <group key={dir} position={pos} rotation={[0, rotY, 0]}>
        {/* Left & Right flanking ashlar wall segments */}
        <mesh position={[-sideOffset, wallHeight / 2, 0]} material={mats.ashlarWall}>
          <boxGeometry args={[segW, wallHeight, wallThickness]} />
        </mesh>
        <mesh position={[sideOffset, wallHeight / 2, 0]} material={mats.ashlarWall}>
          <boxGeometry args={[segW, wallHeight, wallThickness]} />
        </mesh>
        {/* Stone plinths on flanking segments */}
        <mesh position={[-sideOffset, 0.42, wallThickness / 2 + 0.12]} material={mats.carvedTrim}>
          <boxGeometry args={[segW - 0.3, 0.84, 0.24]} />
        </mesh>
        <mesh position={[sideOffset, 0.42, wallThickness / 2 + 0.12]} material={mats.carvedTrim}>
          <boxGeometry args={[segW - 0.3, 0.84, 0.24]} />
        </mesh>
        {/* Intricate Gothic Pointed Archway + optional Crouch Portcullis */}
        <GothicArchway
          width={doorwayWidth}
          height={wallHeight}
          thickness={wallThickness}
          mats={mats}
          isCrouchPortcullis={isCrouchDir(neighborId)}
        />
      </group>
    );
  };

  const isOpenSky = (room.type === 'start' || variant === 'cliffside_lookout') && !hasRoomAbove;

  return (
    <group position={[room.center.x, room.center.y, room.center.z]}>
      {/* 1. ORIGINAL MONASTERY FLOOR DESIGN (Warm alabaster floor + inlaid geometric border, or open spiral shaft cutout!) */}
      {room.connections.down ? (
        <group>
          <mesh position={[0, -0.25, -(half + 4.5) / 2]} material={mats.flagstoneFloor}>
            <boxGeometry args={[cellSize, 0.5, half - 4.5]} />
          </mesh>
          <mesh position={[0, -0.25, (half + 4.5) / 2]} material={mats.flagstoneFloor}>
            <boxGeometry args={[cellSize, 0.5, half - 4.5]} />
          </mesh>
          <mesh position={[-(half + 4.5) / 2, -0.25, 0]} material={mats.flagstoneFloor}>
            <boxGeometry args={[half - 4.5, 0.5, 9.0]} />
          </mesh>
          <mesh position={[(half + 4.5) / 2, -0.25, 0]} material={mats.flagstoneFloor}>
            <boxGeometry args={[half - 4.5, 0.5, 9.0]} />
          </mesh>
          {/* Low gothic stone shaft parapet curbs */}
          <mesh position={[0, 0.28, 4.55]} material={mats.carvedTrim}>
            <boxGeometry args={[9.2, 0.56, 0.28]} />
          </mesh>
          <mesh position={[-4.55, 0.28, 0]} material={mats.carvedTrim}>
            <boxGeometry args={[0.28, 0.56, 9.2]} />
          </mesh>
          <mesh position={[4.55, 0.28, 0]} material={mats.carvedTrim}>
            <boxGeometry args={[0.28, 0.56, 9.2]} />
          </mesh>
        </group>
      ) : (
        <>
          <mesh position={[0, -0.3, 0]} material={mats.flagstoneFloor}>
            <boxGeometry args={[cellSize, 0.6, cellSize]} />
          </mesh>
          {/* Restored Original Inlaid Geometric Monastery Floor Border */}
          <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.floorAccent}>
            <ringGeometry args={[5.0, 5.55, 4]} />
          </mesh>
        </>
      )}

      {/* Castle foundation stone skirt STRICTLY ONLY when no room exists below (!hasRoomBelow) */}
      {!hasRoomBelow && (
        <mesh position={[0, -5.5, 0]} material={mats.vaultStone}>
          <boxGeometry args={[cellSize - 0.6, 10, cellSize - 0.6]} />
        </mesh>
      )}

      {/* WALKABLE 20-STEP SPIRAL STONE STAIRCASE TOWER (climbing y=0 -> y=7.4 around central fluted newel!) */}
      {room.connections.up && (
        <group>
          {/* Central Fluted Gothic Newel Column */}
          <mesh position={[0, wallHeight / 2 + 0.4, 0]} material={mats.carvedTrim}>
            <cylinderGeometry args={[0.98, 1.12, wallHeight + 0.8, 12]} />
          </mesh>
          {/* 20 Radial Spiral Stone Steps */}
          {Array.from({ length: 20 }).map((_, s) => {
            const ang = (s / 20) * Math.PI * 2 - Math.PI / 2;
            const stepRise = wallHeight / 20;
            const stepTop = (s + 1) * stepRise;
            const rMid = 2.95;
            return (
              <group
                key={s}
                position={[Math.cos(ang) * rMid, stepTop - 0.2, Math.sin(ang) * rMid]}
                rotation={[0, -ang, 0]}
              >
                <mesh material={s % 2 === 0 ? mats.carvedTrim : mats.ashlarWall}>
                  <boxGeometry args={[3.4, 0.42, 1.25]} />
                </mesh>
                {/* Outer wrought-iron spiral handrail post */}
                <mesh position={[1.55, 0.58, 0]} material={mats.wroughtIron}>
                  <cylinderGeometry args={[0.045, 0.05, 1.0, 6]} />
                </mesh>
              </group>
            );
          })}
          {/* Top Spiral Landing Bridge stepping onto North upper walkway */}
          <mesh position={[0, wallHeight - 0.22, -3.1]} material={mats.carvedTrim}>
            <boxGeometry args={[4.2, 0.44, 3.3]} />
          </mesh>
        </group>
      )}

      {/* 2. CEILING — Open-Sky Crenellated Castle Battlements when open sky, else Gothic Groin-Vaulted Stone Ceiling (omitted on spiral stairwell_up!) */}
      {!room.connections.up && (isOpenSky ? (
        <group position={[0, wallHeight, 0]}>
          {/* Crenellated Castle Merlons around all 4 courtyard parapets */}
          {[-6, -3, 0, 3, 6].map((o, i) => (
            <group key={i}>
              <mesh position={[o, 0.55, -half]} material={mats.carvedTrim}>
                <boxGeometry args={[1.4, 1.1, 0.9]} />
              </mesh>
              <mesh position={[o, 0.55, half]} material={mats.carvedTrim}>
                <boxGeometry args={[1.4, 1.1, 0.9]} />
              </mesh>
              <mesh position={[-half, 0.55, o]} material={mats.carvedTrim}>
                <boxGeometry args={[0.9, 1.1, 1.4]} />
              </mesh>
              <mesh position={[half, 0.55, o]} material={mats.carvedTrim}>
                <boxGeometry args={[0.9, 1.1, 1.4]} />
              </mesh>
            </group>
          ))}
        </group>
      ) : (
        <group>
          {/* Solid dark vaulted ceiling slab */}
          <mesh position={[0, wallHeight + 0.25, 0]} material={mats.vaultStone}>
            <boxGeometry args={[cellSize, 0.5, cellSize]} />
          </mesh>
          {/* Diagonal & Transverse Gothic Stone Groin-Vault Ribs */}
          <mesh position={[0, wallHeight - 0.16, 0]} rotation={[0, Math.PI / 4, 0]} material={mats.carvedTrim}>
            <boxGeometry args={[cellSize * 1.32, 0.42, 0.52]} />
          </mesh>
          <mesh position={[0, wallHeight - 0.16, 0]} rotation={[0, -Math.PI / 4, 0]} material={mats.carvedTrim}>
            <boxGeometry args={[cellSize * 1.32, 0.42, 0.52]} />
          </mesh>
          <mesh position={[0, wallHeight - 0.18, 0]} material={mats.carvedTrim}>
            <boxGeometry args={[cellSize, 0.44, 0.56]} />
          </mesh>
          <mesh position={[0, wallHeight - 0.18, 0]} material={mats.carvedTrim}>
            <boxGeometry args={[0.56, 0.44, cellSize]} />
          </mesh>
          {/* Central Carved Stone Ceiling Boss */}
          <mesh position={[0, wallHeight - 0.36, 0]} material={mats.gildedBronze}>
            <cylinderGeometry args={[0.68, 0.45, 0.36, 8]} />
          </mesh>
          {/* Hanging Iron Cathedral Chandelier */}
          <CathedralChandelier y={wallHeight - 2.35} mats={mats} />
        </group>
      ))}

      {/* TWO-LEVELS-IN-ONE-ROOM: Walkable Upper Stone Mezzanine Balcony + 9-Step Staircase (grand_cathedral & mezzanine_library) */}
      {(variant === 'grand_cathedral' || variant === 'mezzanine_library') && !isStair && (
        <group>
          {/* Upper Stone Balcony Deck (y = 3.15m) */}
          <mesh position={[-4.8, 2.95, 0]} material={mats.carvedTrim}>
            <boxGeometry args={[4.0, 0.4, 11.6]} />
          </mesh>
          {/* Balcony Support Columns underneath (great hiding cover!) */}
          {[-4.4, 0, 4.4].map((bz, bi) => (
            <mesh key={bi} position={[-3.0, 1.45, bz]} material={mats.ashlarWall}>
              <cylinderGeometry args={[0.3, 0.36, 2.9, 8]} />
            </mesh>
          ))}
          {/* Gothic Stone Balcony Railing */}
          <mesh position={[-2.9, 3.6, 0]} material={mats.carvedTrim}>
            <boxGeometry args={[0.22, 0.9, 11.2]} />
          </mesh>
          {/* 9 Walkable Stone Steps climbing up to the Mezzanine Balcony */}
          {Array.from({ length: 9 }).map((_, s) => {
            const stepTop = (s + 1) * 0.35;
            const sx = 2.6 - s * 0.6;
            return (
              <mesh key={s} position={[sx, stepTop / 2, 4.5]} material={mats.carvedTrim}>
                <boxGeometry args={[0.64, stepTop, 2.2]} />
              </mesh>
            );
          })}
          {/* Library Bookshelves under/along Mezzanine if mezzanine_library */}
          {variant === 'mezzanine_library' && (
            <group>
              {[-3.2, 0, 3.2].map((bz, bi) => (
                <mesh key={bi} position={[-6.2, 1.4, bz]} material={mats.oakWood}>
                  <boxGeometry args={[0.85, 2.8, 2.4]} />
                </mesh>
              ))}
            </group>
          )}
        </group>
      )}

      {/* BARREL CELLAR: Iron-Banded Oak Monastery Barrels & Supply Crates (great hiding cover!) */}
      {(variant === 'barrel_cellar' || variant === 'guard_barracks') && !isStair && (
        <group>
          {[
            [-4.6, -4.2],
            [-3.4, -4.5],
            [4.5, 4.0],
            [3.3, 4.6],
            [-4.4, 3.8],
          ].map(([bx, bz], i) => (
            <group key={i} position={[bx, 0, bz]}>
              <mesh position={[0, 0.56, 0]} material={mats.oakWood}>
                <cylinderGeometry args={[0.42, 0.46, 1.12, 10]} />
              </mesh>
              <mesh position={[0, 0.25, 0]} material={mats.wroughtIron}>
                <cylinderGeometry args={[0.46, 0.47, 0.08, 10]} />
              </mesh>
              <mesh position={[0, 0.86, 0]} material={mats.wroughtIron}>
                <cylinderGeometry args={[0.44, 0.45, 0.08, 10]} />
              </mesh>
            </group>
          ))}
          {[
            [4.8, -4.2],
            [3.6, -4.6],
          ].map(([cx, cz], i) => (
            <mesh key={`cr_${i}`} position={[cx, 0.48, cz]} material={mats.oakWood}>
              <boxGeometry args={[0.96, 0.96, 0.96]} />
            </mesh>
          ))}
        </group>
      )}

      {/* DUNGEON CELLS: Iron-Barred Gothic Prison Cells with open cell doorways you can duck inside to hide! */}
      {variant === 'dungeon_cells' && !isStair && (
        <group>
          {[-4.8, 4.8].map((cx, ci) => (
            <group key={ci} position={[cx, 0, 0]}>
              {[-3.4, -2.6, -1.8, 1.8, 2.6, 3.4].map((bz, bi) => (
                <mesh key={bi} position={[0, 2.2, bz]} material={mats.wroughtIron}>
                  <cylinderGeometry args={[0.06, 0.06, 4.4, 6]} />
                </mesh>
              ))}
              <mesh position={[0, 4.35, 0]} material={mats.wroughtIron}>
                <boxGeometry args={[0.18, 0.2, 7.6]} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* NARROW CORRIDOR: Heavy Gothic Buttress Wall-Insets with Recessed Hiding Alcoves */}
      {variant === 'narrow_corridor' && !room.connections.east && !room.connections.west && !isStair && (
        <group>
          {[
            [-5.8, -2.9],
            [-5.8, 2.9],
            [5.8, -2.9],
            [5.8, 2.9],
          ].map(([wx, wz], i) => (
            <mesh key={i} position={[wx, wallHeight / 2, wz]} material={mats.ashlarWall}>
              <boxGeometry args={[4.4, wallHeight, 2.6]} />
            </mesh>
          ))}
        </group>
      )}

      {/* REFECTORY HALL: Heavy Carved Oak Monastery Banquet Tables & Benches */}
      {variant === 'refectory_hall' && !isStair && (
        <group>
          {[-3.4, 3.4].map((tx, ti) => (
            <group key={ti} position={[tx, 0, 0]}>
              <mesh position={[0, 0.85, 0]} material={mats.oakWood}>
                <boxGeometry args={[1.6, 0.14, 6.2]} />
              </mesh>
              <mesh position={[0, 0.42, -2.4]} material={mats.oakWood}>
                <boxGeometry args={[1.3, 0.84, 0.22]} />
              </mesh>
              <mesh position={[0, 0.42, 2.4]} material={mats.oakWood}>
                <boxGeometry args={[1.3, 0.84, 0.22]} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* CANDELABRA ROTUNDA: Ring of 6 Towering Iron Candelabras */}
      {variant === 'candelabra_rotunda' && !isStair && (
        <group>
          {Array.from({ length: 6 }).map((_, i) => {
            const a = (i / 6) * Math.PI * 2;
            return (
              <group key={i} position={[Math.cos(a) * 4.2, 0, Math.sin(a) * 4.2]}>
                <mesh position={[0, 1.1, 0]} material={mats.wroughtIron}>
                  <cylinderGeometry args={[0.08, 0.22, 2.2, 6]} />
                </mesh>
                <mesh position={[0, 2.28, 0]}>
                  <sphereGeometry args={[0.16, 6, 6]} />
                  <meshBasicMaterial color="#ffd788" />
                </mesh>
              </group>
            );
          })}
        </group>
      )}

      {/* CISTERN CHAMBER: Reflective Dark Stone Water Basin with Raised Cross-Walkways */}
      {variant === 'cistern_chamber' && !isStair && (
        <group>
          <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[9.2, 9.2]} />
            <meshStandardMaterial color="#1d3540" roughness={0.14} metalness={0.55} />
          </mesh>
          <mesh position={[0, 0.07, 0]} material={mats.carvedTrim}>
            <boxGeometry args={[9.4, 0.08, 2.4]} />
          </mesh>
          <mesh position={[0, 0.07, 0]} material={mats.carvedTrim}>
            <boxGeometry args={[2.4, 0.08, 9.4]} />
          </mesh>
        </group>
      )}

      {/* COLLAPSED NAVE: Toppled Gothic Column Drums & Rubble Hiding Cover */}
      {variant === 'collapsed_nave' && !isStair && (
        <group>
          <mesh position={[-3.4, 0.55, 2.4]} rotation={[0.1, 0.4, Math.PI / 2]} material={mats.carvedTrim}>
            <cylinderGeometry args={[0.52, 0.56, 3.6, 8]} />
          </mesh>
          <mesh position={[3.6, 0.5, -2.6]} rotation={[0, -0.5, Math.PI / 2]} material={mats.ashlarWall}>
            <cylinderGeometry args={[0.48, 0.52, 3.2, 8]} />
          </mesh>
        </group>
      )}

      {/* BELL BELFRY: Giant Hanging Bronze Monastery Bell overlooking the clouds */}
      {variant === 'bell_belfry' && !isStair && (
        <group position={[0, wallHeight - 1.5, 0]}>
          <mesh position={[0, 0.9, 0]} material={mats.oakWood}>
            <boxGeometry args={[4.2, 0.36, 0.36]} />
          </mesh>
          <mesh material={mats.gildedBronze}>
            <coneGeometry args={[1.0, 1.5, 12]} />
          </mesh>
        </group>
      )}

      {/* 3. FOUR CLUSTERED CORNER CATHEDRAL PIERS */}
      {[
        [-half + 1.1, -half + 1.1],
        [half - 1.1, -half + 1.1],
        [-half + 1.1, half - 1.1],
        [half - 1.1, half - 1.1],
      ].map(([px, pz], idx) => (
        <group key={idx} position={[px, 0, pz]}>
          <mesh position={[0, 0.48, 0]} material={mats.carvedTrim}>
            <boxGeometry args={[1.42, 0.96, 1.42]} />
          </mesh>
          <mesh position={[0, wallHeight / 2, 0]} material={mats.ashlarWall}>
            <boxGeometry args={[1.04, wallHeight, 1.04]} />
          </mesh>
          <mesh position={[0, wallHeight - 0.42, 0]} material={mats.carvedTrim}>
            <boxGeometry args={[1.48, 0.58, 1.48]} />
          </mesh>
        </group>
      ))}

      {/* 4. CHALICE DUNGEON CHUNK-SPECIFIC ARCHITECTURAL SETPIECES */}

      {/* START: Castle Gatehouse Sanctuary Courtyard */}
      {room.type === 'start' && (
        <group>
          <mesh position={[0, 0.1, 0]} material={mats.carvedTrim}>
            <cylinderGeometry args={[3.6, 3.9, 0.2, 8]} />
          </mesh>
          <mesh position={[0, 0.22, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.gildedBronze}>
            <ringGeometry args={[2.55, 2.9, 8]} />
          </mesh>
          {[
            [-4.8, -4.8],
            [4.8, -4.8],
            [-4.8, 4.8],
            [4.8, 4.8],
          ].map(([bx, bz], i) => (
            <group key={i} position={[bx, 0, bz]}>
              <mesh position={[0, 0.68, 0]} material={mats.carvedTrim}>
                <cylinderGeometry args={[0.42, 0.58, 1.36, 8]} />
              </mesh>
              <mesh position={[0, 1.48, 0]} material={mats.wroughtIron}>
                <cylinderGeometry args={[0.56, 0.34, 0.36, 8]} />
              </mesh>
              <mesh position={[0, 1.72, 0]}>
                <dodecahedronGeometry args={[0.3, 0]} />
                <meshBasicMaterial color="#ffd480" />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* HALLWAY: Pillared Chalice Nave Passage */}
      {room.type === 'hallway' && (
        <group>
          <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.crimsonTapestry}>
            <planeGeometry args={[2.8, cellSize - 1.4]} />
          </mesh>
          {[
            [-4.2, -3.4],
            [4.2, -3.4],
            [-4.2, 3.4],
            [4.2, 3.4],
          ].map(([cx, cz], i) => (
            <group key={i} position={[cx, 0, cz]}>
              <mesh position={[0, 0.36, 0]} material={mats.carvedTrim}>
                <boxGeometry args={[1.0, 0.72, 1.0]} />
              </mesh>
              <mesh position={[0, wallHeight / 2, 0]} material={mats.carvedTrim}>
                <cylinderGeometry args={[0.36, 0.42, wallHeight, 8]} />
              </mesh>
              <mesh position={[0, wallHeight - 0.36, 0]} material={mats.carvedTrim}>
                <boxGeometry args={[1.05, 0.46, 1.05]} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* EGG ROOM: Gilded Gothic Reliquary Ciborium Shrine */}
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
            <ringGeometry args={[0.9, 1.22, 16]} />
          </mesh>
          {/* Four slender sanctuary ciborium columns supporting gilded altar canopy */}
          {[
            [-2.4, -2.4],
            [2.4, -2.4],
            [-2.4, 2.4],
            [2.4, 2.4],
          ].map(([px, pz], i) => (
            <mesh key={i} position={[px, wallHeight / 2, pz]} material={mats.carvedTrim}>
              <cylinderGeometry args={[0.24, 0.28, wallHeight, 8]} />
            </mesh>
          ))}
        </group>
      )}

      {/* MOUTH ROOM: Flush Sunken Basalt Sacrificial Basin */}
      {room.type === 'mouth_room' && (
        <group>
          <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.darkBasalt}>
            <ringGeometry args={[1.65, 3.2, 16]} />
          </mesh>
          <mesh position={[0, 0.035, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.carvedTrim}>
            <ringGeometry args={[3.15, 3.55, 16]} />
          </mesh>
          {[
            [-3.9, -3.9],
            [3.9, -3.9],
            [-3.9, 3.9],
            [3.9, 3.9],
          ].map(([bx, bz], i) => (
            <group key={i} position={[bx, 0, bz]}>
              <mesh position={[0, 0.48, 0]} material={mats.darkBasalt}>
                <cylinderGeometry args={[0.42, 0.32, 0.96, 8]} />
              </mesh>
              <mesh position={[0, 1.05, 0]}>
                <dodecahedronGeometry args={[0.22, 0]} />
                <meshBasicMaterial color="#ff9d5c" />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* GRAND HALL: Anor Londo Two-Tier Cathedral Choir Bridge & Twin Staircases */}
      {room.type === 'grand_hall' && (
        <group>
          <mesh position={[0, 0.875, 0]} material={mats.ashlarWall}>
            <boxGeometry args={[4.4, 1.75, 3.8]} />
          </mesh>
          <mesh position={[0, 1.78, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.gildedBronze}>
            <ringGeometry args={[1.15, 1.42, 4]} />
          </mesh>
          {/* Gothic stone choir balustrades */}
          {[-1.72, 1.72].map((bz, bi) => (
            <mesh key={bi} position={[0, 2.2, bz]} material={mats.carvedTrim}>
              <boxGeometry args={[4.2, 0.85, 0.24]} />
            </mesh>
          ))}
          {/* 5 walkable cathedral steps ascending East & West sides */}
          {[0, 1, 2, 3, 4].map((step) => {
            const stepTop = (step + 1) * 0.35;
            const distFromCenter = 2.2 + (4 - step) * 0.56 - 0.28;
            return (
              <group key={step}>
                <mesh position={[distFromCenter, stepTop / 2, 0]} material={mats.carvedTrim}>
                  <boxGeometry args={[0.58, stepTop, 3.2]} />
                </mesh>
                <mesh position={[-distFromCenter, stepTop / 2, 0]} material={mats.carvedTrim}>
                  <boxGeometry args={[0.58, stepTop, 3.2]} />
                </mesh>
              </group>
            );
          })}
        </group>
      )}

      {/* EXIT ROOM: Grand Sanctuary Apse with Twin Braziers */}
      {room.type === 'exit_room' && (
        <group>
          <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.gildedBronze}>
            <ringGeometry args={[2.7, 3.1, 16]} />
          </mesh>
          {[-3.1, 3.1].map((bx, i) => (
            <group key={i} position={[bx, 0, -3.1]}>
              <mesh position={[0, 0.95, 0]} material={mats.carvedTrim}>
                <cylinderGeometry args={[0.34, 0.48, 1.9, 8]} />
              </mesh>
              <mesh position={[0, 2.05, 0]}>
                <dodecahedronGeometry args={[0.28, 0]} />
                <meshBasicMaterial color="#ffe49e" />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {renderCastleWall('north', room.connections.north)}
      {renderCastleWall('south', room.connections.south)}
      {renderCastleWall('east', room.connections.east)}
      {renderCastleWall('west', room.connections.west)}
    </group>
  );
}
