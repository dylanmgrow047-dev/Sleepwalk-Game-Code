import type { EntityType } from './types';

export interface SleepwalkModConfig {
  entities: {
    /** How many monsters spawn per Dream I castle run (0 = peaceful exploration, default = 5, max = 6) */
    entityLimit: number;
    /** Seconds into the run before each monster wakes up */
    spawnDelaysSec: number[];
    /** Multiplier on monster movement speed (1.0 = normal, 0.5 = half speed, 1.5 = faster) */
    speedMultiplier: number;
    /** Which Dream I monster types are allowed to spawn */
    enabledTypes: EntityType[];
  };
  player: {
    /** Normal walking speed in meters/sec (default 4.5) */
    walkSpeed: number;
    /** Sprinting speed when holding Shift (default 7.2) */
    sprintSpeed: number;
    /** Crouching speed when holding C (default 2.4) */
    crouchSpeed: number;
    /** Jump launch speed (default 7.4) */
    jumpVelocity: number;
    /** Downward gravity acceleration (default 20) */
    gravity: number;
  };
  apartment: {
    /** If true, the hidden Dream Egg in the middle kitchen drawer appears on every visit (default false = first visit only) */
    alwaysShowKitchenDrawerEgg: boolean;
  };
}

export const DEFAULT_MOD_CONFIG: SleepwalkModConfig = {
  entities: {
    entityLimit: 5,
    spawnDelaysSec: [18, 45, 78, 95, 115, 135],
    speedMultiplier: 1.0,
    enabledTypes: [
      'eye_spider',
      'cloud_man',
      'stone_statue',
      'black_slug',
      'the_listener',
      'long_man',
    ],
  },
  player: {
    walkSpeed: 4.5,
    sprintSpeed: 7.2,
    crouchSpeed: 2.4,
    jumpVelocity: 7.4,
    gravity: 20,
  },
  apartment: {
    alwaysShowKitchenDrawerEgg: false,
  },
};

declare global {
  interface Window {
    __SLEEPWALK_MOD__?: {
      entities?: Partial<SleepwalkModConfig['entities']>;
      player?: Partial<SleepwalkModConfig['player']>;
      apartment?: Partial<SleepwalkModConfig['apartment']>;
    };
  }
}

export function getModConfig(): SleepwalkModConfig {
  const user = typeof window !== 'undefined' ? window.__SLEEPWALK_MOD__ : undefined;
  if (!user) return DEFAULT_MOD_CONFIG;
  return {
    entities: {
      ...DEFAULT_MOD_CONFIG.entities,
      ...(user.entities ?? {}),
    },
    player: {
      ...DEFAULT_MOD_CONFIG.player,
      ...(user.player ?? {}),
    },
    apartment: {
      ...DEFAULT_MOD_CONFIG.apartment,
      ...(user.apartment ?? {}),
    },
  };
}
