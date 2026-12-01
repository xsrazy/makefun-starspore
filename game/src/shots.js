// STARSPORE — screenshot staging.
// One clear job: read ?shot=start|play|surge|end (and ?seed=) and build
// the exact game state those screenshots show. Every state is produced
// by the game's own constructors and drawn by its own renderer — the
// shots are real renders of the game, not mock-ups.

import { VIEW, PALETTE } from './config.js';
import { makeRng, ringPoint } from './random.js';
import { makeEnemy, makePickup, makeParticle, burst, makeFloater } from './entities.js';

export function parseShot() {
  const q = new URLSearchParams(window.location.search);
  const shot = q.get('shot');
  if (!shot) return null;
  return {
    shot,
    seed: Number(q.get('seed') || 7),
  };
}

// Place the player mid-field, aimed at the nearest threat, firing.
function stagePlayer(s, x, y) {
  const p = s.player;
  p.x = x;
  p.y = y;
  p.vx = 120;
  p.vy = -40;
  p.angle = -0.5;
  p.dead = false;
  return p;
}

function scatterEnemies(s, rng, types) {
  const p = s.player;
  for (const type of types) {
    const pos = ringPoint(rng, p.x, p.y, 140, 320, VIEW.w, VIEW.h);
    const e = makeEnemy(type, pos.x, pos.y, rng);
    if (type === 'darter') e.state = 'aim';
    s.enemies.push(e);
  }
}

function scatterBullets(s, rng, n) {
  const p = s.player;
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2;
    const d = 120 + rng() * 260;
    s.bullets.push({
      kind: 'bullet',
      x: p.x + Math.cos(a) * d,
      y: p.y + Math.sin(a) * d,
      vx: Math.cos(a - 0.6) * 640,
      vy: Math.sin(a - 0.6) * 640,
      radius: 5,
      damage: 1,
      life: 1.1,
      dead: false,
    });
  }
}

function scatterSpores(s, rng, n) {
  const p = s.player;
  for (let i = 0; i < n; i++) {
    const pos = ringPoint(rng, p.x, p.y, 90, 300, VIEW.w, VIEW.h);
    s.pickups.push(makePickup('spore', pos.x, pos.y));
  }
}

export function applyShot(s, spec) {
  const rng = makeRng(spec.seed);
  s.rng = rng;
  s.mode = 'play';
  s.time = 12.5; // let the nebula settle into a lived-in look

  if (spec.shot === 'start') {
    s.mode = 'title';
    s.best = 24180;
    return;
  }

  if (spec.shot === 'play') {
    // Wave 3, mid-fight: score, lives and wave all visible on the HUD.
    s.director.wave = 3;
    s.score = 12450;
    s.combo.count = 6;
    s.combo.timer = 1.8;
    s.best = 24180;
    stagePlayer(s, 560, 380);
    scatterEnemies(s, rng, ['mote', 'mote', 'mote', 'darter', 'darter', 'spinner', 'spinner', 'splitter']);
    scatterBullets(s, rng, 8);
    scatterSpores(s, rng, 8);
    burst(s.particles, 760, 300, PALETTE.mote, 14, 300);
    s.floaters.push(makeFloater(760, 280, '+150', '#ffd166'));
    s.director.banner = '';
    s.director.bannerTimer = 0;
    return;
  }

  if (spec.shot === 'surge') {
    // Wave 5 boss fight: the Thornmother plus her thorn ring.
    s.director.wave = 5;
    s.director.bossActive = true;
    s.score = 19840;
    s.combo.count = 9;
    s.combo.timer = 2.1;
    s.player.shield = 5;
    s.best = 24180;
    stagePlayer(s, 420, 480);
    const boss = makeEnemy('boss', 880, 300, rng);
    boss.hp = 54;
    s.enemies.push(boss);
    scatterEnemies(s, rng, ['mote', 'darter', 'spinner', 'mote']);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.3;
      s.thorns.push({
        kind: 'thorn',
        x: boss.x + Math.cos(a) * 130,
        y: boss.y + Math.sin(a) * 130,
        vx: Math.cos(a) * 190,
        vy: Math.sin(a) * 190,
        radius: 6,
        life: 3.2,
        dead: false,
      });
    }
    scatterBullets(s, rng, 7);
    scatterSpores(s, rng, 4);
    burst(s.particles, 880, 300, PALETTE.boss, 18, 320);
    s.floaters.push(makeFloater(880, 200, 'THORNMOTHER', PALETTE.boss));
    // No centre banner here: it would cross the boss. The floater above
    // names her, and the HUD already shows WAVE 5.
    s.director.banner = '';
    s.director.bannerTimer = 0;
    return;
  }

  if (spec.shot === 'end') {
    // Game over: final score front and centre.
    s.director.wave = 6;
    s.score = 24180;
    s.best = 24180;
    s.player.lives = 0;
    s.player.dead = true;
    s.mode = 'over';
    burst(s.particles, 640, 360, PALETTE.player, 40, 380);
    burst(s.particles, 640, 360, PALETTE.mote, 24, 300);
    return;
  }
}
