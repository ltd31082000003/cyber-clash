// Game configuration, physics constants, arena bounds, and fighter metadata
export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;
export const GROUND_Y = 580;

export const ARENA = Object.freeze({
  LEFT: 40,
  RIGHT: 1240,
});

export const PHYSICS = Object.freeze({
  GRAVITY: 0.85,
  WALK_SPEED: 5.4,
  DASH_SPEED: 11.5,
  JUMP_IMPULSE: -17.0,
  FRICTION: 0.82,
  PARRY_WINDOW_FRAMES: 9,
  INPUT_BUFFER_FRAMES: 8,
  HITSTOP_LIGHT: 4,
  HITSTOP_HEAVY: 8,
  HITSTOP_SPECIAL: 10,
  HITSTOP_PARRY: 10,
  HITSTOP_SUPER: 16,
});

export const MATCH = Object.freeze({
  ROUND_TIME: 99,
  MAX_ROUNDS: 3,
  ROUNDS_TO_WIN: 2,
  START_HEALTH: 1000,
  MAX_SUPER: 100,
});

export const FIGHTER_IDS = Object.freeze({
  KAI: 'kai',
  VOLT: 'volt',
});
