import { getModConfig } from './modConfig';
import type {
  AABB,
  DoorType,
  DreamChest,
  DreamDoor,
  DreamMouth,
  DreamNeutralCreature,
  DreamPickup,
  DreamRoom,
  DreamStatue,
  EntitySpawn,
  EntityType,
  GeneratedDream,
  ItemId,
  NeutralCreatureType,
  RoomPortal,
  RoomType,
  SymbolClue,
} from './types';

/** Each grid cell is 8m × 8m horizontally and 6.8m tall per floor level! */
export const GRID_UNIT = 8;
export const FLOOR_HEIGHT = 6.8;
export const CASTLE_WALL_THICKNESS = 0.85;
export const CASTLE_DOORWAY_WIDTH = 4.2;

type Dir = 'north' | 'south' | 'east' | 'west';

const DIRS: { dir: Dir; opp: Dir; dx: number; dz: number }[] = [
  { dir: 'north', opp: 'south', dx: 0, dz: -1 },
  { dir: 'south', opp: 'north', dx: 0, dz: 1 },
  { dir: 'east', opp: 'west', dx: 1, dz: 0 },
  { dir: 'west', opp: 'east', dx: -1, dz: 0 },
];

class SeededRNG {
  private s: number;
  constructor(seed: number) {
    this.s = seed % 2147483647;
    if (this.s <= 0) this.s += 2147483646;
  }
  next(): number {
    this.s = (this.s * 16807) % 2147483647;
    return (this.s - 1) / 2147483646;
  }
  int(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }
  pick<T>(arr: T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }
  shuffle<T>(arr: T[]): T[] {
    const out = [...arr];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }
}

export interface CastleRoomTemplate {
  variant: string;
  label: string;
  type: RoomType;
  spanX: number;
  spanZ: number;
  spanY: number; // 1 = single floor (6.8m), 2 = double-height soaring cathedral/tower (13.6m)
  isCloud?: boolean;
  /** Whether this template allows upper-floor (floorOffset=1) doorway portals */
  hasUpperAccess?: boolean;
}

/**
 * 22 Distinct Multi-Cell 3D Bloodborne Chalice × Dark Souls Castle Room Templates!
 * Sizes range from tight 4×1 (32×8m) corridors up to colossal 6×6×2 (48×48×13.6m) & 9×3×2 (72×24×13.6m) cathedrals!
 */
export const CASTLE_TEMPLATES: CastleRoomTemplate[] = [
  { variant: 'gatehouse_courtyard', label: 'Gatehouse Courtyard', type: 'start', spanX: 3, spanZ: 3, spanY: 1 },
  { variant: 'colossal_cathedral', label: 'Colossal Cathedral', type: 'grand_hall', spanX: 6, spanZ: 6, spanY: 2, hasUpperAccess: true },
  { variant: 'grand_nave_hall', label: 'Grand Nave Hall', type: 'grand_hall', spanX: 9, spanZ: 3, spanY: 2, hasUpperAccess: true },
  { variant: 'great_cloister', label: 'Great Cloister', type: 'hallway', spanX: 5, spanZ: 3, spanY: 1 },
  { variant: 'vaulted_rotunda', label: 'Vaulted Rotunda', type: 'grand_hall', spanX: 3, spanZ: 3, spanY: 2, hasUpperAccess: true },
  { variant: 'curved_gallery', label: 'Curved Gallery', type: 'hallway', spanX: 2, spanZ: 2, spanY: 1 },
  { variant: 'spiral_tower', label: 'Spiral Stair Tower', type: 'stairwell_up', spanX: 2, spanZ: 2, spanY: 2, hasUpperAccess: true },
  { variant: 'long_corridor', label: 'East-West Corridor', type: 'hallway', spanX: 4, spanZ: 1, spanY: 1 },
  { variant: 'north_corridor', label: 'North-South Corridor', type: 'hallway', spanX: 1, spanZ: 4, spanY: 1 },
  { variant: 'mezzanine_library', label: 'Mezzanine Library', type: 'grand_hall', spanX: 4, spanZ: 3, spanY: 2, hasUpperAccess: true },
  { variant: 'reliquary_sanctuary', label: 'Reliquary Sanctuary', type: 'egg_room', spanX: 3, spanZ: 3, spanY: 1 },
  { variant: 'sacrificial_hall', label: 'Sacrificial Pit Hall', type: 'mouth_room', spanX: 3, spanZ: 3, spanY: 1 },
  { variant: 'cliffside_lookout', label: 'Cliffside Lookout', type: 'belfry', spanX: 4, spanZ: 2, spanY: 1 },
  { variant: 'dungeon_cellblock', label: 'Dungeon Cellblock', type: 'catacomb', spanX: 4, spanZ: 2, spanY: 1 },
  { variant: 'barrel_cellar', label: 'Barrel Cellar', type: 'hallway', spanX: 3, spanZ: 2, spanY: 1 },
  { variant: 'refectory_banquet', label: 'Refectory Hall', type: 'hallway', spanX: 5, spanZ: 2, spanY: 1 },
  { variant: 'cistern_vault', label: 'Cistern Vault', type: 'catacomb', spanX: 3, spanZ: 3, spanY: 1 },
  { variant: 'bell_belfry', label: 'High Bell Belfry', type: 'belfry', spanX: 2, spanZ: 2, spanY: 2, hasUpperAccess: true },
  { variant: 'collapsed_nave', label: 'Collapsed Nave', type: 'hallway', spanX: 4, spanZ: 3, spanY: 1 },
  { variant: 'weeping_cloister', label: 'Weeping Cloister', type: 'statue_gallery', spanX: 4, spanZ: 2, spanY: 1 },
  { variant: 'ruined_viaduct', label: 'Ruined Cloud Viaduct', type: 'cloud_bridge', spanX: 3, spanZ: 2, spanY: 1, isCloud: true },
  { variant: 'sanctuary_apse', label: 'Sanctuary Apse', type: 'exit_room', spanX: 3, spanZ: 3, spanY: 2 },
];

const byVariant = (v: string) => CASTLE_TEMPLATES.find((t) => t.variant === v)!;

function cellKey(gx: number, gy: number, gz: number) {
  return `${gx},${gy},${gz}`;
}

function getPortalWorldPos(
  room: DreamRoom,
  dir: Dir,
  cellOffset: number,
  floorOffset: number,
): { x: number; y: number; z: number } {
  const sx = room.spanX ?? 1;
  const sz = room.spanZ ?? 1;
  const minX = room.gridX * GRID_UNIT;
  const minZ = room.gridZ * GRID_UNIT;
  const y = ((room.gridY ?? 0) + floorOffset) * FLOOR_HEIGHT;

  if (dir === 'north') {
    return { x: minX + (cellOffset + 0.5) * GRID_UNIT, y, z: minZ };
  }
  if (dir === 'south') {
    return { x: minX + (cellOffset + 0.5) * GRID_UNIT, y, z: minZ + sz * GRID_UNIT };
  }
  if (dir === 'west') {
    return { x: minX, y, z: minZ + (cellOffset + 0.5) * GRID_UNIT };
  }
  return { x: minX + sx * GRID_UNIT, y, z: minZ + (cellOffset + 0.5) * GRID_UNIT };
}

export function generateMultiCellCastle(seed: number): GeneratedDream {
  const rng = new SeededRNG(seed);
  const occ = new Map<string, string>(); // cellKey -> roomId
  const rooms: DreamRoom[] = [];
  const parentMap = new Map<string, string>();
  const childrenMap = new Map<string, string[]>();

  const canPlace = (gx: number, gy: number, gz: number, sx: number, sy: number, sz: number): boolean => {
    if (gy < 0 || gy + sy > 2) return false;
    if (gx < -14 || gx + sx > 15 || gz < -14 || gz + sz > 15) return false;
    for (let x = gx; x < gx + sx; x++) {
      for (let y = gy; y < gy + sy; y++) {
        for (let z = gz; z < gz + sz; z++) {
          if (occ.has(cellKey(x, y, z))) return false;
        }
      }
    }
    return true;
  };

  const commitRoom = (
    tpl: CastleRoomTemplate,
    gx: number,
    gy: number,
    gz: number,
    depth: number,
    overrideType?: RoomType,
  ): DreamRoom => {
    const id = `room_${rooms.length}`;
    const widthX = tpl.spanX * GRID_UNIT;
    const widthZ = tpl.spanZ * GRID_UNIT;
    const heightY = tpl.spanY * FLOOR_HEIGHT;
    const elevation = gy * FLOOR_HEIGHT;
    const room: DreamRoom = {
      id,
      type: overrideType ?? tpl.type,
      variant: tpl.variant,
      gridX: gx,
      gridY: gy,
      gridZ: gz,
      spanX: tpl.spanX,
      spanY: tpl.spanY,
      spanZ: tpl.spanZ,
      portals: [],
      elevation,
      center: {
        x: gx * GRID_UNIT + widthX / 2,
        y: elevation,
        z: gz * GRID_UNIT + widthZ / 2,
      },
      size: { x: widthX, y: heightY, z: widthZ },
      connections: {},
      isCloud: !!tpl.isCloud,
      depth,
    };

    for (let x = gx; x < gx + tpl.spanX; x++) {
      for (let y = gy; y < gy + tpl.spanY; y++) {
        for (let z = gz; z < gz + tpl.spanZ; z++) {
          occ.set(cellKey(x, y, z), id);
        }
      }
    }
    rooms.push(room);
    childrenMap.set(id, []);
    return room;
  };

  const linkRooms = (
    a: DreamRoom,
    dir: Dir,
    aCellOff: number,
    aFloorOff: number,
    b: DreamRoom,
    bCellOff: number,
    bFloorOff: number,
  ) => {
    const opp = DIRS.find((d) => d.dir === dir)!.opp;
    const pos = getPortalWorldPos(a, dir, aCellOff, aFloorOff);
    a.portals!.push({
      dir,
      cellOffset: aCellOff,
      floorOffset: aFloorOff,
      targetRoomId: b.id,
      worldX: pos.x,
      worldY: pos.y,
      worldZ: pos.z,
    });
    b.portals!.push({
      dir: opp,
      cellOffset: bCellOff,
      floorOffset: bFloorOff,
      targetRoomId: a.id,
      worldX: pos.x,
      worldY: pos.y,
      worldZ: pos.z,
    });
    if (!a.connections[dir]) a.connections[dir] = b.id;
    if (!b.connections[opp]) b.connections[opp] = a.id;
  };

  // Helper: attach a specific template cleanly onto an existing room's free perimeter cell-edge
  const tryAttachTemplate = (
    tpl: CastleRoomTemplate,
    preferredParents?: DreamRoom[],
    targetFloor?: 0 | 1,
  ): DreamRoom | null => {
    // NEVER attach extra random doorways to startRoom so the Starting Courtyard is 100% identical every run!
    const basePool =
      preferredParents && preferredParents.length
        ? preferredParents
        : rooms.filter((r) => r.type !== 'start');
    const candidates = rng.shuffle(basePool.length ? basePool : rooms);
    for (const parent of candidates) {
      const psx = parent.spanX ?? 1;
      const psy = parent.spanY ?? 1;
      const psz = parent.spanZ ?? 1;
      const pgy = parent.gridY ?? 0;

      // Choose which floor offset on parent we can branch from
      const floorOffsets: number[] = [];
      if (targetFloor !== undefined) {
        const fo = targetFloor - pgy;
        if (fo >= 0 && fo < psy) {
          // Only branch from floor 1 if parent actually has upper access (spiral tower, 2-story cathedral/library/rotunda, or is already on floor 1)
          const pTpl = byVariant(parent.variant ?? 'gatehouse_courtyard');
          if (fo === 0 || pgy === 1 || pTpl?.hasUpperAccess) {
            floorOffsets.push(fo);
          }
        }
      } else {
        floorOffsets.push(0);
        const pTpl = byVariant(parent.variant ?? 'gatehouse_courtyard');
        if (psy === 2 && pTpl?.hasUpperAccess) floorOffsets.push(1);
      }

      for (const fo of rng.shuffle(floorOffsets)) {
        const worldFloorY = pgy + fo;
        // If template is 2-story, it starts at gy = 0 (and connects at bFloorOff = worldFloorY)
        const childGy = tpl.spanY === 2 ? 0 : worldFloorY;
        const bFloorOff = worldFloorY - childGy;
        if (bFloorOff < 0 || bFloorOff >= tpl.spanY) continue;

        for (const d of rng.shuffle(DIRS)) {
          const wallLen = d.dir === 'north' || d.dir === 'south' ? psx : psz;
          const childWallLen = d.dir === 'north' || d.dir === 'south' ? tpl.spanX : tpl.spanZ;
          const offsets = rng.shuffle(Array.from({ length: wallLen }, (_, i) => i));

          for (const aOff of offsets) {
            // Avoid placing two portals on the exact same cell edge
            if (parent.portals!.some((p) => p.dir === d.dir && p.cellOffset === aOff && p.floorOffset === fo)) {
              continue;
            }
            const bOff = Math.floor(childWallLen / 2);
            let cgx = parent.gridX;
            let cgz = parent.gridZ;

            if (d.dir === 'north') {
              cgx = parent.gridX + aOff - bOff;
              cgz = parent.gridZ - tpl.spanZ;
            } else if (d.dir === 'south') {
              cgx = parent.gridX + aOff - bOff;
              cgz = parent.gridZ + psz;
            } else if (d.dir === 'west') {
              cgx = parent.gridX - tpl.spanX;
              cgz = parent.gridZ + aOff - bOff;
            } else {
              cgx = parent.gridX + psx;
              cgz = parent.gridZ + aOff - bOff;
            }

            if (!canPlace(cgx, childGy, cgz, tpl.spanX, tpl.spanY, tpl.spanZ)) continue;

            const child = commitRoom(tpl, cgx, childGy, cgz, parent.depth + 1);
            linkRooms(parent, d.dir, aOff, fo, child, bOff, bFloorOff);
            parentMap.set(child.id, parent.id);
            childrenMap.get(parent.id)!.push(child.id);
            return child;
          }
        }
      }
    }
    return null;
  };

  // 1. FIXED ALWAYS-THE-SAME STARTING COURTYARD (3×3×1 at origin, open-sky, ONLY one centered North archway!)
  //    Reserve the open-sky column directly above it (y=1) so NO upper-floor room can ever overlap start.
  const startRoom = commitRoom(byVariant('gatehouse_courtyard'), -1, 0, -1, 0, 'start');
  for (let sx0 = -1; sx0 < 2; sx0++) {
    for (let sz0 = -1; sz0 < 2; sz0++) {
      occ.set(cellKey(sx0, 1, sz0), '__start_sky__');
    }
  }
  // Connect startRoom strictly through its centered North archway (cellOffset=1) to the Entry Colossal Cathedral!
  // Every subsequent room attaches only to rooms other than startRoom, so the Starting Room is 100% identical every run.
  const entryTpl = byVariant('colossal_cathedral');
  const entryRoom = commitRoom(entryTpl, -3, 0, -7, 1);
  linkRooms(startRoom, 'north', 1, 0, entryRoom, 3, 0);
  parentMap.set(entryRoom.id, startRoom.id);
  childrenMap.get(startRoom.id)!.push(entryRoom.id);

  // 2. Curated Multi-Cell Castle Sequence — guarantees colossal cathedrals, spiral towers, long corridors,
  //    cliffside lookouts, ruined cloud viaducts, dungeon cells, barrel cellars, 3 Egg Shrines, 3 Floor Mouths, and Exit!
  const requiredSequence: { variant: string; floor?: 0 | 1 }[] = [
    // Curated multi-cell castle (entry colossal_cathedral is already linked directly north of startRoom!)
    { variant: 'long_corridor', floor: 0 },      // 4×1×1 narrow gothic passage
    { variant: 'spiral_tower', floor: 0 },       // 2×2×2 walkable spiral stairs to Floor 1!
    { variant: 'grand_nave_hall', floor: 0 },    // 9×3×2 (72×24×13.6m!)
    { variant: 'cliffside_lookout', floor: 1 },  // 4×2×1 upper panoramic cloud balcony!
    { variant: 'mezzanine_library', floor: 0 },  // 4×3×2 two-level library!
    { variant: 'ruined_viaduct', floor: 1 },     // 3×2×1 jumpable cloud bridge!
    { variant: 'dungeon_cellblock', floor: 0 },  // 4×2×1 hiding cells
    { variant: 'barrel_cellar', floor: 0 },      // 3×2×1 barrels & crates
    { variant: 'vaulted_rotunda', floor: 0 },    // 3×3×2 double-height rotunda
    { variant: 'refectory_banquet', floor: 0 },  // 5×2×1 dining hall
    { variant: 'weeping_cloister', floor: 1 },   // 4×2×1 statue gallery
    // Objective rooms (3 Reliquary Egg Shrines, 3 Sacrificial Floor Mouth Halls, 1 Sanctuary Exit Apse!)
    { variant: 'reliquary_sanctuary' },
    { variant: 'reliquary_sanctuary' },
    { variant: 'reliquary_sanctuary' },
    { variant: 'sacrificial_hall' },
    { variant: 'sacrificial_hall' },
    { variant: 'sacrificial_hall' },
    { variant: 'sanctuary_apse' },
  ];

  for (const spec of requiredSequence) {
    const tpl = byVariant(spec.variant);
    let placed = tryAttachTemplate(tpl, undefined, spec.floor);
    // Fallback to any floor if preferred floor was full
    if (!placed && spec.floor !== undefined) {
      placed = tryAttachTemplate(tpl);
    }
    // Fallback for huge rooms (6x6 or 9x3) if space was tight -> try 4x3 or 3x3
    if (!placed && (tpl.spanX >= 6 || tpl.spanZ >= 6)) {
      placed = tryAttachTemplate(byVariant('mezzanine_library'));
    }
  }

  // Assign lookoutDir for cliffside_lookout / bell_belfry rooms (pick an outer wall with zero portals!)
  for (const r of rooms) {
    if (r.variant === 'cliffside_lookout' || r.variant === 'bell_belfry') {
      const openDirs = (['north', 'south', 'east', 'west'] as Dir[]).filter(
        (d) => !r.portals!.some((p) => p.dir === d),
      );
      r.lookoutDir = openDirs[0] ?? 'north';
    }
  }

  // Collect objective rooms — NEVER convert startRoom into a special room, and GUARANTEE all 3 Egg & 3 Mouth rooms exist!
  const nonStartNonCloud = rooms.filter((r) => r.id !== startRoom.id && !r.isCloud);
  const eggRooms = nonStartNonCloud.filter((r) => r.type === 'egg_room').slice(0, 3);
  if (eggRooms.length < 3) {
    const candidates = rng.shuffle(
      nonStartNonCloud.filter((r) => r.type !== 'egg_room' && r.type !== 'mouth_room' && r.type !== 'exit_room'),
    );
    while (eggRooms.length < 3 && candidates.length > 0) {
      const promote = candidates.pop()!;
      promote.type = 'egg_room';
      promote.variant = 'reliquary_sanctuary';
      eggRooms.push(promote);
    }
  }
  const mouthRooms = nonStartNonCloud.filter((r) => r.type === 'mouth_room').slice(0, 3);
  if (mouthRooms.length < 3) {
    const candidates = rng.shuffle(
      nonStartNonCloud.filter((r) => r.type !== 'egg_room' && r.type !== 'mouth_room' && r.type !== 'exit_room'),
    );
    while (mouthRooms.length < 3 && candidates.length > 0) {
      const promote = candidates.pop()!;
      promote.type = 'mouth_room';
      promote.variant = 'sacrificial_hall';
      mouthRooms.push(promote);
    }
  }
  const statueRooms = nonStartNonCloud.filter((r) => r.type === 'statue_gallery');
  let exitRoom = nonStartNonCloud.find((r) => r.type === 'exit_room');
  if (!exitRoom) {
    exitRoom =
      [...nonStartNonCloud]
        .filter((r) => r.type !== 'egg_room' && r.type !== 'mouth_room')
        .sort((a, b) => b.depth - a.depth)[0] ?? nonStartNonCloud[nonStartNonCloud.length - 1];
    exitRoom.type = 'exit_room';
    exitRoom.variant = 'sanctuary_apse';
  }

  // Subtree helper for softlock-free puzzle door placement
  const getSubtree = (rootId: string): Set<string> => {
    const res = new Set<string>([rootId]);
    const stack = [rootId];
    while (stack.length) {
      const curr = stack.pop()!;
      for (const ch of childrenMap.get(curr) ?? []) {
        res.add(ch);
        stack.push(ch);
      }
    }
    return res;
  };

  const doors: DreamDoor[] = [];
  const pickups: DreamPickup[] = [];
  const symbolClues: SymbolClue[] = [];
  const lockedSubtrees = new Set<string>();

  const puzzleDoorTypes: DoorType[] = rng
    .shuffle<DoorType>(['dark_cloud', 'stone_wall', 'beetle_door', 'symbol_door', 'trap_door'])
    .slice(0, 3);

  const gatedCandidates = rng.shuffle(eggRooms.filter((r) => parentMap.has(r.id) && r.depth >= 2));
  const gatedRoomsInfo: { door: DreamDoor; subtree: Set<string> }[] = [];

  for (let i = 0; i < Math.min(puzzleDoorTypes.length, gatedCandidates.length); i++) {
    const targetRoom = gatedCandidates[i];
    const parentId = parentMap.get(targetRoom.id)!;
    const portal = targetRoom.portals!.find((p) => p.targetRoomId === parentId);
    if (!portal) continue;
    const rotY = portal.dir === 'east' || portal.dir === 'west' ? Math.PI / 2 : 0;
    const doorType = puzzleDoorTypes[i];

    const door: DreamDoor = {
      id: `door_${doors.length}`,
      type: doorType,
      position: { x: portal.worldX, y: portal.worldY, z: portal.worldZ },
      rotationY: rotY,
      unlocked: false,
      fromRoomId: parentId,
      toRoomId: targetRoom.id,
      symbolCode:
        doorType === 'symbol_door'
          ? rng.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, 3).sort((a, b) => a - b)
          : undefined,
    };
    doors.push(door);
    const sub = getSubtree(targetRoom.id);
    sub.forEach((id) => lockedSubtrees.add(id));
    gatedRoomsInfo.push({ door, subtree: sub });
  }

  const freeRooms = rooms.filter(
    (r) =>
      !lockedSubtrees.has(r.id) &&
      r.id !== startRoom.id &&
      !r.isCloud &&
      r.type !== 'egg_room' &&
      r.type !== 'mouth_room' &&
      r.type !== 'exit_room' &&
      r.variant !== 'spiral_tower' &&
      r.variant !== 'bell_belfry',
  );
  const safeFreeRooms = freeRooms.length > 0 ? freeRooms : rooms.filter((r) => r.id !== startRoom.id && !r.isCloud);

  // Systematic Room-Anchor Item Placement:
  // Every room has vetted, portal-clear, prop-clear, stair-clear, pillar-clear anchor slots,
  // and items distribute round-robin across ALL rooms so no wing is ever left bare
  // and no item ever spawns under stairs, inside pillars, or blocking doorways!
  const roomSlotIndex = new Map<string, number>();
  const roundRobinQueue = rng.shuffle([...safeFreeRooms]);
  let rrCursor = 0;
  const nextDistributedRoom = () => {
    const r = roundRobinQueue[rrCursor % roundRobinQueue.length] ?? startRoom;
    rrCursor++;
    return r;
  };

  const getSafeItemAnchor = (room: DreamRoom, slotIdx: number): { x: number; z: number } => {
    const sx = room.spanX ?? 1;
    const sy = room.spanY ?? 1;
    const widthX = room.size.x;
    const halfX = widthX / 2;
    const halfZ = room.size.z / 2;
    const rx = Math.max(1.8, halfX - 3.0);
    const rz = Math.max(1.8, halfZ - 3.0);
    const variant = room.variant ?? room.type;
    const hasMezzanine =
      sy === 2 &&
      (variant === 'colossal_cathedral' ||
        variant === 'grand_nave_hall' ||
        variant === 'mezzanine_library' ||
        variant === 'vaulted_rotunda');
    const isSpiral = variant === 'spiral_tower' || variant === 'bell_belfry';

    const candidates: [number, number][] = [
      [rx * 0.65, rz * 0.55],
      [-rx * 0.65, rz * 0.55],
      [rx * 0.65, -rz * 0.55],
      [-rx * 0.65, -rz * 0.55],
      [0, rz * 0.65],
      [rx * 0.7, 0],
      [0, -rz * 0.65],
      [-rx * 0.7, 0],
      [rx * 0.4, rz * 0.35],
      [-rx * 0.35, rz * 0.4],
      [rx * 0.75, rz * 0.72],
      [-rx * 0.75, rz * 0.72],
    ];

    const colCount = hasMezzanine ? Math.max(2, sx - 1) : 0;
    const props = getRoomInteriorProps(room);
    for (let attempt = 0; attempt < candidates.length; attempt++) {
      const [ox, oz] = candidates[(slotIdx + attempt) % candidates.length];
      const wx = room.center.x + ox;
      const wz = room.center.z + oz;

      // Never spawn underneath or inside the grand 18-step staircase or north mezzanine overhang!
      if (hasMezzanine && ox < -halfX + 19.2 && oz < -halfZ + 9.2) continue;
      // Never spawn underneath or inside the 20-step spiral staircase shaft!
      if (isSpiral && Math.hypot(ox, oz) < 6.2) continue;
      // Never spawn inside or right against cathedral nave pillars!
      if (hasMezzanine) {
        let nearPillar = false;
        for (let ci = 0; ci < colCount; ci++) {
          const colLocalX = -halfX + 4.4 + (ci * (widthX - 8.8)) / Math.max(1, sx - 2);
          if (
            Math.hypot(ox - colLocalX, oz - (-halfZ + 4.1)) < 1.8 ||
            Math.hypot(ox - colLocalX, oz - (halfZ - 4.1)) < 1.8
          ) {
            nearPillar = true;
            break;
          }
        }
        if (nearPillar) continue;
      }

      const nearPortal = (room.portals ?? []).some(
        (p) => p.floorOffset === 0 && Math.hypot(wx - p.worldX, wz - p.worldZ) < 3.6,
      );
      if (nearPortal) continue;
      const nearProp = props.some(
        (pr) => pr.y < 2 && Math.abs(ox - pr.x) < pr.w / 2 + 1.1 && Math.abs(oz - pr.z) < pr.d / 2 + 1.1,
      );
      if (nearProp) continue;
      return { x: wx, z: wz };
    }
    // Safe south-side fallback strictly clear of the north grand staircase & central spiral shaft
    const safeFallZ = isSpiral ? halfZ - 1.6 : Math.min(3.4, halfZ * 0.45);
    const safeFallX = isSpiral ? halfX - 1.6 : slotIdx % 2 === 0 ? 2.2 : -2.2;
    return { x: room.center.x + safeFallX, z: room.center.z + safeFallZ };
  };

  const placeItemOnProp = (itemId: ItemId, room: DreamRoom) => {
    const propTypes: ('barrel' | 'crate' | 'pedestal' | 'table')[] = ['pedestal', 'table', 'barrel', 'crate'];
    const slotIdx = roomSlotIndex.get(room.id) ?? 0;
    roomSlotIndex.set(room.id, slotIdx + 1);
    const chosenProp = propTypes[(pickups.length + slotIdx) % propTypes.length];
    const anchor = getSafeItemAnchor(room, slotIdx);
    pickups.push({
      id: `pickup_${pickups.length}`,
      itemId,
      position: { x: anchor.x, y: room.elevation + 1.12, z: anchor.z },
      rotationY: rng.next() * Math.PI * 2,
      placement: 'prop',
      propSupport: chosenProp,
      collected: false,
      roomId: room.id,
    });
  };

  for (const { door } of gatedRoomsInfo) {
    if (door.type === 'dark_cloud') {
      placeItemOnProp('thunderbolt', nextDistributedRoom());
    } else if (door.type === 'beetle_door') {
      placeItemOnProp('golden_sword', nextDistributedRoom());
    } else if (door.type === 'stone_wall') {
      const freeSt = statueRooms.find((r) => !lockedSubtrees.has(r.id)) ?? nextDistributedRoom();
      placeItemOnProp('small_angel_statue', freeSt);
    } else if (door.type === 'trap_door') {
      for (let c = 0; c < 3; c++) placeItemOnProp('candle', nextDistributedRoom());
    } else if (door.type === 'symbol_door' && door.symbolCode) {
      for (let s = 0; s < 3; s++) {
        const clueRoom = nextDistributedRoom();
        symbolClues.push({
          id: `clue_${symbolClues.length}`,
          symbolIndex: door.symbolCode[s],
          position: {
            x: clueRoom.center.x,
            y: clueRoom.elevation + 2.2,
            z: clueRoom.center.z - clueRoom.size.z / 2 + 0.55,
          },
          rotationY: 0,
          discovered: false,
          roomId: clueRoom.id,
        });
      }
    }
  }

  // Distribute normal exploration supplies across ALL remaining unused rooms so NO wing is empty!
  const normalPool: ItemId[] = rng.shuffle([
    'spirit_bell',
    'painting',
    'glass_eye',
    'rusted_compass',
    'distraction_bell',
    'spirit_bell',
    'painting',
  ]);
  for (const normalItem of normalPool) {
    placeItemOnProp(normalItem, nextDistributedRoom());
  }

  // Place 3 Dream Eggs atop stepped altars in the 3 Reliquary Sanctuaries
  for (const er of eggRooms) {
    pickups.push({
      id: `pickup_${pickups.length}`,
      itemId: 'egg',
      position: { x: er.center.x, y: er.elevation + 2.05, z: er.center.z },
      placement: 'hover',
      collected: false,
      roomId: er.id,
    });
  }

  // Place 3 Flush Floor Mouths in the 3 Sacrificial Pit Halls (y = elevation!)
  const mouths: DreamMouth[] = mouthRooms.map((mr, index) => ({
    id: `mouth_${index}`,
    index,
    position: { x: mr.center.x, y: mr.elevation, z: mr.center.z },
    rotationY: rng.next() * Math.PI * 2,
    fed: false,
    roomId: mr.id,
  }));

  // Place Wooden Exit Door inside Sanctuary Apse
  const exitDoorId = `door_${doors.length}`;
  doors.push({
    id: exitDoorId,
    type: 'wooden_exit',
    position: { x: exitRoom.center.x, y: exitRoom.elevation, z: exitRoom.center.z - exitRoom.size.z / 2 + 1.8 },
    rotationY: 0,
    unlocked: false,
    fromRoomId: exitRoom.id,
    toRoomId: exitRoom.id,
  });

  // Place 2 Relic Chests + Matching Keys in free rooms (Legged Fish is now a Charm, NOT a chest drop!)
  const chestColors: ('red' | 'blue' | 'gold' | 'emerald')[] = rng.shuffle(['red', 'blue', 'gold', 'emerald']);
  const chestRewards: ItemId[] = rng.shuffle(['glass_eye', 'rusted_compass', 'distraction_bell', 'spirit_bell']);
  const chests: DreamChest[] = [];
  const chestRooms = rng.shuffle(safeFreeRooms).slice(0, 2);
  for (let i = 0; i < chestRooms.length; i++) {
    const cr = chestRooms[i];
    const color = chestColors[i];
    const reqKey = `key_${color}` as ItemId;
    chests.push({
      id: `chest_${i}`,
      color,
      requiredKey: reqKey,
      position: { x: cr.center.x, y: cr.elevation, z: cr.center.z },
      rotationY: 0,
      opened: false,
      rewardItemId: chestRewards[i],
      roomId: cr.id,
    });
    placeItemOnProp(reqKey, nextDistributedRoom());
  }

  // Place 3 Surreal Neutral Dream Creatures in quiet halls (interact with E to gamble for Boons or risk Curses!)
  const neutralTemplates: { type: NeutralCreatureType; name: string; gift: ItemId }[] = [
    { type: 'porcelain_monk', name: 'Porcelain Bell-Keeper', gift: 'distraction_bell' },
    { type: 'moth_oracle', name: 'Lunar Moth Oracle', gift: 'painting' },
    { type: 'clockwork_deer', name: 'Cloud-Antlered Stag', gift: 'rusted_compass' },
  ];
  const neutralCandidates = rng.shuffle(safeFreeRooms).slice(0, 3);
  const neutralCreatures: DreamNeutralCreature[] = neutralCandidates.map((nr, idx) => {
    const tpl = neutralTemplates[idx % neutralTemplates.length];
    const anchor = getSafeItemAnchor(nr, 4 + idx);
    return {
      id: `neutral_${idx}`,
      type: tpl.type,
      name: tpl.name,
      position: { x: anchor.x, y: nr.elevation, z: anchor.z },
      rotationY: rng.next() * Math.PI * 2,
      roomId: nr.id,
      giftItemId: tpl.gift,
      interacted: false,
    };
  });

  // Place decorative statues in Weeping Cloister & Cathedrals
  const statues: DreamStatue[] = [];
  for (const r of rooms) {
    if (r.variant === 'weeping_cloister' || r.variant === 'colossal_cathedral') {
      const offsets: [number, number][] = [
        [-r.size.x * 0.3, -r.size.z * 0.25],
        [r.size.x * 0.3, -r.size.z * 0.25],
        [-r.size.x * 0.3, r.size.z * 0.25],
        [r.size.x * 0.3, r.size.z * 0.25],
      ];
      offsets.forEach(([ox, oz]) => {
        statues.push({
          id: `statue_${statues.length}`,
          position: { x: r.center.x + ox, y: r.elevation, z: r.center.z + oz },
          rotationY: ox > 0 ? -Math.PI / 2 : Math.PI / 2,
          roomId: r.id,
          isEntity: false,
        });
      });
    }
  }

  // Mark 2 unlocked portals as Crouch-Under Iron Portcullises!
  const doorEdgeKeys = new Set(
    doors.map((d) => (d.fromRoomId < d.toRoomId ? `${d.fromRoomId}|${d.toRoomId}` : `${d.toRoomId}|${d.fromRoomId}`)),
  );
  const crouchCandidates: string[] = [];
  for (const r of rooms) {
    if (r.isCloud || r.type === 'start') continue;
    for (const p of r.portals ?? []) {
      const key = r.id < p.targetRoomId ? `${r.id}|${p.targetRoomId}` : `${p.targetRoomId}|${r.id}`;
      if (!doorEdgeKeys.has(key) && !crouchCandidates.includes(key)) {
        crouchCandidates.push(key);
      }
    }
  }
  const crouchEdges = rng.shuffle(crouchCandidates).slice(0, 2);
  const crouchSet = new Set(crouchEdges);
  for (const r of rooms) {
    for (const p of r.portals ?? []) {
      const key = r.id < p.targetRoomId ? `${r.id}|${p.targetRoomId}` : `${p.targetRoomId}|${r.id}`;
      if (crouchSet.has(key)) p.isCrouch = true;
    }
  }

  // Select Entities using live 01_GAME_CONFIG/entities_settings.js (entityLimit & enabledTypes!)
  const modEntities = getModConfig().entities;
  const defaultPool: EntityType[] = [
    'eye_spider',
    'cloud_man',
    'stone_statue',
    'black_slug',
    'the_listener',
    'long_man',
  ];
  const pool: EntityType[] =
    modEntities.enabledTypes && modEntities.enabledTypes.length > 0
      ? modEntities.enabledTypes
      : defaultPool;
  const clampedLimit = Math.max(0, Math.min(pool.length, Math.round(modEntities.entityLimit)));
  const selectedEntityTypes = rng.shuffle(pool).slice(0, clampedLimit);
  const spawnCandidates = rng.shuffle(rooms.filter((r) => r.depth >= 2 && !r.isCloud));
  const entitySpawns: EntitySpawn[] = selectedEntityTypes.map((type, idx) => {
    const r = spawnCandidates[idx % Math.max(1, spawnCandidates.length)] ?? rooms[rooms.length - 1];
    return {
      id: `entity_${idx}`,
      type,
      roomId: r.id,
      position: { x: r.center.x, y: r.elevation, z: r.center.z },
    };
  });

  return {
    seed,
    dreamLevel: 1,
    rooms,
    doors,
    pickups,
    chests,
    mouths,
    statues,
    symbolClues,
    entitySpawns,
    neutralCreatures,
    selectedEntityTypes,
    crouchEdges,
    spawnPoint: { x: startRoom.center.x, y: startRoom.elevation + 1.7, z: startRoom.center.z + 2 },
    exitDoorId,
  };
}

/**
 * Exact Multi-Cell 3D AABB Colliders for the 22-template Castle Monastery.
 * Every 8m perimeter cell edge matches its exact 3D wall/portal/portcullis/lookout mesh to the millimeter!
 */
export function buildMultiCellCastleColliders(dream: GeneratedDream): { walls: AABB[]; floors: AABB[] } {
  const walls: AABB[] = [];
  const floors: AABB[] = [];
  const halfT = CASTLE_WALL_THICKNESS / 2;
  const doorHalf = CASTLE_DOORWAY_WIDTH / 2;

  for (const room of dream.rooms) {
    const sx = room.spanX ?? 1;
    const sy = room.spanY ?? 1;
    const sz = room.spanZ ?? 1;
    const minX = room.gridX * GRID_UNIT;
    const maxX = minX + sx * GRID_UNIT;
    const minZ = room.gridZ * GRID_UNIT;
    const maxZ = minZ + sz * GRID_UNIT;
    const y0 = room.elevation;
    const cx = room.center.x;
    const cz = room.center.z;

    // 1. CLOUD VIADUCT (jumpable sky chasm + solid ruined corner stone pillars!)
    if (room.isCloud) {
      floors.push({
        minX: cx - 3.4,
        maxX: cx + 3.4,
        minY: y0 - 1,
        maxY: y0,
        minZ: cz - 3.4,
        maxZ: cz + 3.4,
        isCloud: true,
      });
      // Solid colliders for the 4 ruined corner ashlar pillars on the cloud island
      for (const [px, pz] of [
        [-2.9, -2.9],
        [2.9, -2.9],
        [-2.9, 2.9],
        [2.9, 2.9],
      ]) {
        walls.push({
          minX: cx + px - 0.38,
          maxX: cx + px + 0.38,
          minY: y0,
          maxY: y0 + 5.2,
          minZ: cz + pz - 0.38,
          maxZ: cz + pz + 0.38,
        });
      }
      for (const p of room.portals ?? []) {
        if (p.dir === 'north') {
          floors.push({ minX: p.worldX - 2.3, maxX: p.worldX + 2.3, minY: y0 - 1, maxY: y0, minZ: minZ, maxZ: minZ + 3.2, isCloud: true });
        } else if (p.dir === 'south') {
          floors.push({ minX: p.worldX - 2.3, maxX: p.worldX + 2.3, minY: y0 - 1, maxY: y0, minZ: maxZ - 3.2, maxZ: maxZ, isCloud: true });
        } else if (p.dir === 'west') {
          floors.push({ minX: minX, maxX: minX + 3.2, minY: y0 - 1, maxY: y0, minZ: p.worldZ - 2.3, maxZ: p.worldZ + 2.3, isCloud: true });
        } else {
          floors.push({ minX: maxX - 3.2, maxX: maxX, minY: y0 - 1, maxY: y0, minZ: p.worldZ - 2.3, maxZ: p.worldZ + 2.3, isCloud: true });
        }
      }
      continue;
    }

    // 2. MAIN GROUND FLOOR SLAB
    floors.push({ minX, maxX, minY: y0 - 1, maxY: y0, minZ, maxZ });

    // 3. WALKABLE 20-STEP SPIRAL STONE STAIRCASE inside spiral_tower (2×2×2) & bell_belfry (2×2×2)
    if (room.variant === 'spiral_tower' || room.variant === 'bell_belfry') {
      const steps = 20;
      const stepRise = FLOOR_HEIGHT / steps; // 0.34m per step!
      // Central stone newel column
      walls.push({
        minX: cx - 1.1,
        maxX: cx + 1.1,
        minY: y0,
        maxY: y0 + FLOOR_HEIGHT * 2,
        minZ: cz - 1.1,
        maxZ: cz + 1.1,
      });
      for (let s = 0; s < steps; s++) {
        const ang = (s / steps) * Math.PI * 2 - Math.PI / 2;
        const rMid = 3.0;
        const stx = cx + Math.cos(ang) * rMid;
        const stz = cz + Math.sin(ang) * rMid;
        const stepTop = y0 + (s + 1) * stepRise;
        floors.push({
          minX: stx - 1.5,
          maxX: stx + 1.5,
          minY: Math.max(y0, stepTop - 0.55),
          maxY: stepTop,
          minZ: stz - 1.5,
          maxZ: stz + 1.5,
        });
      }
      // Upper Floor (y0 + FLOOR_HEIGHT) perimeter walkway ring around the spiral shaft (x in [cx-4.5, cx+4.5], z in [cz-4.5, cz+4.5])
      const uy = y0 + FLOOR_HEIGHT;
      floors.push(
        { minX, maxX, minY: uy - 0.5, maxY: uy, minZ, maxZ: cz - 4.4 },
        { minX, maxX, minY: uy - 0.5, maxY: uy, minZ: cz + 4.4, maxZ },
        { minX, maxX: cx - 4.4, minY: uy - 0.5, maxY: uy, minZ: cz - 4.4, maxZ: cz + 4.4 },
        { minX: cx + 4.4, maxX, minY: uy - 0.5, maxY: uy, minZ: cz - 4.4, maxZ: cz + 4.4 },
        // Top spiral landing bridge connecting step 20 to North walkway
        { minX: cx - 2.2, maxX: cx + 2.2, minY: uy - 0.5, maxY: uy, minZ: cz - 4.8, maxZ: cz - 1.3 },
      );
    }

    // 4. TWO-LEVELS-IN-ONE-ROOM UPPER MEZZANINE GALLERY + GRAND STAIRCASE
    //    for colossal_cathedral (6×6×2), grand_nave_hall (9×3×2), mezzanine_library (4×3×2), vaulted_rotunda (3×3×2)!
    if (
      sy === 2 &&
      (room.variant === 'colossal_cathedral' ||
        room.variant === 'grand_nave_hall' ||
        room.variant === 'mezzanine_library' ||
        room.variant === 'vaulted_rotunda')
    ) {
      const uy = y0 + FLOOR_HEIGHT;
      const galleryDepth = 4.2;
      // Full perimeter upper gallery walkway at y = FLOOR_HEIGHT (6.8m) so ANY upper-floor portal connects seamlessly!
      floors.push(
        { minX, maxX, minY: uy - 0.5, maxY: uy, minZ, maxZ: minZ + galleryDepth },
        { minX, maxX, minY: uy - 0.5, maxY: uy, minZ: maxZ - galleryDepth, maxZ },
        { minX, maxX: minX + galleryDepth, minY: uy - 0.5, maxY: uy, minZ: minZ + galleryDepth, maxZ: maxZ - galleryDepth },
        { minX: maxX - galleryDepth, maxX, minY: uy - 0.5, maxY: uy, minZ: minZ + galleryDepth, maxZ: maxZ - galleryDepth },
      );
      // Grand 18-step stone staircase climbing from ground floor -> upper gallery along the North side!
      const stairSteps = 18;
      const rise = FLOOR_HEIGHT / stairSteps;
      for (let s = 0; s < stairSteps; s++) {
        const stTop = y0 + (s + 1) * rise;
        const stX = minX + galleryDepth + (stairSteps - 1 - s) * 0.72;
        floors.push({
          minX: stX - 0.4,
          maxX: stX + 0.4,
          minY: Math.max(y0, stTop - 0.6),
          maxY: stTop,
          minZ: minZ + galleryDepth,
          maxZ: minZ + galleryDepth + 2.8,
        });
        // Solid stone under-stair masonry collider (leaves step-up clearance while blocking walk-through from the side!)
        if (s >= 2) {
          walls.push({
            minX: stX - 0.36,
            maxX: stX + 0.36,
            minY: y0,
            maxY: stTop - 0.45,
            minZ: minZ + galleryDepth,
            maxZ: minZ + galleryDepth + 2.8,
          });
        }
      }

      // Solid colliders for ALL towering Cathedral Nave Columns supporting the Upper Gallery!
      const widthX = sx * GRID_UNIT;
      const halfX = widthX / 2;
      const colCount = Math.max(2, sx - 1);
      const colR = 0.56;
      for (let i = 0; i < colCount; i++) {
        const colLocalX = -halfX + 4.4 + (i * (widthX - 8.8)) / Math.max(1, sx - 2);
        const colWX = cx + colLocalX;
        for (const colWZ of [minZ + 4.1, maxZ - 4.1]) {
          walls.push({
            minX: colWX - colR,
            maxX: colWX + colR,
            minY: y0,
            maxY: y0 + sy * FLOOR_HEIGHT,
            minZ: colWZ - colR,
            maxZ: colWZ + colR,
          });
        }
      }
    }

    // 5. FIXED STARTING COURTYARD DREAM BEDSTEAD COLLIDER (solid walls + walkable top surface)
    if (room.type === 'start') {
      walls.push({
        minX: cx - 1.35,
        maxX: cx + 1.35,
        minY: y0,
        maxY: y0 + 0.72,
        minZ: cz + 4.85,
        maxZ: cz + 7.95,
      });
      floors.push({
        minX: cx - 1.35,
        maxX: cx + 1.35,
        minY: y0 + 0.42,
        maxY: y0 + 0.72,
        minZ: cz + 4.85,
        maxZ: cz + 7.95,
      });
    }

    // 5b. STEPPED EGG SHRINE ALTAR (reliquary_sanctuary)
    if (room.type === 'egg_room') {
      const tiers = [
        { halfW: 3.6, topY: 0.3 },
        { halfW: 2.9, topY: 0.6 },
        { halfW: 2.2, topY: 0.9 },
        { halfW: 1.5, topY: 1.2 },
      ];
      for (const tier of tiers) {
        floors.push({
          minX: cx - tier.halfW,
          maxX: cx + tier.halfW,
          minY: y0,
          maxY: y0 + tier.topY,
          minZ: cz - tier.halfW,
          maxZ: cz + tier.halfW,
        });
      }
    }

    // 6. EXACT PERIMETER CELL-EDGE WALLS & PORTALS (for EVERY floor level of this room!)
    for (let fo = 0; fo < sy; fo++) {
      const fy0 = y0 + fo * FLOOR_HEIGHT;
      const fy1 = fy0 + FLOOR_HEIGHT;

      // North & South edges (along X, sx cells)
      for (const dir of ['north', 'south'] as const) {
        const wz = dir === 'north' ? minZ : maxZ;
        for (let ci = 0; ci < sx; ci++) {
          const segMinX = minX + ci * GRID_UNIT;
          const segMaxX = segMinX + GRID_UNIT;
          const segMidX = (segMinX + segMaxX) / 2;
          const portal = room.portals?.find((p) => p.dir === dir && p.cellOffset === ci && p.floorOffset === fo);

          if (!portal) {
            walls.push({ minX: segMinX, maxX: segMaxX, minY: fy0, maxY: fy1, minZ: wz - halfT, maxZ: wz + halfT });
          } else {
            walls.push({ minX: segMinX, maxX: segMidX - doorHalf, minY: fy0, maxY: fy1, minZ: wz - halfT, maxZ: wz + halfT });
            walls.push({ minX: segMidX + doorHalf, maxX: segMaxX, minY: fy0, maxY: fy1, minZ: wz - halfT, maxZ: wz + halfT });
            if (portal.isCrouch) {
              walls.push({ minX: segMidX - doorHalf, maxX: segMidX + doorHalf, minY: fy0 + 1.35, maxY: fy1, minZ: wz - halfT, maxZ: wz + halfT });
            }
          }
        }
      }

      // West & East edges (along Z, sz cells)
      for (const dir of ['west', 'east'] as const) {
        const wx = dir === 'west' ? minX : maxX;
        for (let ci = 0; ci < sz; ci++) {
          const segMinZ = minZ + ci * GRID_UNIT;
          const segMaxZ = segMinZ + GRID_UNIT;
          const segMidZ = (segMinZ + segMaxZ) / 2;
          const portal = room.portals?.find((p) => p.dir === dir && p.cellOffset === ci && p.floorOffset === fo);

          if (!portal) {
            walls.push({ minX: wx - halfT, maxX: wx + halfT, minY: fy0, maxY: fy1, minZ: segMinZ, maxZ: segMaxZ });
          } else {
            walls.push({ minX: wx - halfT, maxX: wx + halfT, minY: fy0, maxY: fy1, minZ: segMinZ, maxZ: segMidZ - doorHalf });
            walls.push({ minX: wx - halfT, maxX: wx + halfT, minY: fy0, maxY: fy1, minZ: segMidZ + doorHalf, maxZ: segMaxZ });
            if (portal.isCrouch) {
              walls.push({ minX: wx - halfT, maxX: wx + halfT, minY: fy0 + 1.35, maxY: fy1, minZ: segMidZ - doorHalf, maxZ: segMidZ + doorHalf });
            }
          }
        }
      }
    }

    // 7. DEFAULT COLLISION FOR EVERY INTERIOR PROP (both horizontal walls AND walkable top floor surfaces
    //    so players can NEVER jump or fall through tables, pews, desks, barrels, or crates!)
    for (const prop of getRoomInteriorProps(room)) {
      const worldX = cx + prop.x;
      const worldY = y0 + prop.y;
      const worldZ = cz + prop.z;
      const isRotated90 = Math.abs(Math.sin(prop.rotY)) > 0.7;
      const hx = (isRotated90 ? prop.d : prop.w) / 2;
      const hz = (isRotated90 ? prop.w : prop.d) / 2;
      if (prop.kind === 'dais') {
        floors.push({
          minX: worldX - hx,
          maxX: worldX + hx,
          minY: worldY,
          maxY: worldY + prop.h,
          minZ: worldZ - hz,
          maxZ: worldZ + hz,
        });
      } else {
        walls.push({
          minX: worldX - hx,
          maxX: worldX + hx,
          minY: worldY,
          maxY: worldY + prop.h,
          minZ: worldZ - hz,
          maxZ: worldZ + hz,
        });
        // Add walkable top surface for every climbable/jumpable prop so jumping on top lands cleanly instead of clipping through!
        if (prop.h <= 2.4) {
          floors.push({
            minX: worldX - hx,
            maxX: worldX + hx,
            minY: worldY + prop.h - 0.35,
            maxY: worldY + prop.h,
            minZ: worldZ - hz,
            maxZ: worldZ + hz,
          });
        }
      }
    }
  }

  // 8. DEFAULT COLLISION FOR ALL REMAINING WORLD OBJECTS (Statues, Chests, Pickup Prop Pedestals/Tables/Barrels, Neutral Creatures)
  for (const st of dream.statues) {
    walls.push({
      minX: st.position.x - 0.56,
      maxX: st.position.x + 0.56,
      minY: st.position.y,
      maxY: st.position.y + 2.6,
      minZ: st.position.z - 0.56,
      maxZ: st.position.z + 0.56,
    });
  }
  for (const ch of dream.chests) {
    const chH = 0.92;
    walls.push({
      minX: ch.position.x - 0.68,
      maxX: ch.position.x + 0.68,
      minY: ch.position.y,
      maxY: ch.position.y + chH,
      minZ: ch.position.z - 0.52,
      maxZ: ch.position.z + 0.52,
    });
    floors.push({
      minX: ch.position.x - 0.68,
      maxX: ch.position.x + 0.68,
      minY: ch.position.y + chH - 0.3,
      maxY: ch.position.y + chH,
      minZ: ch.position.z - 0.52,
      maxZ: ch.position.z + 0.52,
    });
  }
  for (const p of dream.pickups) {
    if (p.placement !== 'prop' || !p.propSupport) continue;
    const baseY = p.position.y - 1.12;
    const supH = 1.02;
    const r = p.propSupport === 'table' ? 0.62 : 0.48;
    walls.push({
      minX: p.position.x - r,
      maxX: p.position.x + r,
      minY: baseY,
      maxY: baseY + supH,
      minZ: p.position.z - r,
      maxZ: p.position.z + r,
    });
    floors.push({
      minX: p.position.x - r,
      maxX: p.position.x + r,
      minY: baseY + supH - 0.3,
      maxY: baseY + supH,
      minZ: p.position.z - r,
      maxZ: p.position.z + r,
    });
  }
  for (const nc of dream.neutralCreatures ?? []) {
    walls.push({
      minX: nc.position.x - 0.55,
      maxX: nc.position.x + 0.55,
      minY: nc.position.y,
      maxY: nc.position.y + 2.1,
      minZ: nc.position.z - 0.55,
      maxZ: nc.position.z + 0.55,
    });
  }

  // Locked puzzle doors
  for (const door of dream.doors) {
    if (door.type === 'wooden_exit' || door.type === 'torii_exit' || door.unlocked) continue;
    const isX = Math.abs(door.rotationY) > 0.5;
    walls.push({
      minX: door.position.x - (isX ? 0.5 : doorHalf),
      maxX: door.position.x + (isX ? 0.5 : doorHalf),
      minY: door.position.y,
      maxY: door.position.y + FLOOR_HEIGHT,
      minZ: door.position.z - (isX ? doorHalf : 0.5),
      maxZ: door.position.z + (isX ? doorHalf : 0.5),
      doorId: door.id,
    });
  }

  return { walls, floors };
}

export interface RoomInteriorProp {
  kind:
    | 'bookshelf'
    | 'pew'
    | 'desk'
    | 'table'
    | 'barrel'
    | 'crate'
    | 'candelabra'
    | 'pulpit'
    | 'astrolabe'
    | 'dais'
    | 'brazier';
  x: number;
  y: number;
  z: number;
  rotY: number;
  w: number;
  h: number;
  d: number;
}

/**
 * Single source of truth for EVERY interior object inside a room (used by BOTH 3D rendering and collision).
 * Guarantees:
 * - ZERO props placed in front of ANY doorway portal (>= 4.6m clearance)
 * - ZERO props overlapping the grand staircase or spiral stair shaft
 * - ZERO props overlapping each other (>= 0.8m separation)
 */
export function getRoomInteriorProps(room: DreamRoom): RoomInteriorProp[] {
  if (room.isCloud) return [];
  const sx = room.spanX ?? 1;
  const sy = room.spanY ?? 1;
  const sz = room.spanZ ?? 1;
  const widthX = sx * GRID_UNIT;
  const widthZ = sz * GRID_UNIT;
  const halfX = widthX / 2;
  const halfZ = widthZ / 2;
  const variant = room.variant ?? room.type;
  const placed: RoomInteriorProp[] = [];

  const hasMezzanine =
    sy === 2 &&
    (variant === 'colossal_cathedral' ||
      variant === 'grand_nave_hall' ||
      variant === 'mezzanine_library' ||
      variant === 'vaulted_rotunda');
  const isSpiral = variant === 'spiral_tower' || variant === 'bell_belfry';

  const tryPlace = (p: RoomInteriorProp) => {
    const isRot90 = Math.abs(Math.sin(p.rotY)) > 0.7;
    const hx = (isRot90 ? p.d : p.w) / 2;
    const hz = (isRot90 ? p.w : p.d) / 2;

    // 1. Stay strictly inside the room's inner walls (with 0.65m wall margin)
    if (p.x - hx < -halfX + 0.65 || p.x + hx > halfX - 0.65) return;
    if (p.z - hz < -halfZ + 0.65 || p.z + hz > halfZ - 0.65) return;

    // 2. NEVER block or sit in front of ANY doorway portal on the same floor!
    const propFloor = p.y >= FLOOR_HEIGHT * 0.5 ? 1 : 0;
    const wx = room.center.x + p.x;
    const wz = room.center.z + p.z;
    const clearR = Math.max(hx, hz) + 3.8;
    for (const portal of room.portals ?? []) {
      if (portal.floorOffset !== propFloor) continue;
      if (Math.hypot(wx - portal.worldX, wz - portal.worldZ) < clearR) return;
    }

    // 3. Never overlap the grand 18-step staircase or spiral stair shaft
    if (hasMezzanine && propFloor === 0 && p.z - hz < -halfZ + 7.6 && p.x - hx < -halfX + 18.5) return;
    if (isSpiral && Math.hypot(p.x, p.z) < 5.4) return;

    // 4. Never overlap the center objective altar/mouth/start pedestal
    if (
      (room.type === 'egg_room' || room.type === 'mouth_room' || room.type === 'start') &&
      p.kind !== 'brazier' &&
      Math.hypot(p.x, p.z) < 4.8
    ) {
      return;
    }

    // 5. Never overlap any already-placed prop on the same floor (0.7m spacing buffer)
    for (const other of placed) {
      if (Math.abs(other.y - p.y) > 2.5) continue;
      const oRot90 = Math.abs(Math.sin(other.rotY)) > 0.7;
      const ohx = (oRot90 ? other.d : other.w) / 2;
      const ohz = (oRot90 ? other.w : other.d) / 2;
      if (
        Math.abs(p.x - other.x) < hx + ohx + 0.7 &&
        Math.abs(p.z - other.z) < hz + ohz + 0.7
      ) {
        return;
      }
    }

    placed.push(p);
  };

  // Start Courtyard: 4 corner braziers
  if (room.type === 'start') {
    for (const [bx, bz] of [
      [-6.5, -6.5],
      [6.5, -6.5],
      [-6.5, 6.5],
      [6.5, 6.5],
    ]) {
      tryPlace({ kind: 'brazier', x: bx, y: 0, z: bz, rotY: 0, w: 1.2, h: 1.8, d: 1.2 });
    }
  }

  // Colossal Cathedral & Grand Nave Hall: Pews, pulpit lectern, candelabras & upper-mezzanine bookshelves
  if (variant === 'colossal_cathedral' || variant === 'grand_nave_hall') {
    for (const px of [-10, -4, 4, 10]) {
      tryPlace({ kind: 'pew', x: px, y: 0, z: -5.2, rotY: 0, w: 4.2, h: 1.25, d: 0.75 });
      tryPlace({ kind: 'pew', x: px, y: 0, z: 5.2, rotY: Math.PI, w: 4.2, h: 1.25, d: 0.75 });
    }
    tryPlace({ kind: 'pulpit', x: 0, y: 0, z: -2.4, rotY: 0, w: 1.0, h: 1.55, d: 0.85 });
    for (const [cx, cz] of [
      [-14, -3.4],
      [14, -3.4],
      [-14, 3.4],
      [14, 3.4],
    ]) {
      tryPlace({ kind: 'candelabra', x: cx, y: 0, z: cz, rotY: 0, w: 0.7, h: 2.3, d: 0.7 });
    }
    // Upper mezzanine wall bookshelves (only placed if clear of upper portals!)
    tryPlace({ kind: 'bookshelf', x: -6, y: FLOOR_HEIGHT, z: halfZ - 1.25, rotY: Math.PI, w: 3.0, h: 3.5, d: 0.8 });
    tryPlace({ kind: 'bookshelf', x: 6, y: FLOOR_HEIGHT, z: halfZ - 1.25, rotY: Math.PI, w: 3.0, h: 3.5, d: 0.8 });
  }

  // Mezzanine Library: Ground & upper bookshelves + scholar study desks
  if (variant === 'mezzanine_library') {
    for (const bx of [-8.5, -3.5, 3.5, 8.5]) {
      tryPlace({ kind: 'bookshelf', x: bx, y: 0, z: halfZ - 1.25, rotY: Math.PI, w: 3.0, h: 3.8, d: 0.8 });
      tryPlace({ kind: 'bookshelf', x: bx, y: FLOOR_HEIGHT, z: halfZ - 1.25, rotY: Math.PI, w: 3.0, h: 3.4, d: 0.8 });
    }
    tryPlace({ kind: 'desk', x: -4.8, y: 0, z: 1.8, rotY: 0, w: 2.2, h: 1.1, d: 1.2 });
    tryPlace({ kind: 'desk', x: 4.8, y: 0, z: -1.6, rotY: Math.PI, w: 2.2, h: 1.1, d: 1.2 });
    tryPlace({ kind: 'candelabra', x: 0, y: 0, z: 0, rotY: 0, w: 0.7, h: 2.3, d: 0.7 });
  }

  // Vaulted Rotunda: Central dais, study desk, and ring of candelabras
  if (variant === 'vaulted_rotunda') {
    tryPlace({ kind: 'dais', x: 0, y: 0, z: 0, rotY: 0, w: 5.4, h: 0.28, d: 5.4 });
    tryPlace({ kind: 'desk', x: 0, y: 0.28, z: 0, rotY: 0, w: 2.2, h: 1.1, d: 1.2 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      tryPlace({
        kind: 'candelabra',
        x: Math.cos(a) * 5.2,
        y: 0,
        z: Math.sin(a) * 5.2,
        rotY: 0,
        w: 0.7,
        h: 2.3,
        d: 0.7,
      });
    }
  }

  // Reliquary Egg Room: Flanking candelabras & prayer pew
  if (room.type === 'egg_room') {
    for (const [cx, cz] of [
      [-5.6, -5.6],
      [5.6, -5.6],
      [-5.6, 5.6],
      [5.6, 5.6],
    ]) {
      tryPlace({ kind: 'candelabra', x: cx, y: 0, z: cz, rotY: 0, w: 0.7, h: 2.3, d: 0.7 });
    }
    tryPlace({ kind: 'pew', x: 0, y: 0, z: 6.4, rotY: Math.PI, w: 4.2, h: 1.25, d: 0.75 });
  }

  // Mouth Room: 4 basalt fire braziers
  if (room.type === 'mouth_room') {
    for (const [bx, bz] of [
      [-4.8, -4.8],
      [4.8, -4.8],
      [-4.8, 4.8],
      [4.8, 4.8],
    ]) {
      tryPlace({ kind: 'brazier', x: bx, y: 0, z: bz, rotY: 0, w: 1.0, h: 1.4, d: 1.0 });
    }
  }

  // Barrel Cellar: Barrels, crates & storage shelf
  if (variant === 'barrel_cellar') {
    for (const [bx, bz] of [
      [-7.2, -3.5],
      [-5.6, -4.1],
      [6.8, 3.6],
      [5.2, 4.2],
      [-6.5, 3.9],
      [0, -4.5],
    ]) {
      tryPlace({ kind: 'barrel', x: bx, y: 0, z: bz, rotY: 0, w: 1.0, h: 1.15, d: 1.0 });
    }
    tryPlace({ kind: 'crate', x: 6.8, y: 0, z: -3.8, rotY: 0, w: 1.0, h: 1.0, d: 1.0 });
    tryPlace({ kind: 'crate', x: 5.4, y: 0, z: -4.0, rotY: 0, w: 1.0, h: 1.0, d: 1.0 });
    tryPlace({ kind: 'bookshelf', x: 0, y: 0, z: halfZ - 1.25, rotY: Math.PI, w: 3.0, h: 3.2, d: 0.8 });
  }

  // Refectory Hall: Banquet tables & wall shelves
  if (variant === 'refectory_banquet') {
    for (const tx of [-9.5, 0, 9.5]) {
      tryPlace({ kind: 'table', x: tx, y: 0, z: 0, rotY: 0, w: 6.4, h: 1.0, d: 3.6 });
    }
    tryPlace({ kind: 'bookshelf', x: -11, y: 0, z: halfZ - 1.25, rotY: Math.PI, w: 3.0, h: 3.4, d: 0.8 });
    tryPlace({ kind: 'bookshelf', x: 11, y: 0, z: halfZ - 1.25, rotY: Math.PI, w: 3.0, h: 3.4, d: 0.8 });
  }

  // Dungeon Cellblock: Guard desk & crates
  if (variant === 'dungeon_cellblock') {
    tryPlace({ kind: 'desk', x: 0, y: 0, z: 3.6, rotY: Math.PI, w: 2.2, h: 1.1, d: 1.2 });
    tryPlace({ kind: 'crate', x: -8, y: 0, z: 4.0, rotY: 0, w: 1.0, h: 1.0, d: 1.0 });
    tryPlace({ kind: 'crate', x: 8, y: 0, z: 4.0, rotY: 0, w: 1.0, h: 1.0, d: 1.0 });
  }

  // Long Corridors: Wall bookshelves & candelabras strictly clear of doorways!
  if (variant === 'long_corridor' || variant === 'north_corridor') {
    if (sx > sz) {
      tryPlace({ kind: 'bookshelf', x: -6, y: 0, z: -halfZ + 1.15, rotY: 0, w: 2.6, h: 3.2, d: 0.8 });
      tryPlace({ kind: 'bookshelf', x: 6, y: 0, z: halfZ - 1.15, rotY: Math.PI, w: 2.6, h: 3.2, d: 0.8 });
      tryPlace({ kind: 'candelabra', x: 0, y: 0, z: -halfZ + 1.2, rotY: 0, w: 0.7, h: 2.3, d: 0.7 });
    } else {
      tryPlace({ kind: 'bookshelf', x: -halfX + 1.15, y: 0, z: -6, rotY: Math.PI / 2, w: 2.6, h: 3.2, d: 0.8 });
      tryPlace({ kind: 'bookshelf', x: halfX - 1.15, y: 0, z: 6, rotY: -Math.PI / 2, w: 2.6, h: 3.2, d: 0.8 });
      tryPlace({ kind: 'candelabra', x: -halfX + 1.2, y: 0, z: 0, rotY: 0, w: 0.7, h: 2.3, d: 0.7 });
    }
  }

  // Cliffside Lookout: Brass astrolabe, viewing benches & candelabras
  if (variant === 'cliffside_lookout') {
    tryPlace({ kind: 'astrolabe', x: 0, y: 0, z: 0, rotY: 0, w: 1.5, h: 2.1, d: 1.5 });
    tryPlace({ kind: 'pew', x: -6.5, y: 0, z: 0, rotY: Math.PI / 2, w: 3.6, h: 1.25, d: 0.75 });
    tryPlace({ kind: 'pew', x: 6.5, y: 0, z: 0, rotY: -Math.PI / 2, w: 3.6, h: 1.25, d: 0.75 });
    tryPlace({ kind: 'candelabra', x: -10.5, y: 0, z: -4.2, rotY: 0, w: 0.7, h: 2.3, d: 0.7 });
    tryPlace({ kind: 'candelabra', x: 10.5, y: 0, z: -4.2, rotY: 0, w: 0.7, h: 2.3, d: 0.7 });
  }

  // Cloisters & Sanctuary Apse: Choir pews, scholar desk & candelabras
  if (variant === 'weeping_cloister' || variant === 'great_cloister' || variant === 'sanctuary_apse') {
    tryPlace({ kind: 'pew', x: -4.8, y: 0, z: -3.6, rotY: 0, w: 3.6, h: 1.25, d: 0.75 });
    tryPlace({ kind: 'pew', x: 4.8, y: 0, z: 3.6, rotY: Math.PI, w: 3.6, h: 1.25, d: 0.75 });
    tryPlace({ kind: 'desk', x: 0, y: 0, z: halfZ - 2.4, rotY: Math.PI, w: 2.2, h: 1.1, d: 1.2 });
    tryPlace({ kind: 'candelabra', x: -6.4, y: 0, z: 4.0, rotY: 0, w: 0.7, h: 2.3, d: 0.7 });
    tryPlace({ kind: 'candelabra', x: 6.4, y: 0, z: -4.0, rotY: 0, w: 0.7, h: 2.3, d: 0.7 });
  }

  return placed;
}
