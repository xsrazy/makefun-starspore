// STARSPORE — tuning constants and palette.
// One clear job: every number the game balances on lives here, so the
// rest of the code reads like rules instead of magic numbers.

export const VIEW = { w: 1280, h: 720 };

export const PALETTE = {
  bgDeep: '#0b0618',
  bgMid: '#170b2e',
  nebulaA: '#2b1155',
  nebulaB: '#0e2a4a',
  player: '#5df2d6',
  playerCore: '#eafffb',
  bullet: '#ffe66d',
  spore: '#a6ff6e',
  sporeCore: '#eaffd2',
  mote: '#ff5d8f',
  darter: '#ff9f43',
  spinner: '#c77dff',
  splitter: '#ff6b6b',
  boss: '#ff2e63',
  thorn: '#ff8fab',
  heart: '#ff5d8f',
  shield: '#6ec6ff',
  rapid: '#ffd166',
  text: '#f4f1ff',
  dim: '#9d94c7',
  danger: '#ff4757',
};

export const PLAYER = {
  radius: 16,
  accel: 2600,
  maxSpeed: 340,
  drag: 0.86, // per-frame velocity retention at 60fps, scaled by dt
  fireInterval: 0.16,
  rapidInterval: 0.085,
  bulletSpeed: 640,
  bulletRadius: 5,
  bulletDamage: 1,
  dashSpeed: 900,
  dashTime: 0.16,
  dashCooldown: 1.4,
  dashIframes: 0.35,
  maxLives: 5,
  startLives: 3,
  invulnAfterHit: 1.6,
};

export const COMBO = {
  window: 2.5, // seconds a kill chain stays alive
  step: 0.25, // multiplier added per chained kill
  cap: 5,
};

export const ENEMIES = {
  mote: { radius: 18, hp: 1, speed: 70, score: 50, touch: 1 },
  darter: { radius: 15, hp: 1, speed: 90, lungeSpeed: 520, score: 100, touch: 1 },
  spinner: { radius: 20, hp: 3, speed: 55, score: 150, touch: 1 },
  splitter: { radius: 24, hp: 2, speed: 60, score: 120, touch: 1 },
  boss: { radius: 64, hp: 90, speed: 42, score: 2000, touch: 2 },
};

export const WAVES = {
  bossEvery: 5,
  clearBonus: 250,
  betweenDelay: 2.2, // seconds of breather banner between waves
  spawnInterval: 0.9, // base seconds between spawns, shrinks per wave
  minSpawnInterval: 0.28,
};

export const PICKUPS = {
  sporeScore: 25,
  sporeChance: 0.55, // chance a kill drops a spore cluster
  heartChance: 0.02, // rare extra life, waves 3+
  shieldTime: 8,
  rapidTime: 8,
};

export const WORLD = {
  starCount: 130,
  pollenCount: 46,
  shakeDecay: 26,
  maxShake: 14,
};
