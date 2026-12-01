// STARSPORE — main loop and game state.
// One clear job: own the state machine (title → play → pause → over),
// run the fixed-step update, resolve collisions and scoring, and wire
// input, audio, waves and rendering together.

import { VIEW, PLAYER, COMBO, WAVES, PICKUPS, PALETTE } from './config.js';
import { makeRng } from './random.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createDirector } from './waves.js';
import {
  makePlayer, makeBullet, makeEnemy, makePickup,
  burst, makeFloater, updateEnemy, splitOffspring, rollDrop,
} from './entities.js';
import { createBackground, drawWorld, drawHud, drawTitle, drawPause, drawGameOver } from './render.js';
import { parseShot, applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function fitCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = VIEW.w * dpr;
  canvas.height = VIEW.h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

const input = createInput(canvas);
const audio = createAudio();
const rng = makeRng((Date.now() % 2147483647) || 7);

function freshState() {
  return {
    mode: 'title', // 'title' | 'play' | 'pause' | 'over'
    time: 0,
    rng,
    bg: createBackground(makeRng(1234)),
    player: makePlayer(VIEW.w / 2, VIEW.h / 2),
    bullets: [],
    thorns: [],
    enemies: [],
    pickups: [],
    particles: [],
    floaters: [],
    director: createDirector(rng),
    score: 0,
    best: loadBest(),
    combo: { count: 0, timer: 0 },
    shake: 0,
    audio,
    flashRed: 0,
    overTimer: 0,
  };
}

let s = freshState();

function loadBest() {
  try {
    return Number(window.localStorage.getItem('starspore-best') || 0) || 0;
  } catch {
    return 0;
  }
}

function saveBest() {
  try {
    window.localStorage.setItem('starspore-best', String(s.best));
  } catch {
    // Storage may be unavailable (private mode, hosted sandbox): best
    // score simply does not persist. The game plays on regardless.
  }
}

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function startGame() {
  const keepBest = s.best;
  s = freshState();
  s.best = keepBest;
  s.mode = 'play';
  s.director.startWave(1);
  audio.unlock();
  audio.startMusic();
  audio.waveHorn();
  announce('Wave 1. Score zero. Three lives.');
}

function addScore(base, x, y, label) {
  const mult = 1 + Math.max(0, s.combo.count - 1) * COMBO.step;
  const pts = Math.round(base * mult);
  s.score += pts;
  s.floaters.push(makeFloater(x, y, `+${pts}${label ? ' ' + label : ''}`, '#ffd166'));
}

function registerKill(e, risky) {
  s.combo.count += 1;
  s.combo.timer = COMBO.window;
  const base = risky ? e.score * 2 : e.score;
  addScore(base, e.x, e.y - 20, risky ? 'RISK!' : '');
  burst(s.particles, e.x, e.y, enemyColor(e.type), 16, 300);
  s.shake = Math.min(10, s.shake + 3);
  audio.pop(s.combo.count);
  const drop = rollDrop(e, s.director.wave, s.rng);
  if (drop) s.pickups.push(drop);
  for (const child of splitOffspring(e, s.rng)) s.enemies.push(child);
}

function enemyColor(type) {
  return {
    mote: PALETTE.mote,
    darter: PALETTE.darter,
    spinner: PALETTE.spinner,
    splitter: PALETTE.splitter,
    boss: PALETTE.boss,
  }[type] || PALETTE.mote;
}

function hurtPlayer(fromX, fromY) {
  const p = s.player;
  if (p.invuln > 0 || p.dashTimer > 0 || s.mode !== 'play') return;
  if (p.shield > 0) {
    p.shield = 0;
    p.invuln = 1.0;
    burst(s.particles, p.x, p.y, PALETTE.shield, 18, 280);
    audio.hurt();
    announce('Shield absorbed the hit.');
    return;
  }
  p.lives -= 1;
  p.invuln = PLAYER.invulnAfterHit;
  s.flashRed = 0.35;
  s.shake = 14;
  s.combo.count = 0;
  s.combo.timer = 0;
  burst(s.particles, p.x, p.y, PALETTE.player, 26, 340);
  audio.hurt();
  const dx = p.x - fromX;
  const dy = p.y - fromY;
  const d = Math.hypot(dx, dy) || 1;
  p.vx += (dx / d) * 420;
  p.vy += (dy / d) * 420;
  if (p.lives <= 0) {
    p.dead = true;
    s.mode = 'over';
    s.overTimer = 0;
    s.best = Math.max(s.best, s.score);
    saveBest();
    burst(s.particles, p.x, p.y, PALETTE.player, 46, 420);
    burst(s.particles, p.x, p.y, PALETTE.mote, 26, 320);
    audio.gameOver();
    announce(`Game over. Final score ${s.score}. Wave ${s.director.wave}. Press R to play again.`);
  } else {
    announce(`Hit! ${p.lives} ${p.lives === 1 ? 'life' : 'lives'} left.`);
  }
}

function updatePlayer(dt) {
  const p = s.player;
  if (p.dead) return;
  const mv = input.moveVector();
  p.vx += mv.x * PLAYER.accel * dt;
  p.vy += mv.y * PLAYER.accel * dt;
  const drag = Math.pow(PLAYER.drag, dt * 60);
  p.vx *= drag;
  p.vy *= drag;
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > PLAYER.maxSpeed && p.dashTimer <= 0) {
    p.vx = (p.vx / sp) * PLAYER.maxSpeed;
    p.vy = (p.vy / sp) * PLAYER.maxSpeed;
  }
  // Dash: burst of speed, brief invulnerability, kills during it pay double.
  p.dashCooldown = Math.max(0, p.dashCooldown - dt);
  if (input.wasPressed('Space', 'ShiftLeft', 'ShiftRight') && p.dashCooldown <= 0 && (mv.x !== 0 || mv.y !== 0)) {
    p.dashTimer = PLAYER.dashTime;
    p.dashCooldown = PLAYER.dashCooldown;
    p.dashX = mv.x;
    p.dashY = mv.y;
    p.invuln = Math.max(p.invuln, PLAYER.dashIframes);
    audio.dash();
    burst(s.particles, p.x, p.y, PALETTE.player, 10, 200);
  }
  if (p.dashTimer > 0) {
    p.dashTimer -= dt;
    p.vx = p.dashX * PLAYER.dashSpeed;
    p.vy = p.dashY * PLAYER.dashSpeed;
  }
  p.x = Math.min(Math.max(p.x + p.vx * dt, PLAYER.radius), VIEW.w - PLAYER.radius);
  p.y = Math.min(Math.max(p.y + p.vy * dt, PLAYER.radius), VIEW.h - PLAYER.radius);
  // Aim at the mouse; trail for the dash ghost.
  p.angle = Math.atan2(input.mouse.y - p.y, input.mouse.x - p.x);
  p.trail.unshift({ x: p.x, y: p.y });
  if (p.trail.length > 8) p.trail.pop();
  p.invuln = Math.max(0, p.invuln - dt);
  p.shield = Math.max(0, p.shield - dt);
  p.rapid = Math.max(0, p.rapid - dt);
  // Fire while the mouse is held.
  p.fireTimer -= dt;
  if (input.mouse.down && p.fireTimer <= 0) {
    p.fireTimer = p.rapid > 0 ? PLAYER.rapidInterval : PLAYER.fireInterval;
    const spread = 0.05;
    s.bullets.push(makeBullet(p.x + Math.cos(p.angle) * 22, p.y + Math.sin(p.angle) * 22, p.angle + (Math.random() - 0.5) * spread));
    audio.shoot();
  }
}

function updateBullets(dt) {
  for (const b of s.bullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.x < -20 || b.x > VIEW.w + 20 || b.y < -20 || b.y > VIEW.h + 20) b.life = 0;
    if (b.life <= 0) b.dead = true;
  }
  s.bullets = s.bullets.filter((b) => !b.dead);
  for (const t of s.thorns) {
    t.x += t.vx * dt;
    t.y += t.vy * dt;
    t.life -= dt;
    if (t.x < -20 || t.x > VIEW.w + 20 || t.y < -20 || t.y > VIEW.h + 20) t.life = 0;
    if (t.life <= 0) t.dead = true;
  }
  s.thorns = s.thorns.filter((t) => !t.dead);
}

function updateEnemies(dt) {
  for (const e of s.enemies) {
    const spawn = updateEnemy(e, dt, s.player, s.thorns, s.rng);
    if (spawn) s.enemies.push(spawn);
  }
  s.enemies = s.enemies.filter((e) => !e.dead);
}

function updatePickups(dt) {
  for (const p of s.pickups) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) p.dead = true;
  }
  s.pickups = s.pickups.filter((p) => !p.dead);
}

function updateParticles(dt) {
  for (const p of s.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96;
    p.vy *= 0.96;
    p.life -= dt;
    if (p.life <= 0) p.dead = true;
  }
  s.particles = s.particles.filter((p) => !p.dead);
  for (const f of s.floaters) {
    f.y -= 34 * dt;
    f.life -= dt;
    if (f.life <= 0) f.dead = true;
  }
  s.floaters = s.floaters.filter((f) => !f.dead);
}

function collide() {
  const p = s.player;
  // Bullets vs enemies.
  for (const b of s.bullets) {
    if (b.dead) continue;
    for (const e of s.enemies) {
      if (e.dead) continue;
      const dx = b.x - e.x;
      const dy = b.y - e.y;
      const rr = b.radius + e.radius;
      if (dx * dx + dy * dy < rr * rr) {
        b.dead = true;
        e.hp -= b.damage;
        e.flash = 0.12;
        burst(s.particles, b.x, b.y, '#ffe66d', 4, 160);
        if (e.hp <= 0) {
          e.dead = true;
          registerKill(e, p.dashTimer > 0);
        }
        break;
      }
    }
  }
  if (p.dead) return;
  // Enemies vs player.
  for (const e of s.enemies) {
    if (e.dead) continue;
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const rr = p.radius + e.radius - 4;
    if (dx * dx + dy * dy < rr * rr) {
      if (p.dashTimer > 0) {
        // Dashing through an enemy destroys it: the risk pays double.
        e.hp = 0;
        e.dead = true;
        registerKill(e, true);
      } else {
        hurtPlayer(e.x, e.y);
      }
    }
  }
  // Thorns vs player.
  for (const t of s.thorns) {
    if (t.dead) continue;
    const dx = p.x - t.x;
    const dy = p.y - t.y;
    const rr = p.radius + t.radius - 2;
    if (dx * dx + dy * dy < rr * rr) {
      t.dead = true;
      hurtPlayer(t.x, t.y);
    }
  }
  // Pickups vs player (magnet within 90px).
  for (const pk of s.pickups) {
    if (pk.dead) continue;
    const dx = p.x - pk.x;
    const dy = p.y - pk.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < 110) {
      pk.x += (dx / d) * 260 * (1 - d / 140) * 0.016;
      pk.y += (dy / d) * 260 * (1 - d / 140) * 0.016;
    }
    if (d < p.radius + pk.radius + 4) {
      pk.dead = true;
      if (pk.type === 'spore') {
        s.combo.count += 1;
        s.combo.timer = COMBO.window;
        addScore(PICKUPS.sporeScore, pk.x, pk.y - 12);
        burst(s.particles, pk.x, pk.y, PALETTE.spore, 8, 180);
        audio.pickup();
      } else if (pk.type === 'shield') {
        p.shield = PICKUPS.shieldTime;
        s.floaters.push(makeFloater(pk.x, pk.y - 12, 'SHIELD!', PALETTE.shield));
        audio.pickup();
      } else if (pk.type === 'rapid') {
        p.rapid = PICKUPS.rapidTime;
        s.floaters.push(makeFloater(pk.x, pk.y - 12, 'RAPID FIRE!', PALETTE.rapid));
        audio.pickup();
      } else if (pk.type === 'heart') {
        p.lives = Math.min(PLAYER.maxLives, p.lives + 1);
        s.floaters.push(makeFloater(pk.x, pk.y - 12, '+1 LIFE', PALETTE.heart));
        audio.heart();
      }
    }
  }
}

function update(dt) {
  s.time += dt;
  s.shake = Math.max(0, s.shake - 26 * dt);
  s.flashRed = Math.max(0, s.flashRed - dt);
  s.combo.timer -= dt;
  if (s.combo.timer <= 0) s.combo.count = 0;

  if (s.mode === 'play') {
    updatePlayer(dt);
    updateBullets(dt);
    updateEnemies(dt);
    updatePickups(dt);
    collide();
    updateParticles(dt);
    // Wave flow: spawn, then clear, then breather, then next wave.
    const spawned = s.director.tick(dt, s.enemies.length);
    if (spawned) s.enemies.push(spawned);
    if (s.director.cleared(s.enemies.length)) {
      s.score += WAVES.clearBonus;
      s.floaters.push(makeFloater(VIEW.w / 2, VIEW.h / 2 - 80, `WAVE CLEAR +${WAVES.clearBonus}`, '#a6ff6e'));
      audio.waveHorn();
      // Start the next wave at once; its banner shows while the first
      // thorns trickle in, so the pace never stalls.
      s.director.startWave(s.director.wave + 1);
    }
  } else if (s.mode === 'over') {
    s.overTimer += dt;
    updateParticles(dt);
    updatePickups(dt);
  } else {
    // Title / pause: the garden still drifts behind the panel.
    updateParticles(dt);
  }
}

function render() {
  ctx.clearRect(0, 0, VIEW.w, VIEW.h);
  if (s.mode === 'title') {
    drawWorld(ctx, s, s.time, 0.016);
    drawTitle(ctx, s);
  } else if (s.mode === 'pause') {
    drawWorld(ctx, s, s.time, 0.016);
    drawHud(ctx, s);
    drawPause(ctx);
  } else if (s.mode === 'over') {
    drawWorld(ctx, s, s.time, 0.016);
    drawGameOver(ctx, s);
  } else {
    drawWorld(ctx, s, s.time, 0.016);
    drawHud(ctx, s);
  }
  if (s.flashRed > 0) {
    ctx.fillStyle = `rgba(255,40,60,${s.flashRed * 0.55})`;
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  }
}

// --- input routing per mode -----------------------------------------------

function handleModeKeys() {
  if (input.wasPressed('KeyM')) {
    const muted = audio.toggleMute();
    announce(muted ? 'Sound muted.' : 'Sound on.');
  }
  if (s.mode === 'title') {
    if (input.wasPressed('Enter', 'Space') || input.mousePressed()) startGame();
  } else if (s.mode === 'play') {
    if (input.wasPressed('KeyP', 'Escape')) {
      s.mode = 'pause';
      announce('Paused.');
    }
  } else if (s.mode === 'pause') {
    if (input.wasPressed('KeyP', 'Escape', 'Enter') || input.mousePressed()) {
      s.mode = 'play';
      announce('Resumed.');
    }
  } else if (s.mode === 'over') {
    if (s.overTimer > 0.6 && (input.wasPressed('KeyR', 'Enter', 'Space') || input.mousePressed())) startGame();
  }
  if (input.anyGesture) {
    audio.unlock();
    audio.startMusic();
  }
}

// --- boot ------------------------------------------------------------------

const shot = parseShot();
if (shot) {
  applyShot(s, shot);
  render();
} else {
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    handleModeKeys();
    update(dt);
    render();
    input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// Test hook for automated play-testing: read-only snapshot of live state.
window.__starspore = {
  state() {
    return {
      mode: s.mode,
      score: s.score,
      wave: s.director.wave,
      lives: s.player.lives,
      enemies: s.enemies.length,
      enemyPos: s.enemies.slice(0, 4).map((e) => ({ x: Math.round(e.x), y: Math.round(e.y), type: e.type, hp: e.hp })),
      bullets: s.bullets.length,
      player: { x: Math.round(s.player.x), y: Math.round(s.player.y), dead: s.player.dead },
      combo: s.combo.count,
    };
  },
};
