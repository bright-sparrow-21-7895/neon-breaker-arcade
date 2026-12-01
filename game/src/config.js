/**
 * Neon Breaker — configuration module.
 *
 * Every tunable number for the game lives here: the playfield size, the
 * paddle and ball physics, the brick field, the scoring table and the
 * power-up catalogue. Nothing in this file touches the DOM or the canvas;
 * it only exports plain data so the other modules can stay small and
 * single-purpose.
 */

export const VIEW = {
  /** Logical canvas width in pixels. */
  width: 960,
  /** Logical canvas height in pixels. */
  height: 640,
  /** Height of the HUD strip pinned to the top of the screen. */
  hudHeight: 64,
};

export const PADDLE = {
  width: 112,
  wideWidth: 176,
  height: 14,
  /** Pixels per second the paddle travels under keyboard control. */
  speed: 640,
  /** How many seconds the wide-paddle power-up lasts. */
  wideDurationSeconds: 12,
  y: VIEW.height - 48,
};

export const BALL = {
  radius: 7,
  /** Launch speed of the ball on wave one. */
  baseSpeed: 380,
  /** Extra speed added per wave, so later waves feel faster. */
  speedPerWave: 26,
  /** Hard cap so the ball never outruns the paddle. */
  maxSpeed: 640,
};

export const BRICKS = {
  cols: 10,
  rows: 6,
  width: 82,
  height: 24,
  gapX: 8,
  gapY: 10,
  /** Top-left corner of the brick field. */
  offsetX: 24,
  offsetY: VIEW.hudHeight + 28,
};

/** Neon palette, one colour per brick row, top row first. */
export const ROW_COLORS = [
  '#ff2e88',
  '#ff7a1a',
  '#ffe600',
  '#2eff8f',
  '#00cfff',
  '#b26bff',
];

/** Points for breaking a brick in each row, top row first. */
export const ROW_POINTS = [90, 70, 60, 50, 40, 30];

/** How many hits a brick in each row survives, top row first. */
export const ROW_HIT_POINTS = [2, 1, 1, 1, 1, 2];

/** Chance (0-1) that a broken brick drops a power-up capsule. */
export const POWERUP_DROP_CHANCE = 0.22;

/** Power-up catalogue: key, label, colour and what it does. */
export const POWERUPS = {
  multi: { label: 'MULTI-BALL', color: '#2eff8f', letter: 'M' },
  wide: { label: 'WIDE PADDLE', color: '#00cfff', letter: 'W' },
  laser: { label: 'LASER', color: '#ff2e88', letter: 'L' },
  slow: { label: 'SLOW BALL', color: '#ffe600', letter: 'S' },
};

/** Laser bolts the paddle may fire while the laser power-up is armed. */
export const LASER = {
  shots: 12,
  speed: 780,
  width: 5,
  height: 16,
};

export const GAME = {
  startingLives: 3,
  /** Points for clearing a whole wave, before the wave multiplier. */
  waveClearBonus: 500,
  /** Points for a ball saved at the very edge of the paddle. */
  edgeSaveBonus: 25,
  /** Combo multiplier ceiling for consecutive brick hits. */
  maxCombo: 5,
  /** Seconds a combo stays alive without another brick hit. */
  comboWindowSeconds: 2.5,
};

/** Colours used by the renderer for the chrome around the playfield. */
export const THEME = {
  background: '#070312',
  grid: 'rgba(120, 80, 255, 0.10)',
  hudText: '#eaf6ff',
  hudDim: '#8fa8c8',
  title: '#ffffff',
  accent: '#ff2e88',
  accent2: '#00e5ff',
  danger: '#ff3b5c',
  /** Colour of the combo meter and the serve prompt. */
  combo: '#ffe600',
};
