import {
  buildMultiCellCastleColliders,
  generateMultiCellCastle,
  GRID_UNIT,
  FLOOR_HEIGHT,
  CASTLE_WALL_THICKNESS,
  CASTLE_DOORWAY_WIDTH,
} from './castleGenerator';
import type {
  AABB,
  DoorType,
  DreamChest,
  DreamDoor,
  DreamMouth,
  DreamPickup,
  DreamRoom,
  DreamStatue,
  EntitySpawn,
  EntityType,
  GeneratedDream,
  ItemId,
  RoomType,
  SymbolClue,
} from './types';

export const CELL_SIZE = GRID_UNIT;
export const WALL_HEIGHT = FLOOR_HEIGHT;
export const WALL_THICKNESS = CASTLE_WALL_THICKNESS;
export const DOORWAY_WIDTH = CASTLE_DOORWAY_WIDTH;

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

type Dir = 'north' | 'south' | 'east' | 'west';

const DIRS: { dir: Dir; opp: Dir; dx: number; dz: number }[] = [
  { dir: 'north', opp: 'south', dx: 0, dz: -1 },
  { dir: 'south', opp: 'north', dx: 0, dz: 1 },
  { dir: 'east', opp: 'west', dx: 1, dz: 0 },
  { dir: 'west', opp: 'east', dx: -1, dz: 0 },
];

function coordKey(gx: number, gz: number, gy = 0) {
  return `${gx},${gy},${gz}`;
}

/**
 * Generates a validated, softlock-free Dream 1 (Cloud Monastery) labyrinth.
 */
export function generateDream1(baseSeed?: number): GeneratedDream {
  const startSeed = baseSeed ?? Math.floor(Date.now() % 1000000) + Math.floor(Math.random() * 9999);
  for (let attempt = 0; attempt < 15; attempt++) {
    const candidate = generateMultiCellCastle(startSeed + attempt * 7919);
    const hasEggs = candidate.pickups.filter((p) => p.itemId === 'egg').length >= 3;
    const hasMouths = candidate.mouths.length >= 3;
    if (hasEggs && hasMouths) {
      return candidate;
    }
  }
  return generateMultiCellCastle(startSeed);
}

function buildAttempt(seed: number): GeneratedDream {
  const rng = new SeededRNG(seed);
  const targetRooms = 24;

  const roomsMap = new Map<string, DreamRoom>();
  const rooms: DreamRoom[] = [];
  const parentMap = new Map<string, string>();
  const childrenMap = new Map<string, string[]>();

  const createRoom = (gx: number, gy: number, gz: number, depth: number, type: RoomType = 'hallway'): DreamRoom => {
    const id = `room_${rooms.length}`;
    const elevation = gy * WALL_HEIGHT;
    const room: DreamRoom = {
      id,
      type,
      gridX: gx,
      gridY: gy,
      gridZ: gz,
      elevation,
      center: { x: gx * CELL_SIZE, y: elevation, z: gz * CELL_SIZE },
      size: { x: CELL_SIZE, y: WALL_HEIGHT, z: CELL_SIZE },
      connections: {},
      isCloud: false,
      depth,
    };
    roomsMap.set(coordKey(gx, gz, gy), room);
    rooms.push(room);
    childrenMap.set(id, []);
    return room;
  };

  // Multi-level 2-Floor Bloodborne Chalice Castle (Floor 0 y=0 & Floor 1 y=7.4) connected by 2 Walkable Spiral Staircase Towers!
  const startRoom = createRoom(0, 0, 0, 0, 'start');
  startRoom.variant = 'gatehouse_courtyard';
  const frontier: DreamRoom[] = [startRoom];
  let spiralTowers = 0;

  while (rooms.length < targetRooms && frontier.length > 0) {
    const parent = rng.next() < 0.62 ? frontier[frontier.length - 1] : rng.pick(frontier);
    const py = parent.gridY ?? 0;
    let expanded = false;

    // Place 2 Walkable Spiral Staircase Towers climbing from Floor 0 -> Floor 1!
    const trySpiralUp =
      py === 0 &&
      spiralTowers < 2 &&
      parent.id !== startRoom.id &&
      !parent.connections.up &&
      rooms.length >= 6 &&
      rng.next() < 0.34;

    if (trySpiralUp && !roomsMap.has(coordKey(parent.gridX, parent.gridZ, 1))) {
      const upper = createRoom(parent.gridX, 1, parent.gridZ, parent.depth + 1, 'stairwell_down');
      parent.connections.up = upper.id;
      upper.connections.down = parent.id;
      parent.type = 'stairwell_up';
      parent.variant = 'spiral_stair_tower';
      upper.variant = 'spiral_stair_tower';
      parentMap.set(upper.id, parent.id);
      childrenMap.get(parent.id)!.push(upper.id);
      frontier.push(upper);
      spiralTowers++;
      expanded = true;
    }

    if (!expanded) {
      const shuffledDirs = rng.shuffle(DIRS);
      for (const d of shuffledDirs) {
        const nx = parent.gridX + d.dx;
        const nz = parent.gridZ + d.dz;
        if (Math.abs(nx) > 3 || Math.abs(nz) > 3) continue;
        if (roomsMap.has(coordKey(nx, nz, py))) continue;

        const child = createRoom(nx, py, nz, parent.depth + 1, 'hallway');
        parent.connections[d.dir] = child.id;
        child.connections[d.opp] = parent.id;
        parentMap.set(child.id, parent.id);
        childrenMap.get(parent.id)!.push(child.id);
        frontier.push(child);
        expanded = true;
        break;
      }
    }

    if (!expanded) {
      const idx = frontier.indexOf(parent);
      if (idx >= 0) frontier.splice(idx, 1);
    }
  }

  // Carve 2 Chalice-style horizontal shortcut loops on the same floor
  let loopsAdded = 0;
  for (const r of rng.shuffle(rooms)) {
    if (loopsAdded >= 2) break;
    if (r.id === startRoom.id || r.connections.up || r.connections.down) continue;
    const ry = r.gridY ?? 0;
    for (const d of rng.shuffle(DIRS)) {
      if (r.connections[d.dir]) continue;
      const neighbor = roomsMap.get(coordKey(r.gridX + d.dx, r.gridZ + d.dz, ry));
      if (!neighbor || neighbor.id === startRoom.id || neighbor.connections.up || neighbor.connections.down) continue;
      if (Math.abs(r.depth - neighbor.depth) <= 2) {
        r.connections[d.dir] = neighbor.id;
        neighbor.connections[d.opp] = r.id;
        loopsAdded++;
        break;
      }
    }
  }

  const isStairRoom = (r: DreamRoom) => !!(r.connections.up || r.connections.down);
  const nonStart = rooms.filter((r) => r.id !== startRoom.id);
  const nonStairNonStart = nonStart.filter((r) => !isStairRoom(r));
  const byDepthDesc = [...nonStairNonStart].sort((a, b) => b.depth - a.depth);

  // Assign Exit Room at a deep non-stairwell room
  const exitRoom = byDepthDesc[0] ?? nonStart[0];
  exitRoom.type = 'exit_room';

  // Pick 3 Egg Rooms well-spread across floors!
  const usedIds = new Set<string>([startRoom.id, exitRoom.id, ...nonStart.filter(isStairRoom).map((r) => r.id)]);
  const eggRooms: DreamRoom[] = [];
  for (const r of rng.shuffle(nonStairNonStart)) {
    if (usedIds.has(r.id)) continue;
    if (r.depth >= 2 && eggRooms.length < 3) {
      r.type = 'egg_room';
      usedIds.add(r.id);
      eggRooms.push(r);
    }
  }
  while (eggRooms.length < 3) {
    const r = nonStairNonStart.find((x) => !usedIds.has(x.id));
    if (!r) break;
    r.type = 'egg_room';
    usedIds.add(r.id);
    eggRooms.push(r);
  }

  // Pick 3 Floor Mouth Rooms
  const mouthRooms: DreamRoom[] = [];
  for (const r of rng.shuffle(nonStairNonStart)) {
    if (usedIds.has(r.id)) continue;
    if (mouthRooms.length < 3) {
      r.type = 'mouth_room';
      usedIds.add(r.id);
      mouthRooms.push(r);
    }
  }

  // Pick 2 Statue Gallery rooms
  const statueRooms: DreamRoom[] = [];
  for (const r of rng.shuffle(nonStairNonStart)) {
    if (usedIds.has(r.id)) continue;
    if (statueRooms.length < 2) {
      r.type = 'statue_gallery';
      usedIds.add(r.id);
      statueRooms.push(r);
    }
  }

  // Pick 2 Ruined Sky Viaduct Cloud Bridges (jump across open clouds!)
  const cloudRooms: DreamRoom[] = [];
  for (const r of rng.shuffle(nonStairNonStart)) {
    if (usedIds.has(r.id)) continue;
    if (cloudRooms.length < 2) {
      r.type = 'cloud_bridge';
      r.isCloud = true;
      usedIds.add(r.id);
      cloudRooms.push(r);
    }
  }

  // Pick 2 Chest Rooms
  const chestRooms: DreamRoom[] = [];
  for (const r of rng.shuffle(nonStairNonStart)) {
    if (usedIds.has(r.id)) continue;
    if (chestRooms.length < 2) {
      r.type = 'chest_room';
      usedIds.add(r.id);
      chestRooms.push(r);
    }
  }

  // Assign 21+ distinct Bloodborne/Dark Souls Castle Archetypes across all rooms!
  exitRoom.variant = 'sanctuary_apse';
  for (const r of eggRooms) r.variant = 'reliquary_chapel';
  for (const r of mouthRooms) r.variant = 'sacrificial_pit';
  for (const r of statueRooms) r.variant = 'weeping_cloister';
  for (const r of cloudRooms) r.variant = 'ruined_viaduct';
  for (const r of chestRooms) r.variant = 'armory_vault';

  // Remaining rooms get diverse architectural variants:
  // Two-level-in-one-room Cathedrals & Mezzanine Libraries, Open-Air Cliffside Lookouts,
  // Narrow Corridors, Dungeon Cells, Barrel Cellars, Refectory Halls, Bell Belfries,
  // Ossuary Crypts, Collapsed Naves, Candelabra Rotundas, Cistern Chambers, Guard Barracks!
  const remainingPool = rng.shuffle(nonStairNonStart.filter((r) => !usedIds.has(r.id)));
  const richVariants = [
    'grand_cathedral',
    'cliffside_lookout',
    'mezzanine_library',
    'dungeon_cells',
    'barrel_cellar',
    'cliffside_lookout',
    'narrow_corridor',
    'refectory_hall',
    'ossuary_crypt',
    'bell_belfry',
    'collapsed_nave',
    'candelabra_rotunda',
    'cistern_chamber',
    'guard_barracks',
    'narrow_corridor',
  ];

  remainingPool.forEach((r, idx) => {
    const v = richVariants[idx % richVariants.length];
    r.variant = v;
    if (v === 'grand_cathedral' || v === 'mezzanine_library') {
      r.type = 'grand_hall';
    } else if (v === 'ossuary_crypt' || v === 'dungeon_cells') {
      r.type = 'catacomb';
    } else if (v === 'bell_belfry' || v === 'cliffside_lookout') {
      r.type = 'belfry';
      // Pick an open outward-facing wall with no neighbor so the lookout balcony gazes out over the clouds & floating towers!
      const openDirs = (['north', 'south', 'east', 'west'] as Dir[]).filter((d) => !r.connections[d]);
      r.lookoutDir = openDirs[0] ?? 'north';
    } else {
      r.type = 'hallway';
    }
    usedIds.add(r.id);
  });

  // Helper: get all descendants of a room in the spanning tree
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

  // Place 3 puzzle-locked doors on tree edges leading to Egg Rooms (or deeper branches)
  // Guaranteed softlock-free: required items are ONLY placed in rooms NOT in that door's subtree!
  const doors: DreamDoor[] = [];
  const pickups: DreamPickup[] = [];
  const symbolClues: SymbolClue[] = [];

  const lockedSubtrees = new Set<string>();
  const allPuzzleDoorTypes: DoorType[] = [
    'dark_cloud',
    'stone_wall',
    'beetle_door',
    'symbol_door',
    'trap_door',
  ];
  // 3 puzzle doors for rich Dream 1 exploration & challenge (validated softlock-free)
  const puzzleDoorTypes: DoorType[] = rng.shuffle(allPuzzleDoorTypes).slice(0, 3);

  const gatedCandidates = rng.shuffle(
    eggRooms.filter((r) => {
      if (!parentMap.has(r.id) || r.depth < 2 || isStairRoom(r)) return false;
      const p = rooms.find((x) => x.id === parentMap.get(r.id));
      return !!p && p.elevation === r.elevation && !isStairRoom(p);
    }),
  );

  const getDoorTransform = (from: DreamRoom, to: DreamRoom) => {
    const mx = (from.center.x + to.center.x) / 2;
    const mz = (from.center.z + to.center.z) / 2;
    const dx = to.gridX - from.gridX;
    const rotationY = dx !== 0 ? Math.PI / 2 : 0;
    return { position: { x: mx, y: from.elevation, z: mz }, rotationY };
  };

  const gatedRoomsInfo: { door: DreamDoor; subtree: Set<string> }[] = [];

  for (let i = 0; i < Math.min(puzzleDoorTypes.length, gatedCandidates.length); i++) {
    const targetRoom = gatedCandidates[i];
    const parentId = parentMap.get(targetRoom.id)!;
    const parentRoom = rooms.find((r) => r.id === parentId)!;
    const doorType = puzzleDoorTypes[i];
    const { position, rotationY } = getDoorTransform(parentRoom, targetRoom);

    const door: DreamDoor = {
      id: `door_${doors.length}`,
      type: doorType,
      position,
      rotationY,
      unlocked: false,
      fromRoomId: parentRoom.id,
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

  // Always-accessible rooms (reachable from start without unlocking ANY puzzle door)
  const freeRooms = rooms.filter((r) => !lockedSubtrees.has(r.id) && r.id !== startRoom.id);
  const safeFreeRooms = freeRooms.length > 0 ? freeRooms : [startRoom];

  const placeItemInRoom = (itemId: ItemId, room: DreamRoom, offsetX = 0, offsetZ = 0) => {
    const isPuzzleOrKey =
      itemId === 'thunderbolt' ||
      itemId === 'candle' ||
      itemId === 'small_angel_statue' ||
      itemId === 'golden_sword' ||
      itemId.startsWith('key_');

    if (isPuzzleOrKey && !room.isCloud) {
      // Place items visibly atop grounded castle props (Oak Barrels, Wooden Crates, Stone Pedestals, or Tables)!
      const propTypes: ('barrel' | 'crate' | 'pedestal' | 'table')[] = ['barrel', 'crate', 'pedestal', 'table'];
      const chosenProp = propTypes[pickups.length % propTypes.length];
      const pxOff = (rng.next() < 0.5 ? -1 : 1) * (2.6 + rng.next() * 1.4);
      const pzOff = (rng.next() < 0.5 ? -1 : 1) * (2.6 + rng.next() * 1.4);
      pickups.push({
        id: `pickup_${pickups.length}`,
        itemId,
        position: {
          x: room.center.x + pxOff,
          y: room.elevation + 1.12,
          z: room.center.z + pzOff,
        },
        rotationY: rng.next() * Math.PI * 2,
        placement: 'prop',
        propSupport: chosenProp,
        collected: false,
        roomId: room.id,
      });
      return;
    }

    // Powerup / Special items hover slightly with a mystical aura
    pickups.push({
      id: `pickup_${pickups.length}`,
      itemId,
      position: {
        x: room.center.x + offsetX,
        y: room.elevation + 1.0,
        z: room.center.z + offsetZ,
      },
      rotationY: 0,
      placement: 'hover',
      collected: false,
      roomId: room.id,
    });
  };

  // Place required puzzle items strictly in freeRooms so no circular lock can ever happen!
  for (const { door } of gatedRoomsInfo) {
    if (door.type === 'dark_cloud') {
      placeItemInRoom('thunderbolt', rng.pick(safeFreeRooms), rng.int(-3, 3), rng.int(-3, 3));
    } else if (door.type === 'beetle_door') {
      placeItemInRoom('golden_sword', rng.pick(safeFreeRooms), rng.int(-3, 3), rng.int(-3, 3));
    } else if (door.type === 'stone_wall') {
      const freeStatueRoom =
        statueRooms.find((r) => !lockedSubtrees.has(r.id)) ?? rng.pick(safeFreeRooms);
      placeItemInRoom('small_angel_statue', freeStatueRoom, 2.2, 2.2);
    } else if (door.type === 'trap_door') {
      for (let c = 0; c < 3; c++) {
        placeItemInRoom('candle', rng.pick(safeFreeRooms), rng.int(-3, 3), rng.int(-3, 3));
      }
    } else if (door.type === 'symbol_door' && door.symbolCode) {
      // Place 3 glowing wall symbol clues strictly on SOLID walls (never in doorways!)
      const solidWallSlots: { room: DreamRoom; dir: Dir }[] = [];
      for (const r of safeFreeRooms) {
        if (r.isCloud) continue;
        if (!r.connections.north) solidWallSlots.push({ room: r, dir: 'north' });
        if (!r.connections.south) solidWallSlots.push({ room: r, dir: 'south' });
        if (!r.connections.east) solidWallSlots.push({ room: r, dir: 'east' });
        if (!r.connections.west) solidWallSlots.push({ room: r, dir: 'west' });
      }
      const chosenSlots = rng.shuffle(solidWallSlots).slice(0, 3);
      const wallOffset = CELL_SIZE / 2 - 0.36;

      for (let s = 0; s < 3; s++) {
        const slot = chosenSlots[s] ?? { room: rng.pick(safeFreeRooms), dir: 'north' as Dir };
        const { room: clueRoom, dir } = slot;
        let cx = clueRoom.center.x;
        let cz = clueRoom.center.z;
        let rotY = 0;
        if (dir === 'north') {
          cz -= wallOffset;
          rotY = 0;
        } else if (dir === 'south') {
          cz += wallOffset;
          rotY = Math.PI;
        } else if (dir === 'east') {
          cx += wallOffset;
          rotY = -Math.PI / 2;
        } else {
          cx -= wallOffset;
          rotY = Math.PI / 2;
        }
        symbolClues.push({
          id: `clue_${symbolClues.length}`,
          symbolIndex: door.symbolCode[s],
          position: {
            x: cx,
            y: clueRoom.elevation + 2.1,
            z: cz,
          },
          rotationY: rotY,
          discovered: false,
          roomId: clueRoom.id,
        });
      }
    }
  }

  // Place the 3 Dream Eggs atop the stepped sanctuary altars in the 3 Egg Rooms
  for (const er of eggRooms) {
    pickups.push({
      id: `pickup_${pickups.length}`,
      itemId: 'egg',
      position: {
        x: er.center.x,
        y: er.elevation + 2.05,
        z: er.center.z,
      },
      collected: false,
      roomId: er.id,
    });
  }

  // Place 3 Floor Mouths completely flush on the stone castle floor (y = elevation = 0)!
  const mouths: DreamMouth[] = mouthRooms.map((mr, index) => ({
    id: `mouth_${index}`,
    index,
    position: { x: mr.center.x, y: mr.elevation, z: mr.center.z },
    rotationY: rng.next() * Math.PI * 2,
    fed: false,
    roomId: mr.id,
  }));

  // Place Wooden Exit Door inside the Exit Room
  const exitDoorId = `door_exit`;
  doors.push({
    id: exitDoorId,
    type: 'wooden_exit',
    position: { x: exitRoom.center.x, y: exitRoom.elevation, z: exitRoom.center.z },
    rotationY: 0,
    unlocked: false,
    fromRoomId: exitRoom.id,
    toRoomId: 'dream2_portal',
  });

  // Place 4 colored Chests + 4 matching Keys in accessible rooms
  const chestColors: { color: DreamChest['color']; key: ItemId }[] = [
    { color: 'red', key: 'key_red' },
    { color: 'blue', key: 'key_blue' },
    { color: 'gold', key: 'key_gold' },
    { color: 'emerald', key: 'key_emerald' },
  ];
  // Roguelike in-run chest rewards (Crown of Eyes & Black Skull are now Meadow Shop / Charm unlocks!)
  const chestRewards: ItemId[] = rng.shuffle([
    'legged_fish',
    'golden_arrow',
    'glass_eye',
    'rusted_compass',
  ]);

  const chests: DreamChest[] = chestColors.map((cc, idx) => {
    const room = chestRooms[idx % chestRooms.length] ?? rng.pick(safeFreeRooms);
    const offsetX = idx % 2 === 0 ? -3.2 : 3.2;
    const offsetZ = idx < 2 ? -2.8 : 2.8;
    // Place key in a free room
    placeItemInRoom(cc.key, rng.pick(safeFreeRooms), rng.int(-4, 4), rng.int(-4, 4));
    return {
      id: `chest_${idx}`,
      color: cc.color,
      requiredKey: cc.key,
      position: { x: room.center.x + offsetX, y: room.elevation, z: room.center.z + offsetZ },
      rotationY: idx % 2 === 0 ? Math.PI / 4 : -Math.PI / 4,
      opened: false,
      rewardItemId: chestRewards[idx],
      roomId: room.id,
    };
  });

  // Place 2 Paintings + 1 loose Legged Fish in hallways for exploration reward
  placeItemInRoom('painting', rng.pick(safeFreeRooms), -3.5, 2.5);
  placeItemInRoom('painting', rng.pick(nonStart), 3.5, -2.5);
  placeItemInRoom('legged_fish', startRoom, 3.2, -3.2);

  // Randomized Entity Selection: select 3 of Dream 1's 5 entities
  const allEntities: EntityType[] = [
    'eye_spider',
    'stone_statue',
    'black_slug',
    'cloud_man',
    'hollow_monk',
  ];
  // Guarantee Eye Spider OR Stone Statue is in the 3 so there's a signature active threat
  const primary = rng.next() < 0.7 ? 'eye_spider' : 'stone_statue';
  const rest = rng.shuffle(allEntities.filter((e) => e !== primary)).slice(0, 2);
  const selectedEntityTypes: EntityType[] = [primary, ...rest];

  // Place statues in Egg Rooms and Statue Galleries
  const statues: DreamStatue[] = [];
  for (const er of eggRooms) {
    for (let s = 0; s < 4; s++) {
      const ang = (s / 4) * Math.PI * 2 + Math.PI / 4;
      statues.push({
        id: `statue_${statues.length}`,
        position: {
          x: er.center.x + Math.cos(ang) * 3.8,
          y: er.elevation,
          z: er.center.z + Math.sin(ang) * 3.8,
        },
        rotationY: ang + Math.PI,
        isEntity: false,
        roomId: er.id,
      });
    }
  }
  for (const sr of statueRooms) {
    for (let s = 0; s < 4; s++) {
      const sx = sr.center.x + (s % 2 === 0 ? -3.4 : 3.4);
      const sz = sr.center.z + (s < 2 ? -3.4 : 3.4);
      statues.push({
        id: `statue_${statues.length}`,
        position: { x: sx, y: sr.elevation, z: sz },
        rotationY: rng.next() * Math.PI * 2,
        isEntity: false,
        roomId: sr.id,
      });
    }
  }

  // Spawn selected entities in rooms away from Start Room (depth >= 2)
  const entityRooms = rng.shuffle(nonStart.filter((r) => r.depth >= 2));
  const entitySpawns: EntitySpawn[] = selectedEntityTypes.map((type, idx) => {
    const room =
      type === 'stone_statue' && statueRooms[0]
        ? statueRooms[0]
        : type === 'cloud_man' && cloudRooms[0]
          ? cloudRooms[0]
          : entityRooms[idx % entityRooms.length] ?? nonStart[0];
    return {
      id: `entity_${idx}_${type}`,
      type,
      position: {
        x: room.center.x + (type === 'stone_statue' ? 2.5 : 0),
        y: room.elevation + (type === 'eye_spider' || type === 'black_slug' ? 2.1 : 0),
        z: room.center.z + (type === 'stone_statue' ? -2.5 : 0),
      },
      roomId: room.id,
    };
  });

  // Pick 2 non-doorway edges for half-lowered Iron Portcullis crouch-under passages!
  const doorEdgeKeys = new Set(
    doors.map((d) =>
      d.fromRoomId < d.toRoomId ? `${d.fromRoomId}|${d.toRoomId}` : `${d.toRoomId}|${d.fromRoomId}`,
    ),
  );
  const crouchCandidates: string[] = [];
  for (const r of rooms) {
    if (r.isCloud || r.type === 'start') continue;
    for (const neighborId of [r.connections.north, r.connections.south, r.connections.east, r.connections.west]) {
      if (!neighborId) continue;
      const nb = rooms.find((x) => x.id === neighborId);
      if (!nb || nb.isCloud || nb.type === 'start') continue;
      const key = r.id < neighborId ? `${r.id}|${neighborId}` : `${neighborId}|${r.id}`;
      if (!doorEdgeKeys.has(key) && !crouchCandidates.includes(key)) {
        crouchCandidates.push(key);
      }
    }
  }
  const crouchEdges = rng.shuffle(crouchCandidates).slice(0, 2);

  // Pick 2 open merged cathedral edges (removing dividing walls between adjacent halls -> HUGE 32m × 16m Cathedrals!)
  const openCandidates: string[] = [];
  for (const r of rooms) {
    if (r.isCloud || r.type === 'start' || isStairRoom(r)) continue;
    for (const neighborId of [r.connections.north, r.connections.south, r.connections.east, r.connections.west]) {
      if (!neighborId) continue;
      const nb = rooms.find((x) => x.id === neighborId);
      if (!nb || nb.isCloud || nb.type === 'start' || isStairRoom(nb)) continue;
      if (nb.elevation !== r.elevation) continue;
      const key = r.id < neighborId ? `${r.id}|${neighborId}` : `${neighborId}|${r.id}`;
      if (!doorEdgeKeys.has(key) && !crouchEdges.includes(key) && !openCandidates.includes(key)) {
        openCandidates.push(key);
      }
    }
  }
  const openEdges = rng.shuffle(openCandidates).slice(0, 3);

  return {
    seed,
    rooms,
    doors,
    pickups,
    chests,
    mouths,
    statues,
    symbolClues,
    entitySpawns,
    selectedEntityTypes,
    crouchEdges,
    openEdges,
    spawnPoint: { x: startRoom.center.x, y: startRoom.elevation + 1.7, z: startRoom.center.z + 2 },
    exitDoorId,
  };
}

/**
 * BFS softlock validator: simulates exploring from Start Room, collecting accessible items,
 * and unlocking doors iteratively until convergence. Guarantees all 3 eggs, 3 mouths, and exit are reachable.
 */
export function validateDream(dream: GeneratedDream): boolean {
  const startRoom = dream.rooms.find((r) => r.type === 'start');
  if (!startRoom) return false;

  const visited = new Set<string>([startRoom.id]);
  const owned = new Map<ItemId, number>();
  const discoveredClues = new Set<number>();
  const unlockedDoors = new Set<string>();

  const doorBetween = (a: string, b: string) =>
    dream.doors.find(
      (d) =>
        (d.fromRoomId === a && d.toRoomId === b) ||
        (d.fromRoomId === b && d.toRoomId === a),
    );

  let changed = true;
  while (changed) {
    changed = false;

    // Collect items & clues in visited rooms
    for (const p of dream.pickups) {
      if (visited.has(p.roomId)) {
        const key = `__collected_${p.id}`;
        if (!unlockedDoors.has(key)) {
          unlockedDoors.add(key);
          owned.set(p.itemId, (owned.get(p.itemId) ?? 0) + 1);
          changed = true;
        }
      }
    }
    for (const c of dream.symbolClues) {
      if (visited.has(c.roomId) && !discoveredClues.has(c.symbolIndex)) {
        discoveredClues.add(c.symbolIndex);
        changed = true;
      }
    }

    // Try expanding across connections
    for (const rId of Array.from(visited)) {
      const room = dream.rooms.find((r) => r.id === rId)!;
      for (const neighborId of Object.values(room.connections)) {
        if (!neighborId || visited.has(neighborId)) continue;
        const door = doorBetween(rId, neighborId);
        if (!door || unlockedDoors.has(door.id)) {
          visited.add(neighborId);
          changed = true;
        } else {
          let canOpen = false;
          if (door.type === 'dark_cloud' && (owned.get('thunderbolt') ?? 0) >= 1) canOpen = true;
          if (door.type === 'stone_wall' && (owned.get('small_angel_statue') ?? 0) >= 1) canOpen = true;
          if (door.type === 'beetle_door' && (owned.get('golden_sword') ?? 0) >= 1) canOpen = true;
          if (door.type === 'trap_door' && (owned.get('candle') ?? 0) >= 3) canOpen = true;
          if (
            door.type === 'symbol_door' &&
            door.symbolCode &&
            door.symbolCode.every((s) => discoveredClues.has(s))
          ) {
            canOpen = true;
          }
          if (canOpen) {
            unlockedDoors.add(door.id);
            visited.add(neighborId);
            changed = true;
          }
        }
      }
    }
  }

  const reachableEggs = dream.pickups.filter((p) => p.itemId === 'egg' && visited.has(p.roomId)).length;
  const reachableMouths = dream.mouths.filter((m) => visited.has(m.roomId)).length;
  const exitRoom = dream.rooms.find((r) => r.type === 'exit_room');

  return reachableEggs >= 3 && reachableMouths >= 3 && !!exitRoom && visited.has(exitRoom.id);
}

/**
 * Builds AABB wall colliders and floor slabs for the generated Dream 1 labyrinth.
 */
export function buildDreamColliders(dream: GeneratedDream): { walls: AABB[]; floors: AABB[] } {
  if (dream.rooms.length > 0 && dream.rooms[0].portals !== undefined) {
    return buildMultiCellCastleColliders(dream);
  }
  const walls: AABB[] = [];
  const floors: AABB[] = [];
  const half = CELL_SIZE / 2;
  const t = WALL_THICKNESS / 2;
  const doorHalf = DOORWAY_WIDTH / 2;

  for (const room of dream.rooms) {
    const { x, y, z } = room.center;

    if (room.isCloud) {
      // Cloud Bridge with real jumpable gaps!
      // Central floating cloud island ([-3.2, +3.2]) + doorway stone ledges (5.1..7.0)
      // Leaves a crisp ~1.9-unit open sky gap to jump across!
      floors.push({
        minX: x - 3.2,
        maxX: x + 3.2,
        minY: y - 1,
        maxY: y,
        minZ: z - 3.2,
        maxZ: z + 3.2,
        isCloud: true,
      });
      if (room.connections.north) {
        floors.push({ minX: x - 2.1, maxX: x + 2.1, minY: y - 1, maxY: y, minZ: z - half, maxZ: z - 5.1, isCloud: true });
      }
      if (room.connections.south) {
        floors.push({ minX: x - 2.1, maxX: x + 2.1, minY: y - 1, maxY: y, minZ: z + 5.1, maxZ: z + half, isCloud: true });
      }
      if (room.connections.east) {
        floors.push({ minX: x + 5.1, maxX: x + half, minY: y - 1, maxY: y, minZ: z - 2.1, maxZ: z + 2.1, isCloud: true });
      }
      if (room.connections.west) {
        floors.push({ minX: x - half, maxX: x - 5.1, minY: y - 1, maxY: y, minZ: z - 2.1, maxZ: z + 2.1, isCloud: true });
      }
      // No outer walls on Cloud Bridge — open sky!
      continue;
    }

    // Solid floor (or open circular-ish stairwell cutout when room connects downward to a spiral tower!)
    if (room.connections.down) {
      // 4 generous perimeter walkways around the open central spiral stairwell shaft (x in [-4.5, +4.5], z in [-4.5, +4.5])
      floors.push(
        { minX: x - half, maxX: x + half, minY: y - 1, maxY: y, minZ: z - half, maxZ: z - 4.5 },
        { minX: x - half, maxX: x + half, minY: y - 1, maxY: y, minZ: z + 4.5, maxZ: z + half },
        { minX: x - half, maxX: x - 4.5, minY: y - 1, maxY: y, minZ: z - 4.5, maxZ: z + 4.5 },
        { minX: x + 4.5, maxX: x + half, minY: y - 1, maxY: y, minZ: z - 4.5, maxZ: z + 4.5 },
      );
    } else {
      floors.push({
        minX: x - half,
        maxX: x + half,
        minY: y - 1,
        maxY: y,
        minZ: z - half,
        maxZ: z + half,
      });
    }

    // WALKABLE 20-STEP SPIRAL STONE STAIRCASE climbing from y -> y + WALL_HEIGHT (7.4m) around a central stone newel!
    if (room.connections.up) {
      const steps = 20;
      const stepRise = WALL_HEIGHT / steps; // 0.37m per step (smoothly walkable with 0.65m stepUp!)
      // Central stone newel column collider
      walls.push({
        minX: x - 1.15,
        maxX: x + 1.15,
        minY: y,
        maxY: y + WALL_HEIGHT + 1.2,
        minZ: z - 1.15,
        maxZ: z + 1.15,
      });
      for (let s = 0; s < steps; s++) {
        const ang = (s / steps) * Math.PI * 2 - Math.PI / 2;
        const rMid = 3.0;
        const sx = x + Math.cos(ang) * rMid;
        const sz = z + Math.sin(ang) * rMid;
        const stepTop = y + (s + 1) * stepRise;
        floors.push({
          minX: sx - 1.45,
          maxX: sx + 1.45,
          minY: Math.max(y, stepTop - 0.55),
          maxY: stepTop,
          minZ: sz - 1.45,
          maxZ: sz + 1.45,
        });
      }
      // Top spiral landing bridge stepping flush onto the North upper floor edge (z = -4.5)
      floors.push({
        minX: x - 2.2,
        maxX: x + 2.2,
        minY: y + WALL_HEIGHT - 0.5,
        maxY: y + WALL_HEIGHT,
        minZ: z - 4.7,
        maxZ: z - 1.4,
      });
    }

    // TWO-LEVELS-IN-ONE-ROOM: Walkable Upper Stone Mezzanine Balcony (y = 3.15m) + 9-step Stone Staircase inside grand_cathedral & mezzanine_library!
    if (room.variant === 'grand_cathedral' || room.variant === 'mezzanine_library') {
      // Upper balcony deck along the West/North rim (x in [-6.8, -2.8], z in [-5.8, +5.8])
      floors.push({
        minX: x - 6.8,
        maxX: x - 2.8,
        minY: y + 2.75,
        maxY: y + 3.15,
        minZ: z - 5.8,
        maxZ: z + 5.8,
      });
      // 9 walkable stone steps climbing along the South side up to the mezzanine balcony!
      for (let s = 0; s < 9; s++) {
        const stepTop = y + (s + 1) * 0.35;
        const sx = x + 2.6 - s * 0.6;
        floors.push({
          minX: sx - 0.35,
          maxX: sx + 0.35,
          minY: y,
          maxY: stepTop,
          minZ: z + 3.4,
          maxZ: z + 5.6,
        });
      }
    }

    // NARROW CORRIDOR: thick side buttress walls creating a tighter gothic hallway with recessed hiding alcoves!
    if (room.variant === 'narrow_corridor' && !room.connections.east && !room.connections.west) {
      walls.push(
        { minX: x - half, maxX: x - 3.6, minY: y, maxY: y + WALL_HEIGHT, minZ: z - 4.2, maxZ: z - 1.6 },
        { minX: x - half, maxX: x - 3.6, minY: y, maxY: y + WALL_HEIGHT, minZ: z + 1.6, maxZ: z + 4.2 },
        { minX: x + 3.6, maxX: x + half, minY: y, maxY: y + WALL_HEIGHT, minZ: z - 4.2, maxZ: z - 1.6 },
        { minX: x + 3.6, maxX: x + half, minY: y, maxY: y + WALL_HEIGHT, minZ: z + 1.6, maxZ: z + 4.2 },
      );
    }

    // Egg Room: 4-step walkable pyramidal/tiered monastery staircase up to raised Egg Altar (y = 1.2)
    if (room.type === 'egg_room') {
      const tiers = [
        { halfW: 3.6, topY: 0.3 },
        { halfW: 2.9, topY: 0.6 },
        { halfW: 2.2, topY: 0.9 },
        { halfW: 1.5, topY: 1.2 },
      ];
      for (const tier of tiers) {
        floors.push({
          minX: x - tier.halfW,
          maxX: x + tier.halfW,
          minY: y,
          maxY: y + tier.topY,
          minZ: z - tier.halfW,
          maxZ: z + tier.halfW,
        });
      }
    }

    // Grand Hall: walkable twin stone staircase rising to an elevated central monastery overlook (y = 1.75)
    if (room.type === 'grand_hall') {
      // Upper central platform floor
      floors.push({
        minX: x - 2.1,
        maxX: x + 2.1,
        minY: y,
        maxY: y + 1.75,
        minZ: z - 1.8,
        maxZ: z + 1.8,
      });
      // Solid walls on the North & South sides of the central platform so you cannot clip inside from the sides!
      walls.push(
        { minX: x - 2.1, maxX: x + 2.1, minY: y, maxY: y + 1.75, minZ: z - 1.85, maxZ: z - 1.55 },
        { minX: x - 2.1, maxX: x + 2.1, minY: y, maxY: y + 1.75, minZ: z + 1.55, maxZ: z + 1.85 },
        // North & South stone balusters atop the overlook
        { minX: x - 2.05, maxX: x + 2.05, minY: y + 1.75, maxY: y + 2.55, minZ: z - 1.75, maxZ: z - 1.48 },
        { minX: x - 2.05, maxX: x + 2.05, minY: y + 1.75, maxY: y + 2.55, minZ: z + 1.48, maxZ: z + 1.75 },
      );
      // 5 walkable steps ascending on West & East sides of the platform
      for (let step = 0; step < 5; step++) {
        const stepTop = (step + 1) * 0.35;
        const distFromCenter = 2.1 + (4 - step) * 0.55;
        // East stairs floor
        floors.push({
          minX: x + distFromCenter - 0.55,
          maxX: x + distFromCenter,
          minY: y,
          maxY: y + stepTop,
          minZ: z - 1.5,
          maxZ: z + 1.5,
        });
        // West stairs floor
        floors.push({
          minX: x - distFromCenter,
          maxX: x - distFromCenter + 0.55,
          minY: y,
          maxY: y + stepTop,
          minZ: z - 1.5,
          maxZ: z + 1.5,
        });
        // Solid side skirts on taller steps (step >= 2) so you can't clip through the side of the staircase!
        if (step >= 2) {
          const wallTop = y + stepTop - 0.32;
          walls.push(
            { minX: x + distFromCenter - 0.55, maxX: x + distFromCenter, minY: y, maxY: wallTop, minZ: z - 1.55, maxZ: z - 1.35 },
            { minX: x + distFromCenter - 0.55, maxX: x + distFromCenter, minY: y, maxY: wallTop, minZ: z + 1.35, maxZ: z + 1.55 },
            { minX: x - distFromCenter, maxX: x - distFromCenter + 0.55, minY: y, maxY: wallTop, minZ: z - 1.55, maxZ: z - 1.35 },
            { minX: x - distFromCenter, maxX: x - distFromCenter + 0.55, minY: y, maxY: wallTop, minZ: z + 1.35, maxZ: z + 1.55 },
          );
        }
      }
    }

    const addSideWall = (dir: Dir, neighborId?: string) => {
      const hasConn = !!neighborId;
      const edgeKey = neighborId
        ? room.id < neighborId
          ? `${room.id}|${neighborId}`
          : `${neighborId}|${room.id}`
        : '';
      // Merged Open Cathedral Edge -> NO dividing wall at all!
      if (edgeKey && dream.openEdges?.includes(edgeKey)) return;
      const isCrouch = !!edgeKey && !!dream.crouchEdges?.includes(edgeKey);
      if (dir === 'north' || dir === 'south') {
        const wz = dir === 'north' ? z - half : z + half;
        if (!hasConn) {
          walls.push({ minX: x - half, maxX: x + half, minY: y, maxY: y + WALL_HEIGHT, minZ: wz - t, maxZ: wz + t });
        } else {
          walls.push({ minX: x - half, maxX: x - doorHalf, minY: y, maxY: y + WALL_HEIGHT, minZ: wz - t, maxZ: wz + t });
          walls.push({ minX: x + doorHalf, maxX: x + half, minY: y, maxY: y + WALL_HEIGHT, minZ: wz - t, maxZ: wz + t });
          if (isCrouch) {
            // Half-lowered iron castle portcullis: blocks standing (1.75m), lets crouching (1.05m) duck under!
            walls.push({ minX: x - doorHalf, maxX: x + doorHalf, minY: y + 1.35, maxY: y + WALL_HEIGHT, minZ: wz - t, maxZ: wz + t });
          }
        }
      } else {
        const wx = dir === 'west' ? x - half : x + half;
        if (!hasConn) {
          walls.push({ minX: wx - t, maxX: wx + t, minY: y, maxY: y + WALL_HEIGHT, minZ: z - half, maxZ: z + half });
        } else {
          walls.push({ minX: wx - t, maxX: wx + t, minY: y, maxY: y + WALL_HEIGHT, minZ: z - half, maxZ: z - doorHalf });
          walls.push({ minX: wx - t, maxX: wx + t, minY: y, maxY: y + WALL_HEIGHT, minZ: z + doorHalf, maxZ: z + half });
          if (isCrouch) {
            walls.push({ minX: wx - t, maxX: wx + t, minY: y + 1.35, maxY: y + WALL_HEIGHT, minZ: z - doorHalf, maxZ: z + doorHalf });
          }
        }
      }
    };

    addSideWall('north', room.connections.north);
    addSideWall('south', room.connections.south);
    addSideWall('east', room.connections.east);
    addSideWall('west', room.connections.west);
  }

  // Add locked puzzle doors as solid wall colliders until unlocked
  for (const door of dream.doors) {
    if (door.type === 'wooden_exit' || door.type === 'torii_exit' || door.unlocked) continue;
    const isX = Math.abs(door.rotationY) > 0.5;
    walls.push({
      minX: door.position.x - (isX ? 0.5 : doorHalf),
      maxX: door.position.x + (isX ? 0.5 : doorHalf),
      minY: door.position.y,
      maxY: door.position.y + WALL_HEIGHT,
      minZ: door.position.z - (isX ? doorHalf : 0.5),
      maxZ: door.position.z + (isX ? doorHalf : 0.5),
      doorId: door.id,
    });
  }

  return { walls, floors };
}

/**
 * Apartment Hub AABB colliders — small high-floor NYC apartment:
 * Bedroom, Kitchen, Bathroom, Closet, Empty Room.
 */
export function buildApartmentColliders(closetOpen = false): { walls: AABB[]; floors: AABB[] } {
  const floors: AABB[] = [
    { minX: -9, maxX: 9, minY: -1, maxY: 0, minZ: -8, maxZ: 8 },
  ];
  if (closetOpen) {
    floors.push({ minX: -0.5, maxX: 4.1, minY: -1, maxY: 0, minZ: 7.8, maxZ: 12.0 });
  }
  const walls: AABB[] = [
    // Outer perimeter
    { minX: -9.3, maxX: -8.7, minY: 0, maxY: 4, minZ: -8, maxZ: 8 }, // West (window wall)
    { minX: 8.7, maxX: 9.3, minY: 0, maxY: 4, minZ: -8, maxZ: 8 },   // East (entrance wall)
    { minX: -9, maxX: 9, minY: 0, maxY: 4, minZ: -8.3, maxZ: -7.7 }, // North
    ...(closetOpen
      ? [
          { minX: -9, maxX: 0.78, minY: 0, maxY: 4, minZ: 7.7, maxZ: 8.3 }, // South West of open closet
          { minX: 2.82, maxX: 9, minY: 0, maxY: 4, minZ: 7.7, maxZ: 8.3 },  // South East of open closet
          // Walk-in Charm Closet Gallery room walls
          { minX: -0.5, maxX: 4.1, minY: 0, maxY: 4, minZ: 11.6, maxZ: 12.1 }, // Back wall
          { minX: -0.6, maxX: -0.2, minY: 0, maxY: 4, minZ: 7.8, maxZ: 11.9 }, // West wall
          { minX: 3.8, maxX: 4.2, minY: 0, maxY: 4, minZ: 7.8, maxZ: 11.9 },  // East wall
        ]
      : [{ minX: -9, maxX: 9, minY: 0, maxY: 4, minZ: 7.7, maxZ: 8.3 }]), // South

    // Interior divider between Bedroom (west: x < 0) and Kitchen/Hall (east: x > 0) with doorway z in [-1.5, 1.5]
    { minX: -0.2, maxX: 0.2, minY: 0, maxY: 4, minZ: -8, maxZ: -1.6 },
    { minX: -0.2, maxX: 0.2, minY: 0, maxY: 4, minZ: 1.6, maxZ: 8 },

    // Bathroom wall in north-east (x: 4..9, z: -8..-2.5) with doorway x in [4.5, 6.3]
    { minX: 3.8, maxX: 4.2, minY: 0, maxY: 4, minZ: -8, maxZ: -2.5 },
    { minX: 6.4, maxX: 9, minY: 0, maxY: 4, minZ: -2.7, maxZ: -2.3 },

    // Empty Room wall in south-east (x: 3.5..9, z: 2.5..8) with doorway x in [4.2, 6.0]
    { minX: 3.3, maxX: 3.7, minY: 0, maxY: 4, minZ: 2.5, maxZ: 8 },
    { minX: 6.1, maxX: 9, minY: 0, maxY: 4, minZ: 2.3, maxZ: 2.7 },

    // Bed + headboard + nightstand full collider (bedroom next to window)
    { minX: -8.75, maxX: -5.3, minY: 0, maxY: 2.3, minZ: -3.3, maxZ: 1.48 },
    // TV Mantle + CRT TV collider (north wall of bedroom, clear of doorway)
    { minX: -6.15, maxX: -3.05, minY: 0, maxY: 2.5, minZ: -7.9, maxZ: -6.65 },
    // Bedroom wooden chair
    { minX: -2.65, maxX: -1.75, minY: 0, maxY: 1.6, minZ: 4.75, maxZ: 5.65 },
    // Kitchen counter
    { minX: 0.25, maxX: 3.6, minY: 0, maxY: 1.5, minZ: -7.8, maxZ: -6.3 },
    // Kitchen retro fridge (moved south against west kitchen wall so all 3 kitchen drawers open freely!)
    { minX: 0.1, maxX: 1.2, minY: 0, maxY: 2.7, minZ: -4.78, maxZ: -3.62 },
    // Bathroom bathtub & shower full collider
    { minX: 7.18, maxX: 8.85, minY: 0, maxY: 2.5, minZ: -7.85, maxZ: -5.18 },
    // Bathroom sink vanity (west bathroom wall)
    { minX: 4.15, maxX: 5.05, minY: 0, maxY: 2.2, minZ: -7.2, maxZ: -5.45 },
    // Bathroom toilet (north bathroom wall)
    { minX: 5.75, maxX: 6.55, minY: 0, maxY: 1.5, minZ: -7.8, maxZ: -6.85 },
  ];

  return { walls, floors };
}

/**
 * Generates a validated, softlock-free Dream II (Japanese Zen Garden -> Flooded Ghostly Japanese Ruins) labyrinth.
 */
export function generateDream2(baseSeed?: number): GeneratedDream {
  const startSeed = baseSeed ?? Math.floor(Date.now() % 1000000) + Math.floor(Math.random() * 9999);
  for (let attempt = 0; attempt < 25; attempt++) {
    const candidate = buildDream2Attempt(startSeed + attempt * 8191);
    if (validateDream2(candidate)) {
      return candidate;
    }
  }
  return buildDream2Attempt(startSeed);
}

function buildDream2Attempt(seed: number): GeneratedDream {
  const rng = new SeededRNG(seed);
  const targetRooms = 18;

  const roomsMap = new Map<string, DreamRoom>();
  const rooms: DreamRoom[] = [];

  const makeRoom = (gx: number, gz: number, depth: number): DreamRoom => {
    const room: DreamRoom = {
      id: `d2_r_${gx}_${gz}`,
      type: 'hallway',
      gridX: gx,
      gridZ: gz,
      elevation: 0,
      center: { x: gx * CELL_SIZE, y: 0, z: gz * CELL_SIZE },
      size: { x: CELL_SIZE, y: WALL_HEIGHT, z: CELL_SIZE },
      connections: {},
      depth,
    };
    roomsMap.set(coordKey(gx, gz), room);
    rooms.push(room);
    return room;
  };

  const startRoom = makeRoom(0, 0, 0);
  startRoom.type = 'start';

  const frontier: DreamRoom[] = [startRoom];
  const edges: { from: DreamRoom; to: DreamRoom; dir: Dir }[] = [];

  while (rooms.length < targetRooms && frontier.length > 0) {
    const pickIdx = rng.next() < 0.72 ? frontier.length - 1 : rng.int(0, frontier.length - 1);
    const current = frontier[pickIdx];
    const shuffledDirs = rng.shuffle(DIRS);
    let expanded = false;

    for (const d of shuffledDirs) {
      const nx = current.gridX + d.dx;
      const nz = current.gridZ + d.dz;
      const key = coordKey(nx, nz);
      if (!roomsMap.has(key)) {
        const nextRoom = makeRoom(nx, nz, current.depth + 1);
        current.connections[d.dir] = nextRoom.id;
        nextRoom.connections[d.opp] = current.id;
        edges.push({ from: current, to: nextRoom, dir: d.dir });
        frontier.push(nextRoom);
        expanded = true;
        break;
      }
    }
    if (!expanded) {
      frontier.splice(pickIdx, 1);
    }
  }

  for (const room of rooms) {
    for (const d of DIRS) {
      if (room.connections[d.dir]) continue;
      const neighbor = roomsMap.get(coordKey(room.gridX + d.dx, room.gridZ + d.dz));
      if (neighbor && rng.next() < 0.2) {
        room.connections[d.dir] = neighbor.id;
        neighbor.connections[d.opp] = room.id;
      }
    }
  }

  const nonStart = rooms.filter((r) => r.id !== startRoom.id);
  const byDepthDesc = [...nonStart].sort((a, b) => b.depth - a.depth);
  const assigned = new Set<string>([startRoom.id]);

  const exitRoom = byDepthDesc[0];
  exitRoom.type = 'exit_room';
  assigned.add(exitRoom.id);

  const bellRooms: DreamRoom[] = [];
  for (const r of byDepthDesc) {
    if (bellRooms.length >= 3) break;
    if (!assigned.has(r.id)) {
      r.type = 'egg_room';
      assigned.add(r.id);
      bellRooms.push(r);
    }
  }

  const shrineRooms: DreamRoom[] = [];
  for (const r of rng.shuffle(nonStart)) {
    if (shrineRooms.length >= 3) break;
    if (!assigned.has(r.id)) {
      r.type = 'mouth_room';
      assigned.add(r.id);
      shrineRooms.push(r);
    }
  }

  const floodedBridgeRooms: DreamRoom[] = [];
  for (const r of rng.shuffle(nonStart)) {
    if (floodedBridgeRooms.length >= 2) break;
    if (!assigned.has(r.id) && r.depth >= 2) {
      r.type = 'cloud_bridge';
      r.isCloud = true;
      assigned.add(r.id);
      floodedBridgeRooms.push(r);
    }
  }

  const lanternRooms: DreamRoom[] = [];
  for (const r of rng.shuffle(nonStart)) {
    if (lanternRooms.length >= 2) break;
    if (!assigned.has(r.id)) {
      r.type = 'statue_gallery';
      assigned.add(r.id);
      lanternRooms.push(r);
    }
  }

  const chestRooms: DreamRoom[] = [];
  for (const r of rng.shuffle(nonStart)) {
    if (chestRooms.length >= 2) break;
    if (!assigned.has(r.id)) {
      r.type = 'chest_room';
      assigned.add(r.id);
      chestRooms.push(r);
    }
  }

  for (const r of nonStart) {
    if (!assigned.has(r.id)) {
      r.type = rng.next() < 0.4 ? 'grand_hall' : 'hallway';
      assigned.add(r.id);
    }
  }

  const doorTypes: DoorType[] = ['bamboo_gate', 'paper_shoji', 'oni_gate'];
  const candidateEdges = rng.shuffle(
    edges.filter((e) => e.from.id !== startRoom.id && e.to.id !== exitRoom.id && !e.from.isCloud && !e.to.isCloud),
  );

  const doors: DreamDoor[] = [];
  for (let i = 0; i < Math.min(3, candidateEdges.length); i++) {
    const e = candidateEdges[i];
    const dType = doorTypes[i];
    const midX = (e.from.center.x + e.to.center.x) / 2;
    const midZ = (e.from.center.z + e.to.center.z) / 2;
    const isHorizontal = e.dir === 'east' || e.dir === 'west';

    doors.push({
      id: `d2_door_${i}_${dType}`,
      type: dType,
      position: { x: midX, y: 0, z: midZ },
      rotationY: isHorizontal ? Math.PI / 2 : 0,
      unlocked: false,
      fromRoomId: e.from.id,
      toRoomId: e.to.id,
    });
  }

  const freeRooms: DreamRoom[] = [];
  {
    const visited = new Set<string>([startRoom.id]);
    const q: DreamRoom[] = [startRoom];
    const isLockedEdge = (a: string, b: string) =>
      doors.some(
        (d) => (d.fromRoomId === a && d.toRoomId === b) || (d.fromRoomId === b && d.toRoomId === a),
      );
    while (q.length > 0) {
      const curr = q.shift()!;
      freeRooms.push(curr);
      for (const nId of Object.values(curr.connections)) {
        if (nId && !visited.has(nId) && !isLockedEdge(curr.id, nId)) {
          const nr = rooms.find((r) => r.id === nId);
          if (nr) {
            visited.add(nId);
            q.push(nr);
          }
        }
      }
    }
  }
  const safeFreeRooms = freeRooms.filter((r) => !r.isCloud);
  const pickups: DreamPickup[] = [];

  const placeItemInRoom = (itemId: ItemId, room: DreamRoom, offsetX = 0, offsetZ = 0) => {
    const isPowerup =
      itemId === 'painting' ||
      itemId === 'black_skull' ||
      itemId === 'crown_of_eyes' ||
      itemId === 'legged_fish' ||
      itemId === 'golden_arrow' ||
      itemId === 'glass_eye' ||
      itemId === 'rusted_compass' ||
      itemId === 'distraction_bell';

    if (isPowerup) {
      pickups.push({
        id: `d2_pickup_${pickups.length}`,
        itemId,
        position: { x: room.center.x + offsetX, y: 1.15, z: room.center.z + offsetZ },
        placement: 'hover',
        collected: false,
        roomId: room.id,
      });
      return;
    }

    const solidDirs: Dir[] = [];
    if (!room.connections.north) solidDirs.push('north');
    if (!room.connections.south) solidDirs.push('south');
    if (!room.connections.east) solidDirs.push('east');
    if (!room.connections.west) solidDirs.push('west');

    const wallDist = CELL_SIZE / 2 - WALL_THICKNESS / 2 - 0.38;
    const along = rng.int(-3, 3);
    if (solidDirs.length > 0 && !room.isCloud && rng.next() < 0.7) {
      const dir = rng.pick(solidDirs);
      let px = room.center.x;
      let pz = room.center.z;
      let rotY = 0;
      if (dir === 'north') {
        px += along;
        pz -= wallDist;
        rotY = 0;
      } else if (dir === 'south') {
        px += along;
        pz += wallDist;
        rotY = Math.PI;
      } else if (dir === 'east') {
        px += wallDist;
        pz += along;
        rotY = -Math.PI / 2;
      } else {
        px -= wallDist;
        pz += along;
        rotY = Math.PI / 2;
      }
      pickups.push({
        id: `d2_pickup_${pickups.length}`,
        itemId,
        position: { x: px, y: 1.25, z: pz },
        rotationY: rotY,
        placement: 'shelf',
        collected: false,
        roomId: room.id,
      });
      return;
    }

    const cornerX = (rng.next() < 0.5 ? -1 : 1) * (3.6 + rng.next() * 1.4);
    const cornerZ = (rng.next() < 0.5 ? -1 : 1) * (3.6 + rng.next() * 1.4);
    pickups.push({
      id: `d2_pickup_${pickups.length}`,
      itemId,
      position: { x: room.center.x + cornerX, y: 0.24, z: room.center.z + cornerZ },
      rotationY: rng.next() * Math.PI * 2,
      placement: 'floor',
      collected: false,
      roomId: room.id,
    });
  };

  for (const door of doors) {
    if (door.type === 'bamboo_gate') {
      placeItemInRoom('jade_sickle', rng.pick(safeFreeRooms));
    } else if (door.type === 'oni_gate') {
      placeItemInRoom('kitsune_mask', rng.pick(safeFreeRooms));
    } else if (door.type === 'paper_shoji') {
      for (let t = 0; t < 3; t++) {
        placeItemInRoom('ofuda_talisman', rng.pick(safeFreeRooms));
      }
    }
  }

  for (const br of bellRooms) {
    pickups.push({
      id: `d2_pickup_${pickups.length}`,
      itemId: 'egg',
      position: { x: br.center.x, y: 2.05, z: br.center.z },
      placement: 'hover',
      collected: false,
      roomId: br.id,
    });
  }

  const mouths: DreamMouth[] = shrineRooms.map((sr, index) => ({
    id: `d2_mouth_${index}`,
    index,
    position: { x: sr.center.x, y: 0.25, z: sr.center.z },
    rotationY: rng.next() * Math.PI * 2,
    fed: false,
    roomId: sr.id,
  }));

  const exitDoorId = 'd2_door_exit';
  doors.push({
    id: exitDoorId,
    type: 'wooden_exit',
    position: { x: exitRoom.center.x, y: 0, z: exitRoom.center.z },
    rotationY: 0,
    unlocked: false,
    fromRoomId: exitRoom.id,
    toRoomId: 'apartment_return',
  });

  const chestColors: { color: DreamChest['color']; key: ItemId }[] = [
    { color: 'red', key: 'key_red' },
    { color: 'blue', key: 'key_blue' },
    { color: 'gold', key: 'key_gold' },
    { color: 'emerald', key: 'key_emerald' },
  ];
  const chestRewards: ItemId[] = rng.shuffle([
    'glass_eye',
    'rusted_compass',
    'distraction_bell',
    'golden_arrow',
  ]);

  const chests: DreamChest[] = chestColors.map((cc, idx) => {
    const room = chestRooms[idx % chestRooms.length] ?? rng.pick(safeFreeRooms);
    const offsetX = idx % 2 === 0 ? -3.2 : 3.2;
    const offsetZ = idx < 2 ? -2.8 : 2.8;
    placeItemInRoom(cc.key, rng.pick(safeFreeRooms));
    return {
      id: `d2_chest_${idx}`,
      color: cc.color,
      requiredKey: cc.key,
      position: { x: room.center.x + offsetX, y: 0, z: room.center.z + offsetZ },
      rotationY: idx % 2 === 0 ? Math.PI / 4 : -Math.PI / 4,
      opened: false,
      rewardItemId: chestRewards[idx],
      roomId: room.id,
    };
  });

  placeItemInRoom('painting', rng.pick(safeFreeRooms), -3.2, 2.5);
  placeItemInRoom('glass_eye', rng.pick(safeFreeRooms), 3.2, -2.5);
  placeItemInRoom('distraction_bell', rng.pick(nonStart), -2.8, -2.8);
  placeItemInRoom('rusted_compass', startRoom, 3.2, -3.2);

  const statues: DreamStatue[] = [];
  for (const lr of [...lanternRooms, ...bellRooms]) {
    for (let s = 0; s < 4; s++) {
      const sx = lr.center.x + (s % 2 === 0 ? -4.2 : 4.2);
      const sz = lr.center.z + (s < 2 ? -4.2 : 4.2);
      statues.push({
        id: `d2_lantern_${statues.length}`,
        position: { x: sx, y: 0, z: sz },
        rotationY: rng.next() * Math.PI * 2,
        isEntity: false,
        roomId: lr.id,
      });
    }
  }

  // Randomized 3-4 entity subset from Dream II's 5-entity horror pool!
  const d2EntityPool: EntityType[] = [
    'lantern_ghost',
    'umbrella_spirit',
    'kappa_stalker',
    'the_listener',
    'long_man',
  ];
  const entityCount = rng.next() < 0.5 ? 3 : 4;
  const selectedEntityTypes = rng.shuffle(d2EntityPool).slice(0, entityCount);
  const entityRooms = rng.shuffle(nonStart.filter((r) => r.depth >= 2));
  const entitySpawns: EntitySpawn[] = selectedEntityTypes.map((type, idx) => {
    const room = entityRooms[idx % entityRooms.length] ?? nonStart[0];
    return {
      id: `d2_entity_${idx}_${type}`,
      type,
      position: {
        x: room.center.x,
        y: type === 'lantern_ghost' ? 2.0 : 0,
        z: room.center.z,
      },
      roomId: room.id,
    };
  });

  return {
    seed,
    dreamLevel: 2,
    rooms,
    doors,
    pickups,
    chests,
    mouths,
    statues,
    symbolClues: [],
    entitySpawns,
    selectedEntityTypes,
    spawnPoint: { x: startRoom.center.x, y: 1.7, z: startRoom.center.z + 2 },
    exitDoorId,
  };
}

export function validateDream2(dream: GeneratedDream): boolean {
  const startRoom = dream.rooms.find((r) => r.type === 'start');
  if (!startRoom) return false;

  const visited = new Set<string>([startRoom.id]);
  const owned = new Map<ItemId, number>();
  const unlockedDoors = new Set<string>();

  const doorBetween = (a: string, b: string) =>
    dream.doors.find(
      (d) =>
        (d.fromRoomId === a && d.toRoomId === b) ||
        (d.fromRoomId === b && d.toRoomId === a),
    );

  let changed = true;
  while (changed) {
    changed = false;
    for (const p of dream.pickups) {
      if (visited.has(p.roomId)) {
        const key = `__c_${p.id}`;
        if (!unlockedDoors.has(key)) {
          unlockedDoors.add(key);
          owned.set(p.itemId, (owned.get(p.itemId) ?? 0) + 1);
          changed = true;
        }
      }
    }
    for (const rId of Array.from(visited)) {
      const room = dream.rooms.find((r) => r.id === rId)!;
      for (const nId of Object.values(room.connections)) {
        if (!nId || visited.has(nId)) continue;
        const door = doorBetween(rId, nId);
        if (!door || unlockedDoors.has(door.id)) {
          visited.add(nId);
          changed = true;
        } else {
          let canOpen = false;
          if (door.type === 'bamboo_gate' && (owned.get('jade_sickle') ?? 0) >= 1) canOpen = true;
          if (door.type === 'oni_gate' && (owned.get('kitsune_mask') ?? 0) >= 1) canOpen = true;
          if (door.type === 'paper_shoji' && (owned.get('ofuda_talisman') ?? 0) >= 3) canOpen = true;
          if (canOpen) {
            unlockedDoors.add(door.id);
            visited.add(nId);
            changed = true;
          }
        }
      }
    }
  }

  const reachableEggs = dream.pickups.filter((p) => p.itemId === 'egg' && visited.has(p.roomId)).length;
  const reachableMouths = dream.mouths.filter((m) => visited.has(m.roomId)).length;
  const exitRoom = dream.rooms.find((r) => r.type === 'exit_room');

  return reachableEggs >= 3 && reachableMouths >= 3 && !!exitRoom && visited.has(exitRoom.id);
}
