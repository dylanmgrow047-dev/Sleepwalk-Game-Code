export type GameScene = 'apartment' | 'meadow' | 'dream1' | 'dream2';

export type CharmId =
  | 'charm_black_skull'
  | 'charm_calm_canvas'
  | 'charm_windstep'
  | 'charm_third_eye'
  | 'charm_whisper_bell'
  | 'charm_legged_fish';

export interface CharmDefinition {
  id: CharmId;
  name: string;
  description: string;
  cost: number;
  color: string;
  accent: string;
}

export type CurseId =
  | 'curse_creeping_dread'
  | 'curse_terror_spike'
  | 'curse_hunted'
  | 'curse_extra_stalker';

export type BoonId =
  | 'boon_iron_nerves'
  | 'boon_fleet_foot'
  | 'boon_silent_step';

export interface CurseDefinition {
  id: CurseId;
  name: string;
  description: string;
}

export interface BoonDefinition {
  id: BoonId;
  name: string;
  description: string;
}

export type GamePhase =
  | 'title'
  | 'playing'
  | 'paused'
  | 'transitioning'
  | 'symbol_puzzle'
  | 'dream_select'
  | 'inventory'
  | 'waking_up'
  | 'dream_complete';

export type ItemCategory = 'key' | 'puzzle' | 'special' | 'egg';

export type ItemId =
  | 'egg'
  | 'spirit_bell'
  | 'painting'
  | 'black_skull'
  | 'crown_of_eyes'
  | 'legged_fish'
  | 'golden_arrow'
  | 'key_red'
  | 'key_blue'
  | 'key_gold'
  | 'key_emerald'
  | 'thunderbolt'
  | 'candle'
  | 'small_angel_statue'
  | 'golden_sword'
  | 'jade_sickle'
  | 'ofuda_talisman'
  | 'kitsune_mask'
  | 'glass_eye'
  | 'rusted_compass'
  | 'distraction_bell';

export interface InventoryItem {
  id: ItemId;
  name: string;
  description: string;
  category: ItemCategory;
  count: number;
  usable?: boolean;
  color?: string;
}

export type DoorType =
  | 'dark_cloud'
  | 'trap_door'
  | 'stone_wall'
  | 'symbol_door'
  | 'beetle_door'
  | 'wooden_exit'
  | 'coral_seal'
  | 'barnacle_vault'
  | 'bamboo_gate'
  | 'paper_shoji'
  | 'oni_gate'
  | 'torii_exit';

export type EntityType =
  | 'eye_spider'
  | 'stone_statue'
  | 'black_slug'
  | 'cloud_man'
  | 'hollow_monk'
  | 'lantern_ghost'
  | 'umbrella_spirit'
  | 'kappa_stalker'
  | 'the_listener'
  | 'long_man'
  | 'abyssal_angler'
  | 'drowned_diver';

export type RoomType =
  | 'start'
  | 'hallway'
  | 'grand_hall'
  | 'cloud_bridge'
  | 'statue_gallery'
  | 'egg_room'
  | 'mouth_room'
  | 'puzzle_room'
  | 'chest_room'
  | 'exit_room'
  | 'stairwell_up'
  | 'stairwell_down'
  | 'catacomb'
  | 'belfry';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface AABB {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  isCloud?: boolean;
  doorId?: string;
}

export interface RoomPortal {
  dir: 'north' | 'south' | 'east' | 'west';
  /** 0-based grid cell offset along the wall (along X for N/S walls, along Z for E/W walls) */
  cellOffset: number;
  /** 0-based vertical floor offset within this room (0 = bottom floor, 1 = upper floor of a 2-story room) */
  floorOffset: number;
  targetRoomId: string;
  worldX: number;
  worldY: number;
  worldZ: number;
  isCrouch?: boolean;
}

export interface DreamRoom {
  id: string;
  type: RoomType;
  /** One of 22 distinct multi-cell Bloodborne/Dark Souls castle room templates */
  variant?: string;
  /** Outward direction for open-air cliffside_lookout panoramic balconies */
  lookoutDir?: 'north' | 'south' | 'east' | 'west';
  /** Minimum grid cell coordinates of this room's 3D bounding box */
  gridX: number;
  gridY?: number;
  gridZ: number;
  /** True multi-cell 3D dimensions in grid units (e.g. 6x6x2 cathedral, 9x3x2 nave, 4x1x1 corridor) */
  spanX?: number;
  spanY?: number;
  spanZ?: number;
  /** Exact active doorway portals on perimeter cell edges; all other edges auto-seal into walls/windows/lookouts */
  portals?: RoomPortal[];
  elevation: number;
  center: Vec3;
  size: Vec3;
  connections: {
    north?: string;
    south?: string;
    east?: string;
    west?: string;
    up?: string;
    down?: string;
  };
  isCloud?: boolean;
  depth: number;
}

export interface DreamDoor {
  id: string;
  type: DoorType;
  position: Vec3;
  rotationY: number;
  unlocked: boolean;
  fromRoomId: string;
  toRoomId: string;
  symbolCode?: number[]; // 3 indices 0..8 for symbol_door
}

export interface DreamPickup {
  id: string;
  itemId: ItemId;
  position: Vec3;
  rotationY?: number;
  placement?: 'floor' | 'shelf' | 'hover' | 'prop';
  /** Castle prop beneath this item so it fits the setting and is easy to spot */
  propSupport?: 'barrel' | 'crate' | 'pedestal' | 'table';
  collected: boolean;
  roomId: string;
}

export interface DreamChest {
  id: string;
  color: 'red' | 'blue' | 'gold' | 'emerald';
  requiredKey: ItemId;
  position: Vec3;
  rotationY: number;
  opened: boolean;
  rewardItemId: ItemId;
  roomId: string;
}

export interface DreamMouth {
  id: string;
  index: number;
  position: Vec3;
  rotationY: number;
  fed: boolean;
  roomId: string;
}

export interface DreamStatue {
  id: string;
  position: Vec3;
  rotationY: number;
  isEntity: boolean;
  roomId: string;
}

export interface SymbolClue {
  id: string;
  symbolIndex: number; // 0..8
  position: Vec3;
  rotationY: number;
  discovered: boolean;
  roomId: string;
}

export interface EntitySpawn {
  id: string;
  type: EntityType;
  position: Vec3;
  roomId: string;
}

export type NeutralCreatureType = 'porcelain_monk' | 'moth_oracle' | 'clockwork_deer';

export interface DreamNeutralCreature {
  id: string;
  type: NeutralCreatureType;
  name: string;
  position: Vec3;
  rotationY: number;
  roomId: string;
  giftItemId: ItemId;
  interacted: boolean;
}

export interface GeneratedDream {
  seed: number;
  dreamLevel?: 1 | 2;
  rooms: DreamRoom[];
  doors: DreamDoor[];
  pickups: DreamPickup[];
  chests: DreamChest[];
  mouths: DreamMouth[];
  statues: DreamStatue[];
  symbolClues: SymbolClue[];
  entitySpawns: EntitySpawn[];
  neutralCreatures?: DreamNeutralCreature[];
  selectedEntityTypes: EntityType[];
  /** Edge keys (`"roomA|roomB"` sorted) with a low iron portcullis you crouch (C) under */
  crouchEdges?: string[];
  /** Edge keys (`"roomA|roomB"` sorted) with NO dividing wall — merges two adjacent cells into a huge 32m cathedral hall! */
  openEdges?: string[];
  spawnPoint: Vec3;
  exitDoorId: string;
}

export interface InteractPrompt {
  label: string;
  sublabel?: string;
  keyHint?: string;
  actionId: string;
}

export interface ToastMessage {
  id: number;
  text: string;
  tone?: 'normal' | 'warning' | 'danger' | 'discovery';
}

export interface PersistentSave {
  runsAttempted: number;
  dreamsCompleted: number;
  bestTimeSec: number | null;
  apartmentStage: number; // 0 = normal, 1 = subtle shifts, 2 = dream bleed, 3 = deep anomaly
  unlockedCrownOfEyes: boolean;
  crownLevel: number;
  eggCurrency: number; // persistent Dream Eggs spendable in the Meadow Shop
  ownedCharms: CharmId[];
  equippedCharms: CharmId[]; // max 3 equipped via the Apartment Charm Closet paintings
  totalEggsFed: number;
  discoveredEntities: EntityType[];
  tvChannel: number;
  foundApartmentEgg?: boolean;
}
