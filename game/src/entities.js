// STARSPORE — entities.
// One clear job: everything that lives, flies, bursts or floats in the
// field — the player ship, shots, thorn enemies, pickups, particles and
// floating score text — and how each one updates.

import { PLAYER, ENEMIES, COMBO, PICKUPS, PALETTE } from './config.js';
import { edgePoint, ringPoint, chance, pick } from './random.js';

export function makePlayer(x, y) {
  return {
    kind: 'player',
    x, y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2,
    radius: PLAYER.radius,
    lives: PLAYER.startLives,
    fireTimer: 0,
    dashTimer: 0,
    dashCooldown: 0,
    dashX: 0, dashY: 1,
    invuln: 0,
    shield: 0,
    rapid: 0,
    dead: false,
    trail: [],
  };
}

export function makeBullet(x, y, angle, speed = PLAYER.bulletSpeed) {
  return {
    kind: 'bullet',
    x, y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius: PLAYER.bulletRadius,
    damage: PLAYER.bulletDamage,
    life: 1.1,
    dead: false,
  };
}

export function makeThorn(x, y, angle, speed = 230) {
  return {
    kind: 'thorn',
    x, y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius: 6,
    life: 3.2,
    dead: false,
  };
}

export function makeEnemy(type, x, y, rng) {
  const def = ENEMIES[type];
  const e = {
    kind: 'enemy',
    type,
    x, y,
    vx: 0, vy: 0,
    radius: def.radius,
    hp: def.hp,
    maxHp: def.hp,
    speed: def.speed * (0.9 + rng() * 0.2),
    score: def.score,
    touch: def.touch,
    angle: rng() * Math.PI * 2,
    spin: (rng() - 0.5) * 2,
    state: 'aim', // darter: aim → lunge → aim; other types ignore it
    stateTimer: range2(rng, 0.6, 1.6),
    fireTimer: range2(rng, 1.2, 2.4),
    flash: 0,
    seed: rng(),
    dead: false,
  };
  if (type === 'boss') {
    e.hp = def.hp;
    e.maxHp = def.hp;
    e.burstTimer = 2.2;
    e.spawnTimer = 3.5;
  }
  return e;
}

function range2(rng, min, max) {
  return min + rng() * (max - min);
}

export function makePickup(type, x, y) {
  return {
    kind: 'pickup',
    type, // 'spore' | 'shield' | 'rapid' | 'heart'
    x, y,
    vx: (Math.random() - 0.5) * 30,
    vy: (Math.random() - 0.5) * 30,
    radius: type === 'spore' ? 9 : 13,
    life: 9,
    bob: Math.random() * Math.PI * 2,
    dead: false,
  };
}

export function makeParticle(x, y, color, speed, life, size) {
  const a = Math.random() * Math.PI * 2;
  return {
    kind: 'particle',
    x, y,
    vx: Math.cos(a) * speed,
    vy: Math.sin(a) * speed,
    color,
    life,
    maxLife: life,
    size,
    dead: false,
  };
}

export function burst(parts, x, y, color, n, speed = 260) {
  for (let i = 0; i < n; i++) {
    parts.push(makeParticle(x, y, color, speed * (0.3 + Math.random() * 0.7), 0.4 + Math.random() * 0.5, 2 + Math.random() * 3));
  }
}

export function makeFloater(x, y, text, color) {
  return { kind: 'floater', x, y, text, color, life: 0.9, maxLife: 0.9, dead: false };
}

// --- enemy behaviour -------------------------------------------------------

export function updateEnemy(e, dt, player, thorns, rng) {
  const dx = player.x - e.x;
  const dy = player.y - e.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = dx / dist;
  const ny = dy / dist;
  e.flash = Math.max(0, e.flash - dt);

  if (e.type === 'mote') {
    // Slow drift toward the player with a lazy wobble.
    const wob = Math.sin((e.seed * 10 + performance.now() / 700)) * 0.4;
    e.vx += (nx * e.speed + -ny * wob * 40 - e.vx) * dt * 2;
    e.vy += (ny * e.speed + nx * wob * 40 - e.vy) * dt * 2;
  } else if (e.type === 'darter') {
    e.stateTimer -= dt;
    if (e.state === 'aim' && e.stateTimer <= 0) {
      e.state = 'lunge';
      e.stateTimer = 0.55;
      e.vx = nx * ENEMIES.darter.lungeSpeed;
      e.vy = ny * ENEMIES.darter.lungeSpeed;
    } else if (e.state === 'lunge' && e.stateTimer <= 0) {
      e.state = 'aim';
      e.stateTimer = range2(rng, 0.7, 1.3);
      e.vx *= 0.1;
      e.vy *= 0.1;
    } else if (e.state === 'aim') {
      e.vx += (nx * e.speed - e.vx) * dt * 3;
      e.vy += (ny * e.speed - e.vy) * dt * 3;
    }
    e.angle = Math.atan2(e.vy, e.vx);
  } else if (e.type === 'spinner') {
    // Orbits at mid range, fires thorn shots in 3-round bursts.
    const orbit = 230;
    const tangX = -ny;
    const tangY = nx;
    const radial = dist > orbit ? 1 : -0.6;
    e.vx += (tangX * e.speed + nx * radial * 60 - e.vx) * dt * 2;
    e.vy += (tangY * e.speed + ny * radial * 60 - e.vy) * dt * 2;
    e.angle += e.spin * dt * 2;
    e.fireTimer -= dt;
    if (e.fireTimer <= 0 && dist < 560) {
      e.fireTimer = range2(rng, 1.6, 2.4);
      const base = Math.atan2(dy, dx);
      for (let i = -1; i <= 1; i++) thorns.push(makeThorn(e.x, e.y, base + i * 0.16));
    }
  } else if (e.type === 'splitter') {
    e.vx += (nx * e.speed - e.vx) * dt * 2;
    e.vy += (ny * e.speed - e.vy) * dt * 2;
    e.angle += e.spin * dt;
  } else if (e.type === 'boss') {
    // Thornmother: slow advance, radial thorn rings + mote spawns.
    e.vx += (nx * e.speed - e.vx) * dt * 1.2;
    e.vy += (ny * e.speed - e.vy) * dt * 1.2;
    e.burstTimer -= dt;
    if (e.burstTimer <= 0) {
      e.burstTimer = 2.6;
      const n = 10;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + e.seed;
        thorns.push(makeThorn(e.x, e.y, a, 190));
      }
    }
    e.spawnTimer -= dt;
    if (e.spawnTimer <= 0) {
      e.spawnTimer = 4.5;
      const p = ringPoint(rng, e.x, e.y, 90, 130, 1280, 720);
      return makeEnemy('mote', p.x, p.y, rng);
    }
  }

  e.x += e.vx * dt;
  e.y += e.vy * dt;
  return null;
}

// Splitting: a splitter bursts into two motes on death.
export function splitOffspring(e, rng) {
  if (e.type !== 'splitter') return [];
  const out = [];
  for (let i = 0; i < 2; i++) {
    const m = makeEnemy('mote', e.x + (i === 0 ? -14 : 14), e.y, rng);
    m.vx = (i === 0 ? -1 : 1) * 120;
    out.push(m);
  }
  return out;
}

// What a kill drops, by the pickup table.
export function rollDrop(e, wave, rng) {
  if (chance(rng, PICKUPS.sporeChance)) return makePickup('spore', e.x, e.y);
  const roll = rng();
  if (wave >= 3 && roll < PICKUPS.heartChance && e.type !== 'mote') return makePickup('heart', e.x, e.y);
  if (roll < 0.06) return makePickup(pick(rng, ['shield', 'rapid']), e.x, e.y);
  return null;
}

export function spawnForWave(wave, rng, w, h) {
  // Composition: wave 1 is gentle, every wave adds weight and variety.
  const table = [];
  const add = (type, n) => { for (let i = 0; i < n; i++) table.push(type); };
  add('mote', 4 + wave * 2);
  if (wave >= 2) add('darter', 1 + Math.floor(wave / 2));
  if (wave >= 3) add('spinner', 1 + Math.floor(wave / 3));
  if (wave >= 4) add('splitter', Math.floor(wave / 2));
  if (wave % 5 === 0) add('boss', 1);
  return table.map((type) => {
    const p = edgePoint(rng, w, h);
    return makeEnemy(type, p.x, p.y, rng);
  });
}

export { PALETTE };
