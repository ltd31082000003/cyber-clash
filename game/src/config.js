// Game configuration, physics constants, and fighter attributes
export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;
export const GROUND_Y = 580;

export const PHYSICS = {
  GRAVITY: 0.85,
  WALK_SPEED: 4.8,
  DASH_SPEED: 11.0,
  JUMP_IMPULSE: -18.5,
  FRICTION: 0.82,
  HITSTOP_LIGHT: 4,
  HITSTOP_HEAVY: 9,
  HITSTOP_SUPER: 16,
};

export const MATCH = {
  ROUND_TIME: 99,
  MAX_ROUNDS: 3,
  ROUNDS_TO_WIN: 2,
  START_HEALTH: 1000,
  MAX_SUPER: 100,
};

export const FIGHTER_IDS = {
  KAI: 'kai',
  VOLT: 'volt',
};

export const FIGHTER_PROFILES = {
  [FIGHTER_IDS.KAI]: {
    name: 'KAI',
    title: 'CYBER-RONIN',
    themeColor: '#ff2a55',
    accentColor: '#ffe600',
    glowColor: 'rgba(255, 42, 85, 0.6)',
    width: 70,
    height: 120,
    weapon: 'NEON KATANA',
  },
  [FIGHTER_IDS.VOLT]: {
    name: 'VOLT',
    title: 'THUNDER-BRAWLER',
    themeColor: '#00d2ff',
    accentColor: '#3a7bd5',
    glowColor: 'rgba(0, 210, 255, 0.6)',
    width: 80,
    height: 125,
    weapon: 'ARC GAUNTLETS',
  },
};
