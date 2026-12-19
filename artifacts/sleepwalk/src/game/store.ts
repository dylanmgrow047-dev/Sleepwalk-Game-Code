import { create } from 'zustand';
import type {
  BoonDefinition,
  BoonId,
  CharmDefinition,
  CharmId,
  CurseDefinition,
  CurseId,
  EntityType,
  GamePhase,
  GameScene,
  GeneratedDream,
  InteractPrompt,
  InventoryItem,
  ItemId,
  PersistentSave,
  ToastMessage,
  Vec3,
} from './types';

export const BOON_CATALOG: Record<BoonId, BoonDefinition> = {
  boon_iron_nerves: {
    id: 'boon_iron_nerves',
    name: 'Iron Nerves',
    description: '-25% Terror buildup for the rest of this run.',
  },
  boon_fleet_foot: {
    id: 'boon_fleet_foot',
    name: 'Fleet Foot',
    description: '+18% movement speed for the rest of this run.',
  },
  boon_silent_step: {
    id: 'boon_silent_step',
    name: 'Silent Step',
    description: '-45% footstep noise so sound-hunters struggle to hear you.',
  },
};

export const CURSE_CATALOG: Record<CurseId, CurseDefinition> = {
  curse_creeping_dread: {
    id: 'curse_creeping_dread',
    name: 'Creeping Dread',
    description: 'Slowly builds +1.35% Terror every second for this run.',
  },
  curse_terror_spike: {
    id: 'curse_terror_spike',
    name: 'Sudden Nightmare',
    description: 'Instantly surges +35% Terror and shakes reality.',
  },
  curse_hunted: {
    id: 'curse_hunted',
    name: 'Marked Prey',
    description: 'Alerts all nearby entities to hunt you for 18 seconds.',
  },
  curse_extra_stalker: {
    id: 'curse_extra_stalker',
    name: 'Awakened Horror',
    description: 'Wakes an extra stalking entity inside the dream.',
  },
};

export const CHARM_CATALOG: Record<CharmId, CharmDefinition> = {
  charm_black_skull: {
    id: 'charm_black_skull',
    name: 'Black Skull Charm',
    description: 'Press Q to banish all entities for 16s at the cost of +15% Terror (35s cooldown).',
    cost: 4,
    color: '#241b29',
    accent: '#e04f5f',
  },
  charm_calm_canvas: {
    id: 'charm_calm_canvas',
    name: 'Calm Canvas Charm',
    description: 'Passively slows all Terror buildup by 25% and speeds up natural Terror recovery.',
    cost: 3,
    color: '#5a6e82',
    accent: '#d8b86a',
  },
  charm_windstep: {
    id: 'charm_windstep',
    name: 'Windstep Charm',
    description: 'Permanent +20% movement speed and higher jumps across every Dream run.',
    cost: 3,
    color: '#3f7a68',
    accent: '#8ef0ce',
  },
  charm_third_eye: {
    id: 'charm_third_eye',
    name: 'Third Eye Charm',
    description: 'Recharges the Crown of Eyes 35% faster and grants a brief X-ray pulse at run start.',
    cost: 4,
    color: '#513c75',
    accent: '#89d8f5',
  },
  charm_whisper_bell: {
    id: 'charm_whisper_bell',
    name: 'Whispering Bell Charm',
    description: 'Cuts footstep & sprint noise in half so sound-hunting entities struggle to hear you.',
    cost: 3,
    color: '#7a5c32',
    accent: '#f5d47a',
  },
  charm_legged_fish: {
    id: 'charm_legged_fish',
    name: 'Legged Fish Charm',
    description: 'Press F to summon the Legged Fish — it scurries ahead toward the nearest uncollected Egg or hungry Mouth (22s cooldown).',
    cost: 3,
    color: '#205060',
    accent: '#7ae3f5',
  },
};

export const CHARM_ORDER: CharmId[] = [
  'charm_black_skull',
  'charm_calm_canvas',
  'charm_windstep',
  'charm_third_eye',
  'charm_whisper_bell',
  'charm_legged_fish',
];

export function getCrownShopCost(unlocked: boolean, level: number): number {
  if (!unlocked) return 5;
  return 4 + (level - 1) * 3; // Lv2 = 4, Lv3 = 7, Lv4 = 10...
}

const SAVE_KEY = 'sleepwalk_save_v1';

export const ITEM_CATALOG: Record<ItemId, Omit<InventoryItem, 'count'>> = {
  egg: {
    id: 'egg',
    name: 'Dream Egg',
    description: 'Warm, pale, and faintly pulsing. Feed it to one of the three stone Mouths.',
    category: 'egg',
    color: '#f5efe0',
  },
  spirit_bell: {
    id: 'spirit_bell',
    name: 'Spirit Bell',
    description: 'A resonant bronze Suzu bell. Offer it at one of the three Sunken Torii Shrines.',
    category: 'egg',
    color: '#f0c966',
  },
  painting: {
    id: 'painting',
    name: 'Surreal Painting',
    description: 'A strange canvas from the dream. Passively slows Terror buildup. Stacks.',
    category: 'special',
    color: '#d9a066',
  },
  black_skull: {
    id: 'black_skull',
    name: 'Black Skull',
    description: 'Use to banish all active entities temporarily. Shakes reality and adds +18% Terror.',
    category: 'special',
    usable: true,
    color: '#3a3540',
  },
  crown_of_eyes: {
    id: 'crown_of_eyes',
    name: 'Crown of Eyes',
    description: 'Press X to turn invisible. Entities lose sight of you and Terror cannot rise.',
    category: 'special',
    usable: true,
    color: '#e8c55a',
  },
  legged_fish: {
    id: 'legged_fish',
    name: 'Legged Fish',
    description: 'One-time use. Releases a guide trail leading toward the nearest key item or egg.',
    category: 'special',
    usable: true,
    color: '#7ab8c9',
  },
  golden_arrow: {
    id: 'golden_arrow',
    name: 'Golden Arrow',
    description: 'One-time use. Grants a surge of sprint speed for 10 seconds to outrun pursuers.',
    category: 'special',
    usable: true,
    color: '#f0c44d',
  },
  key_red: {
    id: 'key_red',
    name: 'Crimson Chest Key',
    description: 'Opens the crimson monastery chest.',
    category: 'key',
    color: '#c94a4a',
  },
  key_blue: {
    id: 'key_blue',
    name: 'Cerulean Chest Key',
    description: 'Opens the cerulean monastery chest.',
    category: 'key',
    color: '#4a8ec9',
  },
  key_gold: {
    id: 'key_gold',
    name: 'Gilded Chest Key',
    description: 'Opens the gilded monastery chest.',
    category: 'key',
    color: '#d9b44a',
  },
  key_emerald: {
    id: 'key_emerald',
    name: 'Verdant Chest Key',
    description: 'Opens the verdant monastery chest.',
    category: 'key',
    color: '#4ab87a',
  },
  thunderbolt: {
    id: 'thunderbolt',
    name: 'Thunderbolt',
    description: 'Crackling relic. Shatters a Dark Cloud Door.',
    category: 'puzzle',
    color: '#9ecbff',
  },
  candle: {
    id: 'candle',
    name: 'Monastery Candle',
    description: 'Three candles unseal a Monastery Trap Door.',
    category: 'puzzle',
    color: '#f2d398',
  },
  small_angel_statue: {
    id: 'small_angel_statue',
    name: 'Small Angel Statue',
    description: 'Fits the pedestal on a sealed Stone Wall. Found among stone statues.',
    category: 'puzzle',
    color: '#d8d4cc',
  },
  golden_sword: {
    id: 'golden_sword',
    name: 'Golden Sword',
    description: 'Drives away the Giant Scarab blocking the Beetle Door.',
    category: 'puzzle',
    color: '#f5cc51',
  },
  jade_sickle: {
    id: 'jade_sickle',
    name: 'Jade Sickle',
    description: 'A curved ritual blade. Cuts through the cursed Bamboo Gate.',
    category: 'puzzle',
    color: '#52c48c',
  },
  ofuda_talisman: {
    id: 'ofuda_talisman',
    name: 'Ofuda Talisman',
    description: 'A painted spirit seal. Three talismans unseal the Haunted Shoji Screen.',
    category: 'puzzle',
    color: '#f0d799',
  },
  kitsune_mask: {
    id: 'kitsune_mask',
    name: 'Kitsune Mask',
    description: 'A lacquered fox mask. Appeases the Giant Oni Gate.',
    category: 'puzzle',
    color: '#f2ece4',
  },
  glass_eye: {
    id: 'glass_eye',
    name: 'Glass Eye',
    description: 'Briefly reveals Dream Eggs, Floor Mouths, and the Exit Door through walls.',
    category: 'special',
    usable: true,
    color: '#7cd8f0',
  },
  rusted_compass: {
    id: 'rusted_compass',
    name: 'Rusted Compass',
    description: 'Points toward the nearest unexplored Dream Egg, Floor Mouth, or Exit.',
    category: 'special',
    usable: true,
    color: '#c98a5b',
  },
  distraction_bell: {
    id: 'distraction_bell',
    name: 'Distraction Bell',
    description: 'Throws a loud ringing bell to lure nearby entities away for 10 seconds.',
    category: 'special',
    usable: true,
    color: '#f5cc62',
  },
};

const DEFAULT_SAVE: PersistentSave = {
  runsAttempted: 0,
  dreamsCompleted: 0,
  bestTimeSec: null,
  apartmentStage: 0,
  unlockedCrownOfEyes: false,
  crownLevel: 1,
  eggCurrency: 0,
  ownedCharms: [],
  equippedCharms: [],
  totalEggsFed: 0,
  discoveredEntities: [],
  tvChannel: 0,
  foundApartmentEgg: false,
};

function loadSave(): PersistentSave {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return { ...DEFAULT_SAVE };
    return { ...DEFAULT_SAVE, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SAVE };
  }
}

function persistSave(save: PersistentSave) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // ignore storage errors
  }
}

let toastCounter = 1;

export interface ApartmentInteractiveState {
  light_bedroom: boolean;
  light_kitchen: boolean;
  light_bathroom: boolean;
  light_empty: boolean;
  lamp_bedside: boolean;
  lamp_floor: boolean;
  drawer_nightstand: boolean;
  drawer_tv_left: boolean;
  drawer_tv_right: boolean;
  drawer_kitchen_left: boolean;
  drawer_kitchen_mid: boolean;
  drawer_kitchen_right: boolean;
  drawer_bath_left: boolean;
  drawer_bath_right: boolean;
  faucet_kitchen: boolean;
  faucet_bathroom: boolean;
  fridge_open: boolean;
}

export const DEFAULT_APARTMENT_STATE: ApartmentInteractiveState = {
  light_bedroom: true,
  light_kitchen: true,
  light_bathroom: true,
  light_empty: true,
  lamp_bedside: true,
  lamp_floor: true,
  drawer_nightstand: false,
  drawer_tv_left: false,
  drawer_tv_right: false,
  drawer_kitchen_left: false,
  drawer_kitchen_mid: false,
  drawer_kitchen_right: false,
  drawer_bath_left: false,
  drawer_bath_right: false,
  faucet_kitchen: false,
  faucet_bathroom: false,
  fridge_open: false,
};

export interface GameState {
  scene: GameScene;
  phase: GamePhase;
  pointerLocked: boolean;

  // Terror & player state
  terror: number; // 0..100
  isCrouching: boolean;
  isSprinting: boolean;
  noiseLevel: number; // 0..1 for Hollow Monk detection
  invisibleUntil: number; // timestamp ms
  invisibilityCooldownUntil: number;
  blackSkullCooldownUntil: number;
  meadowExpiresAt: number;
  meadowNextScene: 'dream2' | 'apartment';
  speedBoostUntil: number;
  entitiesBanishedUntil: number;
  entitiesAlertedUntil: number;
  activeBoons: BoonId[];
  activeCurses: CurseId[];
  exploredRoomIds: string[];
  cameraShake: number; // 0..1
  jumpscareFlash: number; // 0..1
  activeJumpscareEntity: EntityType | null;
  activeJumpscareUntil: number;
  fallFade: number; // 0..1
  transitionText: string;

  // Settings
  muted: boolean;
  volume: number;
  mouseSensitivity: number;

  // Dream run state (shared across Dream I & Dream II)
  dream: GeneratedDream | null;
  lastCompletedDream: 1 | 2;
  runStartTime: number;
  eggsCollected: number;
  eggsFed: number;
  exitUnlocked: boolean;
  inventory: InventoryItem[];
  activeSymbolDoorId: string | null;
  discoveredSymbols: number[];
  fishGuideTarget: Vec3 | null;
  fishGuideUntil: number;
  leggedFishCooldownUntil: number;
  glassEyeUntil: number;
  decoyPos: { x: number; z: number } | null;
  decoyUntil: number;
  carryOverItems: InventoryItem[];

  // UI state
  interactPrompt: InteractPrompt | null;
  toasts: ToastMessage[];

  // Persistent progression
  save: PersistentSave;
  apartmentAnomalySeed: number;
  apartmentState: ApartmentInteractiveState;
  toggleApartmentProp: (key: keyof ApartmentInteractiveState) => boolean;

  // Actions
  setPhase: (phase: GamePhase) => void;
  setPointerLocked: (locked: boolean) => void;
  setInteractPrompt: (prompt: InteractPrompt | null) => void;
  pushToast: (text: string, tone?: ToastMessage['tone']) => void;
  setMovementFlags: (isCrouching: boolean, isSprinting: boolean, noiseLevel: number) => void;

  // Terror & effects
  addTerror: (amount: number, source?: string) => void;
  tickEffects: (dt: number) => void;
  triggerJumpscare: (terrorAmount: number, entityType?: EntityType) => void;
  triggerFallRespawn: () => void;

  // Inventory & items
  addItem: (itemId: ItemId, count?: number) => void;
  consumeItem: (itemId: ItemId, count?: number) => boolean;
  hasItem: (itemId: ItemId, count?: number) => boolean;
  getItemCount: (itemId: ItemId) => number;
  useItem: (itemId: ItemId) => void;
  activateCrownOfEyes: () => void;
  activateBlackSkullCharm: () => void;
  activateLeggedFishCharm: () => void;
  interactNeutralCreature: (creatureId: string) => void;
  hasCharmEquipped: (charmId: CharmId) => boolean;
  buyCrownOfEyes: () => boolean;
  buyCharm: (charmId: CharmId) => boolean;
  toggleEquipCharm: (charmId: CharmId) => void;
  enterMeadow: (nextScene?: 'dream2' | 'apartment') => void;
  leaveMeadow: () => void;
  markRoomExplored: (roomId: string) => void;

  // World interactions
  enterDream1: (dream: GeneratedDream) => void;
  enterDream2: (dream: GeneratedDream, carryOver?: boolean) => void;
  returnToApartment: (reason: 'terror' | 'escape' | 'manual') => void;
  claimApartmentBoon: (itemId: ItemId) => void;
  claimApartmentEasterEgg: () => void;
  collectPickup: (pickupId: string) => void;
  openChest: (chestId: string) => boolean;
  feedMouth: (mouthId: string) => boolean;
  unlockDoor: (doorId: string) => void;
  openSymbolPuzzle: (doorId: string) => void;
  discoverSymbol: (clueId: string, symbolIndex: number) => void;
  cycleTvChannel: () => void;

  // Settings & save
  setMuted: (muted: boolean) => void;
  setVolume: (volume: number) => void;
  setMouseSensitivity: (sens: number) => void;
  resetSave: () => void;
}

export const useGameStore = create<GameState>((set, get) => ({
  scene: 'apartment',
  phase: 'title',
  pointerLocked: false,

  terror: 0,
  isCrouching: false,
  isSprinting: false,
  noiseLevel: 0,
  invisibleUntil: 0,
  invisibilityCooldownUntil: 0,
  blackSkullCooldownUntil: 0,
  meadowExpiresAt: 0,
  meadowNextScene: 'apartment',
  speedBoostUntil: 0,
  entitiesBanishedUntil: 0,
  entitiesAlertedUntil: 0,
  activeBoons: [],
  activeCurses: [],
  exploredRoomIds: [],
  cameraShake: 0,
  jumpscareFlash: 0,
  activeJumpscareEntity: null,
  activeJumpscareUntil: 0,
  fallFade: 0,
  transitionText: '',

  muted: false,
  volume: 0.7,
  mouseSensitivity: 1.0,

  dream: null,
  lastCompletedDream: 1,
  runStartTime: 0,
  eggsCollected: 0,
  eggsFed: 0,
  exitUnlocked: false,
  inventory: [],
  activeSymbolDoorId: null,
  discoveredSymbols: [],
  fishGuideTarget: null,
  fishGuideUntil: 0,
  leggedFishCooldownUntil: 0,
  glassEyeUntil: 0,
  decoyPos: null,
  decoyUntil: 0,
  carryOverItems: [],

  interactPrompt: null,
  toasts: [],

  save: loadSave(),
  apartmentAnomalySeed: Math.floor(Math.random() * 10000),
  apartmentState: { ...DEFAULT_APARTMENT_STATE },
  toggleApartmentProp: (key) => {
    const next = !get().apartmentState[key];
    set((s) => ({
      apartmentState: { ...s.apartmentState, [key]: next },
    }));
    return next;
  },

  setPhase: (phase) => set({ phase }),
  setPointerLocked: (pointerLocked) => set({ pointerLocked }),
  setInteractPrompt: (interactPrompt) => set({ interactPrompt }),

  pushToast: (text, tone = 'normal') => {
    const id = toastCounter++;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, text, tone }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 3800);
  },

  setMovementFlags: (isCrouching, isSprinting, noiseLevel) =>
    set({ isCrouching, isSprinting, noiseLevel }),

  addTerror: (amount) => {
    const state = get();
    if ((state.scene !== 'dream1' && state.scene !== 'dream2') || state.phase !== 'playing') return;
    const now = performance.now();
    if (amount > 0 && now < state.invisibleUntil) return; // Crown of Eyes blocks Terror increase

    let adjusted = amount;
    if (amount > 0) {
      const paintings = state.getItemCount('painting');
      const calmCharm = state.hasCharmEquipped('charm_calm_canvas') ? 0.25 : 0;
      const ironNerves = state.activeBoons.includes('boon_iron_nerves') ? 0.25 : 0;
      const factor = Math.max(0.3, 1 - paintings * 0.15 - calmCharm - ironNerves);
      adjusted = amount * factor;
    }

    const next = Math.max(0, Math.min(100, state.terror + adjusted));
    if (next >= 100) {
      // Death ALWAYS wakes you in Apartment 14B — Dream Shop only happens between levels!
      set({ terror: 100, phase: 'waking_up', jumpscareFlash: 1, cameraShake: 1 });
      setTimeout(() => {
        get().returnToApartment('terror');
      }, 2200);
    } else {
      set({ terror: next });
    }
  },

  tickEffects: (dt) => {
    const state = get();
    const updates: Partial<GameState> = {};
    if (state.cameraShake > 0) {
      updates.cameraShake = Math.max(0, state.cameraShake - dt * 1.8);
    }
    if (state.jumpscareFlash > 0) {
      updates.jumpscareFlash = Math.max(0, state.jumpscareFlash - dt * 1.5);
    }
    if (state.fallFade > 0) {
      updates.fallFade = Math.max(0, state.fallFade - dt * 1.2);
    }
    // Natural slow terror recovery (or Creeping Dread curse buildup!) when in a Dream and playing
    if ((state.scene === 'dream1' || state.scene === 'dream2') && state.phase === 'playing' && state.terror < 100) {
      if (state.activeCurses.includes('curse_creeping_dread')) {
        get().addTerror(1.35 * dt, 'curse_creeping_dread');
      } else if (state.terror > 0) {
        const calmBonus = state.hasCharmEquipped('charm_calm_canvas') ? 0.45 : 0;
        const recoveryRate = 0.65 + state.getItemCount('painting') * 0.25 + calmBonus;
        updates.terror = Math.max(0, state.terror - recoveryRate * dt);
      }
    }
    // Meadow shop countdown -> wake up in apartment when time runs out
    if (state.scene === 'meadow' && state.phase === 'playing' && state.meadowExpiresAt > 0 && performance.now() >= state.meadowExpiresAt) {
      get().leaveMeadow();
      return;
    }
    if (Object.keys(updates).length > 0) {
      set(updates);
    }
  },

  triggerJumpscare: (terrorAmount, entityType) => {
    const state = get();
    if (state.phase !== 'playing') return;
    if (performance.now() < state.invisibleUntil) return;

    if (entityType && !state.save.discoveredEntities.includes(entityType)) {
      const nextSave: PersistentSave = {
        ...state.save,
        discoveredEntities: [...state.save.discoveredEntities, entityType],
      };
      persistSave(nextSave);
      set({ save: nextSave });
    }

    set({
      cameraShake: 0.95,
      jumpscareFlash: 0.9,
      activeJumpscareEntity: entityType ?? null,
      activeJumpscareUntil: performance.now() + 580,
    });
    state.addTerror(terrorAmount, entityType);
  },

  triggerFallRespawn: () => {
    const isDream2 = get().scene === 'dream2';
    set({ fallFade: 1 });
    get().addTerror(8, 'fall');
    get().pushToast(
      isDream2
        ? 'The ghostly floodwater pulled you under... (+Terror)'
        : 'You fell through the clouds... (+Terror)',
      'warning',
    );
  },

  addItem: (itemId, count = 1) => {
    const def = ITEM_CATALOG[itemId];
    if (!def) return;
    set((s) => {
      const existing = s.inventory.find((i) => i.id === itemId);
      let nextInv: InventoryItem[];
      if (existing) {
        nextInv = s.inventory.map((i) =>
          i.id === itemId ? { ...i, count: i.count + count } : i,
        );
      } else {
        nextInv = [...s.inventory, { ...def, count }];
      }
      return { inventory: nextInv };
    });

    if (itemId === 'crown_of_eyes') {
      const save = get().save;
      const nextSave: PersistentSave = {
        ...save,
        unlockedCrownOfEyes: true,
        crownLevel: save.unlockedCrownOfEyes ? save.crownLevel + 1 : 1,
      };
      persistSave(nextSave);
      set({ save: nextSave });
    }
  },

  consumeItem: (itemId, count = 1) => {
    const current = get().getItemCount(itemId);
    if (current < count) return false;
    set((s) => ({
      inventory: s.inventory
        .map((i) => (i.id === itemId ? { ...i, count: i.count - count } : i))
        .filter((i) => i.count > 0),
    }));
    return true;
  },

  hasItem: (itemId, count = 1) => get().getItemCount(itemId) >= count,

  getItemCount: (itemId) => {
    const item = get().inventory.find((i) => i.id === itemId);
    return item ? item.count : 0;
  },

  useItem: (itemId) => {
    const state = get();
    if (state.scene !== 'dream1' && state.scene !== 'dream2') {
      state.pushToast('That can only be used inside a Dream.', 'normal');
      return;
    }
    if (itemId === 'crown_of_eyes') {
      state.activateCrownOfEyes();
      return;
    }
    if (itemId === 'black_skull') {
      if (!state.consumeItem('black_skull', 1)) return;
      const now = performance.now();
      set({
        entitiesBanishedUntil: now + 18000,
        cameraShake: 1.0,
      });
      state.addTerror(18, 'black_skull');
      state.pushToast('The Black Skull shatters. Entities recoil into the fog! (+Terror)', 'warning');
      return;
    }
    if (itemId === 'golden_arrow') {
      if (!state.consumeItem('golden_arrow', 1)) return;
      set({ speedBoostUntil: performance.now() + 10000 });
      state.pushToast('Golden Arrow: Surge of speed for 10 seconds!', 'discovery');
      return;
    }
    if (itemId === 'legged_fish') {
      if (!state.dream) return;
      if (!state.consumeItem('legged_fish', 1)) return;
      // Find nearest uncollected egg/bell, else nearest puzzle item, else nearest unfed mouth/shrine, else exit
      const coreObj = state.dream.pickups.find(
        (p) => !p.collected && (p.itemId === 'egg' || p.itemId === 'spirit_bell'),
      );
      const puzzle = state.dream.pickups.find(
        (p) => !p.collected && ITEM_CATALOG[p.itemId].category === 'puzzle',
      );
      const mouth = state.dream.mouths.find((m) => !m.fed);
      const exitDoor = state.dream.doors.find((d) => d.id === state.dream?.exitDoorId);

      const target = coreObj?.position ?? puzzle?.position ?? mouth?.position ?? exitDoor?.position ?? null;
      if (target) {
        set({
          fishGuideTarget: target,
          fishGuideUntil: performance.now() + 25000,
        });
        state.pushToast('The Legged Fish skitters ahead, leaving a glowing trail.', 'discovery');
      }
      return;
    }
    if (itemId === 'glass_eye') {
      if (!state.consumeItem('glass_eye', 1)) return;
      set({ glassEyeUntil: performance.now() + 12000 });
      state.pushToast('Glass Eye opened! Eggs, Floor Mouths, and the Exit glow through walls (12s).', 'discovery');
      return;
    }
    if (itemId === 'rusted_compass') {
      if (!state.dream) return;
      if (!state.consumeItem('rusted_compass', 1)) return;
      const uncollectedEgg = state.dream.pickups.find((p) => !p.collected && p.itemId === 'egg');
      const unfedMouth = state.dream.mouths.find((m) => !m.fed);
      const exitDoor = state.dream.doors.find((d) => d.id === state.dream?.exitDoorId);
      const target = uncollectedEgg?.position ?? unfedMouth?.position ?? exitDoor?.position;
      if (target) {
        const dirZ = target.z < -2 ? 'North' : target.z > 2 ? 'South' : '';
        const dirX = target.x > 2 ? 'East' : target.x < -2 ? 'West' : '';
        const label = uncollectedEgg ? 'Dream Egg' : unfedMouth ? 'Floor Mouth' : 'Wooden Exit Door';
        const dir = [dirZ, dirX].filter(Boolean).join('-') || 'nearby';
        state.pushToast(`Rusted Compass needle locks ${dir} toward a ${label}!`, 'discovery');
      }
      return;
    }
    if (itemId === 'distraction_bell') {
      if (!state.dream) return;
      if (!state.consumeItem('distraction_bell', 1)) return;
      const rooms = state.dream.rooms;
      const pick = rooms[Math.floor(Math.random() * rooms.length)];
      set({
        decoyPos: pick ? { x: pick.center.x, z: pick.center.z } : { x: 8, z: 0 },
        decoyUntil: performance.now() + 11000,
      });
      state.pushToast('Distraction Bell rings loudly in another room — entities are lured away (11s)!', 'discovery');
      return;
    }
  },

  activateCrownOfEyes: () => {
    const state = get();
    if ((state.scene !== 'dream1' && state.scene !== 'dream2') || state.phase !== 'playing') return;
    const hasCrown = state.save.unlockedCrownOfEyes;
    if (!hasCrown) {
      state.pushToast('Buy the Crown of Eyes in the Dream Meadow Shop (5 Eggs).', 'normal');
      return;
    }
    const now = performance.now();
    if (now < state.invisibleUntil) return;
    if (now < state.invisibilityCooldownUntil) {
      const left = Math.ceil((state.invisibilityCooldownUntil - now) / 1000);
      state.pushToast(`Crown of Eyes recharging (${left}s)...`, 'normal');
      return;
    }
    const durationMs = 7000 + (state.save.crownLevel - 1) * 2500;
    const baseCd = state.hasCharmEquipped('charm_third_eye') ? 9000 : 14000;
    set({
      invisibleUntil: now + durationMs,
      invisibilityCooldownUntil: now + durationMs + baseCd,
    });
    state.pushToast(`Crown of Eyes active — Invisible for ${Math.round(durationMs / 1000)}s.`, 'discovery');
  },

  activateBlackSkullCharm: () => {
    const state = get();
    if ((state.scene !== 'dream1' && state.scene !== 'dream2') || state.phase !== 'playing') return;
    if (!state.hasCharmEquipped('charm_black_skull')) {
      state.pushToast('Equip the Black Skull Charm in your Apartment Closet first.', 'normal');
      return;
    }
    const now = performance.now();
    if (now < state.blackSkullCooldownUntil) {
      const left = Math.ceil((state.blackSkullCooldownUntil - now) / 1000);
      state.pushToast(`Black Skull Charm recharging (${left}s)...`, 'normal');
      return;
    }
    set({
      entitiesBanishedUntil: now + 16000,
      blackSkullCooldownUntil: now + 35000,
      cameraShake: 0.9,
    });
    state.addTerror(15, 'black_skull');
    state.pushToast('Black Skull Charm pulses — all entities banished for 16s! (+15% Terror)', 'warning');
  },

  activateLeggedFishCharm: () => {
    const state = get();
    if ((state.scene !== 'dream1' && state.scene !== 'dream2') || state.phase !== 'playing' || !state.dream) return;
    if (!state.hasCharmEquipped('charm_legged_fish')) {
      state.pushToast('Equip the Legged Fish Charm in your Apartment Closet first.', 'normal');
      return;
    }
    const now = performance.now();
    if (now < state.leggedFishCooldownUntil) {
      const left = Math.ceil((state.leggedFishCooldownUntil - now) / 1000);
      state.pushToast(`Legged Fish Charm recharging (${left}s)...`, 'normal');
      return;
    }
    const nextEgg = state.dream.pickups.find((p) => p.itemId === 'egg' && !p.collected);
    const nextMouth = state.dream.mouths.find((m) => !m.fed);
    const target = nextEgg ? nextEgg.position : nextMouth ? nextMouth.position : null;
    if (!target) {
      state.pushToast('All Eggs and Mouths are complete — seek the Exit Gate!', 'discovery');
      return;
    }
    set({
      fishGuideTarget: target,
      fishGuideUntil: now + 15000,
      leggedFishCooldownUntil: now + 22000,
    });
    state.pushToast(
      nextEgg
        ? 'The Legged Fish scurries ahead toward an uncollected Dream Egg!'
        : 'The Legged Fish scurries ahead toward a hungry Floor Mouth!',
      'discovery',
    );
  },

  interactNeutralCreature: (creatureId: string) => {
    const state = get();
    if (!state.dream?.neutralCreatures) return;
    const creature = state.dream.neutralCreatures.find((c) => c.id === creatureId);
    if (!creature || creature.interacted) return;
    const updated = state.dream.neutralCreatures.map((c) =>
      c.id === creatureId ? { ...c, interacted: true } : c,
    );

    const allBoons: BoonId[] = ['boon_iron_nerves', 'boon_fleet_foot', 'boon_silent_step'];
    const allCurses: CurseId[] = [
      'curse_creeping_dread',
      'curse_terror_spike',
      'curse_hunted',
      'curse_extra_stalker',
    ];

    // Each neutral creature has its own distinct gamble odds:
    // - moth_oracle: always benevolent (100% Boon + calm Terror)
    // - porcelain_monk: 50/50 gamble (50% Boon, 50% Curse)
    // - clockwork_deer: high-stakes 60% Boon (+1 Dream Egg!) / 40% Curse
    const boonChance =
      creature.type === 'moth_oracle' ? 1.0 : creature.type === 'porcelain_monk' ? 0.5 : 0.6;
    const rolledBoon = Math.random() < boonChance;

    if (rolledBoon) {
      const unownedBoons = allBoons.filter((b) => !state.activeBoons.includes(b));
      const pickedBoon = (unownedBoons.length > 0 ? unownedBoons : allBoons)[
        Math.floor(Math.random() * (unownedBoons.length > 0 ? unownedBoons.length : allBoons.length))
      ];
      const nextBoons = state.activeBoons.includes(pickedBoon)
        ? state.activeBoons
        : [...state.activeBoons, pickedBoon];

      let nextSave = state.save;
      let bonusText = '';
      if (creature.type === 'clockwork_deer') {
        nextSave = { ...state.save, eggCurrency: state.save.eggCurrency + 1 };
        persistSave(nextSave);
        bonusText = ' +1 banked Dream Egg!';
      }

      set({
        save: nextSave,
        dream: { ...state.dream, neutralCreatures: updated },
        activeBoons: nextBoons,
        terror: Math.max(0, state.terror - 12),
      });
      state.addItem(creature.giftItemId, 1);
      const boonDef = BOON_CATALOG[pickedBoon];
      state.pushToast(
        `${creature.name} blesses you: ${boonDef.name} (${boonDef.description})${bonusText}`,
        'discovery',
      );
    } else {
      const pickedCurse = allCurses[Math.floor(Math.random() * allCurses.length)];
      const curseDef = CURSE_CATALOG[pickedCurse];
      const nextCurses = state.activeCurses.includes(pickedCurse)
        ? state.activeCurses
        : [...state.activeCurses, pickedCurse];

      let nextDream = { ...state.dream, neutralCreatures: updated };
      let nextAlertUntil = state.entitiesAlertedUntil;
      let nextShake = Math.max(state.cameraShake, 0.55);

      if (pickedCurse === 'curse_hunted') {
        nextAlertUntil = performance.now() + 18000;
      } else if (pickedCurse === 'curse_extra_stalker') {
        const distantRooms = state.dream.rooms.filter((r) => r.type !== 'start');
        const spawnRoom =
          distantRooms[Math.floor(Math.random() * Math.max(1, distantRooms.length))] ?? state.dream.rooms[0];
        const extraTypes: EntityType[] =
          state.scene === 'dream2'
            ? ['abyssal_angler', 'drowned_diver', 'eye_spider', 'black_slug']
            : ['eye_spider', 'the_listener', 'black_slug', 'long_man'];
        const extraType = extraTypes[Math.floor(Math.random() * extraTypes.length)];
        nextDream = {
          ...nextDream,
          entitySpawns: [
            ...nextDream.entitySpawns,
            {
              id: `curse_entity_${Date.now()}`,
              type: extraType,
              roomId: spawnRoom.id,
              position: { x: spawnRoom.center.x, y: spawnRoom.elevation, z: spawnRoom.center.z },
            },
          ],
        };
      }

      set({
        dream: nextDream,
        activeCurses: nextCurses,
        entitiesAlertedUntil: nextAlertUntil,
        cameraShake: nextShake,
      });

      if (pickedCurse === 'curse_terror_spike') {
        get().addTerror(35, 'curse_terror_spike');
      }

      state.pushToast(
        `CURSED by ${creature.name}: ${curseDef.name} — ${curseDef.description}`,
        'danger',
      );
    }
  },

  hasCharmEquipped: (charmId) => get().save.equippedCharms.includes(charmId),

  buyCrownOfEyes: () => {
    const state = get();
    const cost = getCrownShopCost(state.save.unlockedCrownOfEyes, state.save.crownLevel);
    if (state.save.eggCurrency < cost) {
      state.pushToast(`Need ${cost} Dream Eggs (you have ${state.save.eggCurrency}).`, 'warning');
      return false;
    }
    const nextSave: PersistentSave = {
      ...state.save,
      eggCurrency: state.save.eggCurrency - cost,
      unlockedCrownOfEyes: true,
      crownLevel: state.save.unlockedCrownOfEyes ? state.save.crownLevel + 1 : 1,
    };
    persistSave(nextSave);
    set({ save: nextSave });
    state.pushToast(
      state.save.unlockedCrownOfEyes
        ? `Crown of Eyes upgraded to Level ${nextSave.crownLevel}!`
        : 'Unlocked the Crown of Eyes! Press X during any Dream to turn invisible.',
      'discovery',
    );
    return true;
  },

  buyCharm: (charmId) => {
    const state = get();
    const def = CHARM_CATALOG[charmId];
    if (state.save.ownedCharms.includes(charmId)) {
      state.pushToast(`You already own ${def.name}. Equip it in your Apartment Closet!`, 'normal');
      return false;
    }
    if (state.save.eggCurrency < def.cost) {
      state.pushToast(`Need ${def.cost} Dream Eggs (you have ${state.save.eggCurrency}).`, 'warning');
      return false;
    }
    const nextOwned = [...state.save.ownedCharms, charmId];
    // Auto-equip if under 3 slots so new players feel it right away, and can swap in the Apartment Closet!
    const nextEquipped =
      state.save.equippedCharms.length < 3
        ? [...state.save.equippedCharms, charmId]
        : state.save.equippedCharms;
    const nextSave: PersistentSave = {
      ...state.save,
      eggCurrency: state.save.eggCurrency - def.cost,
      ownedCharms: nextOwned,
      equippedCharms: nextEquipped,
    };
    persistSave(nextSave);
    set({ save: nextSave });
    state.pushToast(
      `Bought ${def.name}! Its painting has appeared in your open Apartment Closet.`,
      'discovery',
    );
    return true;
  },

  toggleEquipCharm: (charmId) => {
    const state = get();
    if (!state.save.ownedCharms.includes(charmId)) return;
    const def = CHARM_CATALOG[charmId];
    const isEq = state.save.equippedCharms.includes(charmId);
    let nextEquipped: CharmId[];
    if (isEq) {
      nextEquipped = state.save.equippedCharms.filter((c) => c !== charmId);
      state.pushToast(`Unequipped ${def.name} (${nextEquipped.length}/3 slots used).`, 'normal');
    } else {
      if (state.save.equippedCharms.length >= 3) {
        state.pushToast('All 3 Charm slots are full! Unequip another painting first.', 'warning');
        return;
      }
      nextEquipped = [...state.save.equippedCharms, charmId];
      state.pushToast(`Equipped ${def.name} (${nextEquipped.length}/3 slots used).`, 'discovery');
    }
    const nextSave: PersistentSave = {
      ...state.save,
      equippedCharms: nextEquipped,
    };
    persistSave(nextSave);
    set({ save: nextSave });
  },

  markRoomExplored: (roomId: string) => {
    const curr = get().exploredRoomIds;
    if (curr.includes(roomId)) return;
    set({ exploredRoomIds: [...curr, roomId] });
  },

  enterMeadow: (nextScene = 'apartment') => {
    const state = get();
    const nextSave: PersistentSave = {
      ...state.save,
      apartmentStage: Math.min(3, Math.max(state.save.apartmentStage, 1)),
    };
    persistSave(nextSave);
    // Keep carryOverItems intact when visiting the Dream Shop between Dream I and Dream II!
    const preservedCarryOver = nextScene === 'dream2' ? state.carryOverItems : [];
    set({
      save: nextSave,
      scene: 'meadow',
      phase: 'playing',
      meadowNextScene: nextScene,
      dream: null,
      terror: 0,
      jumpscareFlash: 0,
      activeJumpscareEntity: null,
      activeJumpscareUntil: 0,
      cameraShake: 0,
      fallFade: 0,
      inventory: [],
      carryOverItems: preservedCarryOver,
      eggsCollected: 0,
      eggsFed: 0,
      exitUnlocked: false,
      activeSymbolDoorId: null,
      discoveredSymbols: [],
      fishGuideTarget: null,
      glassEyeUntil: 0,
      decoyPos: null,
      decoyUntil: 0,
      meadowExpiresAt: performance.now() + 60000,
      interactPrompt: null,
    });
    get().pushToast(
      nextScene === 'dream2'
        ? `Dream Shop (${nextSave.eggCurrency} Dream Eggs) — buy upgrades, then step through the Archway into Dream II!`
        : `Dream Meadow (${nextSave.eggCurrency} Dream Eggs) — inspect paintings to buy permanent upgrades!`,
      'discovery',
    );
  },

  leaveMeadow: () => {
    const next = get().meadowNextScene;
    if (next === 'dream2') {
      set({ meadowExpiresAt: 0, interactPrompt: null });
      import('./proceduralGenerator').then(({ generateDream2 }) => {
        get().enterDream2(generateDream2(), true);
      });
      return;
    }
    set({
      scene: 'apartment',
      phase: 'playing',
      meadowExpiresAt: 0,
      meadowNextScene: 'apartment',
      apartmentAnomalySeed: Math.floor(Math.random() * 10000),
      interactPrompt: null,
    });
    get().pushToast('You wake up in Apartment 14B. Check the open closet to equip your Charms.', 'normal');
  },

  enterDream1: (dream) => {
    const save = get().save;
    const nextSave: PersistentSave = {
      ...save,
      runsAttempted: save.runsAttempted + 1,
    };
    persistSave(nextSave);

    // True roguelike run: fresh inventory! Only persistent Crown of Eyes & equipped Charms apply.
    const startInv: InventoryItem[] = [];
    if (nextSave.unlockedCrownOfEyes) {
      startInv.push({ ...ITEM_CATALOG.crown_of_eyes, count: 1 });
    }
    const hasThirdEye = nextSave.equippedCharms.includes('charm_third_eye');

    const startRoom = dream.rooms.find((r) => r.type === 'start');
    set({
      save: nextSave,
      phase: 'transitioning',
      transitionText: 'DREAM I — THE CLOUD MONASTERY',
      dream,
      exploredRoomIds: startRoom ? [startRoom.id] : [],
      activeBoons: [],
      activeCurses: [],
      entitiesAlertedUntil: 0,
      terror: 0,
      eggsCollected: 0,
      eggsFed: 0,
      exitUnlocked: false,
      inventory: startInv,
      carryOverItems: [],
      discoveredSymbols: [],
      activeSymbolDoorId: null,
      fishGuideTarget: null,
      fishGuideUntil: 0,
      glassEyeUntil: hasThirdEye ? performance.now() + 9000 : 0,
      decoyPos: null,
      decoyUntil: 0,
      invisibleUntil: 0,
      invisibilityCooldownUntil: 0,
      blackSkullCooldownUntil: 0,
      speedBoostUntil: 0,
      entitiesBanishedUntil: 0,
      interactPrompt: null,
    });

    setTimeout(() => {
      set({
        scene: 'dream1',
        phase: 'playing',
        runStartTime: performance.now(),
        transitionText: '',
      });
      get().pushToast('Find 3 Dream Eggs. Feed them to 3 Floor Mouths. Escape through the Wooden Door.', 'normal');
    }, 1800);
  },

  enterDream2: (dream, carryOver = false) => {
    const save = get().save;
    // Within a single continuous run (Dream I -> Dream II), keep in-run special items; fresh runs start clean!
    const carried = carryOver ? get().carryOverItems : [];
    const nextSave: PersistentSave = {
      ...save,
      runsAttempted: carryOver ? save.runsAttempted : save.runsAttempted + 1,
    };
    persistSave(nextSave);

    const startInv: InventoryItem[] = [...carried];
    if (nextSave.unlockedCrownOfEyes && !startInv.some((i) => i.id === 'crown_of_eyes')) {
      startInv.push({ ...ITEM_CATALOG.crown_of_eyes, count: 1 });
    }
    const hasThirdEye = nextSave.equippedCharms.includes('charm_third_eye');

    const startRoom = dream.rooms.find((r) => r.type === 'start');
    set({
      save: nextSave,
      phase: 'transitioning',
      transitionText: 'DREAM II — THE SUNKEN RUINS',
      dream,
      exploredRoomIds: startRoom ? [startRoom.id] : [],
      activeBoons: carryOver ? get().activeBoons : [],
      activeCurses: [],
      entitiesAlertedUntil: 0,
      terror: 0,
      eggsCollected: 0,
      eggsFed: 0,
      exitUnlocked: false,
      inventory: startInv,
      carryOverItems: [],
      discoveredSymbols: [],
      activeSymbolDoorId: null,
      fishGuideTarget: null,
      fishGuideUntil: 0,
      glassEyeUntil: hasThirdEye ? performance.now() + 9000 : 0,
      decoyPos: null,
      decoyUntil: 0,
      invisibleUntil: 0,
      invisibilityCooldownUntil: 0,
      blackSkullCooldownUntil: 0,
      speedBoostUntil: 0,
      entitiesBanishedUntil: 0,
      interactPrompt: null,
    });

    setTimeout(() => {
      set({
        scene: 'dream2',
        phase: 'playing',
        runStartTime: performance.now(),
        transitionText: '',
      });
      get().pushToast('Find 3 Dream Eggs. Feed them to 3 Floor Mouths. Escape through the Wooden Door.', 'normal');
    }, 1800);
  },

  claimApartmentBoon: (itemId) => {
    const def = ITEM_CATALOG[itemId];
    if (!def) return;
    if (get().hasItem(itemId)) {
      get().pushToast(`You already picked up ${def.name} for your next dream.`, 'normal');
      return;
    }
    get().addItem(itemId, 1);
    get().pushToast(`Collected ${def.name} from the apartment for your next dream run!`, 'discovery');
  },

  claimApartmentEasterEgg: () => {
    const state = get();
    if (state.save.foundApartmentEgg) return;
    const nextSave: PersistentSave = {
      ...state.save,
      foundApartmentEgg: true,
      eggCurrency: state.save.eggCurrency + 1,
    };
    persistSave(nextSave);
    set({ save: nextSave });
    state.pushToast(
      'You found a warm Dream Egg hidden inside the kitchen drawer! (+1 banked Dream Egg)',
      'discovery',
    );
  },

  returnToApartment: (reason) => {
    const state = get();
    const save = state.save;
    const completedLevel: 1 | 2 = state.scene === 'dream2' ? 2 : 1;
    let nextStage = save.apartmentStage;
    let dreamsCompleted = save.dreamsCompleted;
    let bestTimeSec = save.bestTimeSec;

    if (reason === 'escape') {
      dreamsCompleted += 1;
      nextStage = Math.min(3, Math.max(nextStage + 1, 2));
      const elapsed = Math.round((performance.now() - state.runStartTime) / 1000);
      if (bestTimeSec === null || elapsed < bestTimeSec) {
        bestTimeSec = elapsed;
      }
    } else if (reason === 'terror') {
      nextStage = Math.min(3, Math.max(nextStage, 1));
    }

    const nextSave: PersistentSave = {
      ...save,
      dreamsCompleted,
      bestTimeSec,
      apartmentStage: nextStage,
    };
    persistSave(nextSave);

    // Preserve persistent special items so escaping Dream I can carry them through the Dream Shop into Dream II!
    const carryOverItems =
      reason === 'escape' ? state.inventory.filter((i) => i.category === 'special') : [];

    // Between levels (escaping Dream I): visit the Dream Meadow Shop before entering Dream II!
    if (reason === 'escape' && completedLevel === 1) {
      set({
        save: nextSave,
        lastCompletedDream: 1,
        carryOverItems,
      });
      get().enterMeadow('dream2');
      return;
    }

    set({
      save: nextSave,
      lastCompletedDream: completedLevel,
      carryOverItems,
      activeBoons: [],
      activeCurses: [],
      entitiesAlertedUntil: 0,
      exploredRoomIds: [],
      apartmentAnomalySeed: Math.floor(Math.random() * 10000),
      scene: 'apartment',
      phase: reason === 'escape' ? 'dream_complete' : 'playing',
      dream: null,
      terror: 0,
      jumpscareFlash: 0,
      activeJumpscareEntity: null,
      activeJumpscareUntil: 0,
      cameraShake: 0,
      fallFade: 0,
      inventory: [],
      eggsCollected: 0,
      eggsFed: 0,
      exitUnlocked: false,
      activeSymbolDoorId: null,
      discoveredSymbols: [],
      fishGuideTarget: null,
      glassEyeUntil: 0,
      decoyPos: null,
      decoyUntil: 0,
      interactPrompt: null,
    });

    if (reason === 'terror') {
      get().pushToast('You gasped awake in your apartment. Something lingered.', 'danger');
    }
  },

  collectPickup: (pickupId) => {
    const state = get();
    if (!state.dream) return;
    const pickup = state.dream.pickups.find((p) => p.id === pickupId);
    if (!pickup || pickup.collected) return;

    const updatedPickups = state.dream.pickups.map((p) =>
      p.id === pickupId ? { ...p, collected: true } : p,
    );
    const isCore = pickup.itemId === 'egg' || pickup.itemId === 'spirit_bell';
    let nextSave = state.save;
    if (isCore) {
      nextSave = { ...state.save, eggCurrency: state.save.eggCurrency + 1 };
      persistSave(nextSave);
    }
    set({
      save: nextSave,
      dream: { ...state.dream, pickups: updatedPickups },
      eggsCollected: isCore ? state.eggsCollected + 1 : state.eggsCollected,
    });
    state.addItem(pickup.itemId, 1);
    const def = ITEM_CATALOG[pickup.itemId];
    state.pushToast(
      isCore ? `Picked up ${def.name} (+1 banked Dream Egg)` : `Picked up ${def.name}`,
      isCore ? 'discovery' : 'normal',
    );
  },

  openChest: (chestId) => {
    const state = get();
    if (!state.dream) return false;
    const chest = state.dream.chests.find((c) => c.id === chestId);
    if (!chest || chest.opened) return false;
    if (!state.hasItem(chest.requiredKey)) {
      const keyDef = ITEM_CATALOG[chest.requiredKey];
      state.pushToast(`Requires ${keyDef.name}.`, 'warning');
      return false;
    }
    state.consumeItem(chest.requiredKey, 1);
    const updatedChests = state.dream.chests.map((c) =>
      c.id === chestId ? { ...c, opened: true } : c,
    );
    set({ dream: { ...state.dream, chests: updatedChests } });
    state.addItem(chest.rewardItemId, 1);
    const reward = ITEM_CATALOG[chest.rewardItemId];
    state.pushToast(`Chest opened! Found ${reward.name}.`, 'discovery');
    return true;
  },

  feedMouth: (mouthId) => {
    const state = get();
    if (!state.dream) return false;
    const mouth = state.dream.mouths.find((m) => m.id === mouthId);
    if (!mouth || mouth.fed) return false;
    if (!state.consumeItem('egg', 1)) {
      state.pushToast('The Floor Mouth yawns hungrily. It wants a Dream Egg.', 'warning');
      return false;
    }

    const updatedMouths = state.dream.mouths.map((m) =>
      m.id === mouthId ? { ...m, fed: true } : m,
    );
    const nextFed = state.eggsFed + 1;
    const unlockExit = nextFed >= 3;

    const updatedDoors = unlockExit
      ? state.dream.doors.map((d) =>
          d.id === state.dream!.exitDoorId ? { ...d, unlocked: true } : d,
        )
      : state.dream.doors;

    const nextSave: PersistentSave = {
      ...state.save,
      totalEggsFed: state.save.totalEggsFed + 1,
    };
    persistSave(nextSave);

    set({
      save: nextSave,
      dream: { ...state.dream, mouths: updatedMouths, doors: updatedDoors },
      eggsFed: nextFed,
      exitUnlocked: unlockExit,
      cameraShake: 0.35,
    });

    if (unlockExit) {
      state.pushToast(
        'All 3 Floor Mouths are sated! The Wooden Exit Door has unlocked!',
        'discovery',
      );
    } else {
      state.pushToast(
        `Floor Mouth fed (${nextFed}/3). A distant latch echoes...`,
        'discovery',
      );
    }
    return true;
  },

  unlockDoor: (doorId) => {
    const state = get();
    if (!state.dream) return;
    const updatedDoors = state.dream.doors.map((d) =>
      d.id === doorId ? { ...d, unlocked: true } : d,
    );
    set({
      dream: { ...state.dream, doors: updatedDoors },
      activeSymbolDoorId: state.activeSymbolDoorId === doorId ? null : state.activeSymbolDoorId,
      phase: state.phase === 'symbol_puzzle' ? 'playing' : state.phase,
    });
  },

  openSymbolPuzzle: (doorId) => {
    set({ activeSymbolDoorId: doorId, phase: 'symbol_puzzle' });
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
  },

  discoverSymbol: (clueId, symbolIndex) => {
    const state = get();
    if (!state.dream) return;
    const updatedClues = state.dream.symbolClues.map((c) =>
      c.id === clueId ? { ...c, discovered: true } : c,
    );
    const nextDiscovered = state.discoveredSymbols.includes(symbolIndex)
      ? state.discoveredSymbols
      : [...state.discoveredSymbols, symbolIndex];
    set({
      dream: { ...state.dream, symbolClues: updatedClues },
      discoveredSymbols: nextDiscovered,
    });
    state.pushToast(`Symbol #${symbolIndex + 1} recorded (${nextDiscovered.length}/3 found).`, 'discovery');
  },

  cycleTvChannel: () => {
    const save = get().save;
    const nextSave: PersistentSave = {
      ...save,
      tvChannel: (save.tvChannel + 1) % 4,
    };
    persistSave(nextSave);
    set({ save: nextSave });
  },

  setMuted: (muted) => set({ muted }),
  setVolume: (volume) => set({ volume }),
  setMouseSensitivity: (mouseSensitivity) => set({ mouseSensitivity }),

  resetSave: () => {
    persistSave({ ...DEFAULT_SAVE });
    set({ save: { ...DEFAULT_SAVE } });
    get().pushToast('Saved progression reset.', 'normal');
  },
}));
