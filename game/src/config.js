// STARFORGE — tuning numbers and colours, in one place.
// The playfield is a fixed 1280x720 logical screen; the canvas is drawn at
// that size and the page scales it to the window. No rule below depends on
// the window size, so a screenshot at 1280x720 is the game at full size.

export const VIEW = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A band across the top of the screen kept clear of sprites for the HUD.
 *  Tall enough that the score number and the combo line below it both clear
 *  the divider with room to spare. */
export const HUD_HEIGHT = 108;

export const PLAYER = {
  /** Drawn ship width in pixels — big on purpose, so the ship reads at a glance. */
  width: 66,
  height: 58,
  radius: 24,
  speed: 420,
  fireCooldown: 0.21,
  rapidCooldown: 0.10,
  bulletSpeed: 760,
  invulnerable: 2.0,
  /** How long a power-up lasts once grabbed, in seconds. */
  powerTime: 9,
};

export const ENEMIES = {
  drone: { radius: 26, hp: 1, speed: 78, score: 50, color: '#ff5a5a', glow: '#ff2e63' },
  weaver: { radius: 24, hp: 2, speed: 105, score: 100, color: '#ff7ae0', glow: '#e0218a' },
  asteroid: { radius: 34, hp: 3, speed: 52, score: 75, color: '#c9a06a', glow: '#8a6b48' },
};

export const WAVES = {
  /** Enemies in wave n: base + per-wave, capped so a wave stays finishable. */
  base: 8,
  perWave: 4,
  cap: 34,
  /** Seconds between spawns at wave 1, shrinking each wave to a floor. */
  spawnStart: 1.15,
  spawnStep: 0.07,
  spawnFloor: 0.42,
  /** Seconds the "WAVE CLEARED" banner holds before the next wave starts. */
  bannerSeconds: 2.4,
};

export const COMBO = {
  /** Seconds a kill keeps the combo alive; a hit or a timeout resets it. */
  window: 2.6,
  max: 8,
};

export const SCORE = {
  waveClear: 100,
  powerup: 25,
};

export const POWERUPS = {
  /** A kill drops a power-up this often. */
  dropChance: 0.20,
  fallSpeed: 95,
  magnetRange: 130,
  kinds: ['spread', 'rapid', 'shield'],
};

export const PALETTE = {
  space: '#05060f',
  spaceDeep: '#0a0d24',
  nebulaViolet: 'rgba(124, 58, 237, 0.20)',
  nebulaTeal: 'rgba(45, 212, 191, 0.14)',
  nebulaRose: 'rgba(244, 63, 94, 0.12)',
  star: '#e8f1ff',
  starDim: '#8fa3c8',
  playerHull: '#7df9ff',
  playerHullDark: '#0e7490',
  playerAccent: '#facc15',
  playerGlow: '#22d3ee',
  bullet: '#a5f3fc',
  bulletCore: '#ffffff',
  enemyBullet: '#fb7185',
  hudPanel: 'rgba(5, 8, 20, 0.72)',
  hudEdge: 'rgba(125, 249, 255, 0.35)',
  text: '#f2f7ff',
  textDim: '#9fb3d9',
  gold: '#facc15',
  danger: '#ff2e63',
  shield: '#38bdf8',
  spread: '#f472b6',
  rapid: '#a3e635',
};

export const FONT = '"Arial Black", "Segoe UI", system-ui, sans-serif';
export const FONT_BODY = '"Segoe UI", system-ui, sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'starforge.best-score';
