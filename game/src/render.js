// STARSPORE — rendering.
// One clear job: draw everything — the nebula field, the ship, the thorns,
// the HUD (score top, lives corner, wave number) and the title / pause /
// game-over screens. Nothing here changes game state.

import { VIEW, PALETTE, PLAYER, COMBO } from './config.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function glowDot(ctx, x, y, r, color, core = null) {
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r * 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = core || color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function createBackground(rng) {
  const stars = [];
  for (let i = 0; i < 130; i++) {
    stars.push({
      x: rng() * VIEW.w,
      y: rng() * VIEW.h,
      r: 0.6 + rng() * 1.8,
      tw: rng() * Math.PI * 2,
      sp: 0.5 + rng() * 1.5,
    });
  }
  const pollen = [];
  for (let i = 0; i < 46; i++) {
    pollen.push({
      x: rng() * VIEW.w,
      y: rng() * VIEW.h,
      r: 1.5 + rng() * 3,
      vx: (rng() - 0.5) * 12,
      vy: 6 + rng() * 14,
      hue: rng() < 0.5 ? '#5df2d6' : '#c77dff',
    });
  }
  const blobs = [];
  for (let i = 0; i < 7; i++) {
    blobs.push({
      x: rng() * VIEW.w,
      y: rng() * VIEW.h,
      r: 140 + rng() * 220,
      color: rng() < 0.5 ? PALETTE.nebulaA : PALETTE.nebulaB,
    });
  }
  return { stars, pollen, blobs };
}

export function drawBackground(ctx, bg, t, dt) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  g.addColorStop(0, PALETTE.bgDeep);
  g.addColorStop(1, PALETTE.bgMid);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  for (const b of bg.blobs) {
    const rg = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
    rg.addColorStop(0, b.color);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = rg;
    ctx.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
  }
  ctx.globalAlpha = 1;

  for (const s of bg.stars) {
    const a = 0.35 + 0.4 * Math.abs(Math.sin(t * s.sp + s.tw));
    ctx.globalAlpha = a;
    ctx.fillStyle = '#dfe6ff';
    ctx.fillRect(s.x, s.y, s.r, s.r);
  }
  ctx.globalAlpha = 1;

  for (const p of bg.pollen) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.y > VIEW.h + 6) { p.y = -6; p.x = Math.random() * VIEW.w; }
    if (p.x < -6) p.x = VIEW.w + 6;
    if (p.x > VIEW.w + 6) p.x = -6;
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = p.hue;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawShip(ctx, p, t) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  // Dash trail ghost.
  if (p.dashTimer > 0) {
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = PALETTE.player;
    ctx.beginPath();
    ctx.arc(-26, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  const flicker = p.invuln > 0 && Math.floor(t * 14) % 2 === 0;
  ctx.globalAlpha = flicker ? 0.35 : 1;
  // Spore-ship: a pointed seed pod with petal wings.
  ctx.fillStyle = PALETTE.player;
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.quadraticCurveTo(4, -13, -12, -9);
  ctx.quadraticCurveTo(-18, 0, -12, 9);
  ctx.quadraticCurveTo(4, 13, 22, 0);
  ctx.fill();
  ctx.fillStyle = '#2b8f7d';
  ctx.beginPath();
  ctx.moveTo(-6, -8);
  ctx.quadraticCurveTo(-20, -20, -26, -14);
  ctx.quadraticCurveTo(-16, -6, -6, -4);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-6, 8);
  ctx.quadraticCurveTo(-20, 20, -26, 14);
  ctx.quadraticCurveTo(-16, 6, -6, 4);
  ctx.fill();
  glowDot(ctx, 4, 0, 5, PALETTE.player, PALETTE.playerCore);
  ctx.restore();
  // Shield ring.
  if (p.shield > 0) {
    ctx.save();
    ctx.globalAlpha = 0.45 + 0.2 * Math.sin(t * 6);
    ctx.strokeStyle = PALETTE.shield;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius + 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawEnemy(ctx, e, t) {
  ctx.save();
  ctx.translate(e.x, e.y);
  const flash = e.flash > 0;
  if (e.type === 'mote') {
    // Spiky pink seed-ball.
    ctx.rotate(t * 0.8 + e.seed * 6);
    ctx.fillStyle = flash ? '#ffffff' : PALETTE.mote;
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(0, -e.radius - 7);
      ctx.lineTo(4, -e.radius + 3);
      ctx.lineTo(-4, -e.radius + 3);
      ctx.closePath();
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, 0, e.radius - 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3d0a1e';
    ctx.beginPath();
    ctx.arc(-5, -2, 3, 0, Math.PI * 2);
    ctx.arc(5, -2, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.type === 'darter') {
    ctx.rotate(e.angle);
    ctx.fillStyle = flash ? '#ffffff' : PALETTE.darter;
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(-12, -11);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, 11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath();
    ctx.arc(6, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    if (e.state === 'aim') {
      ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 12);
      ctx.strokeStyle = PALETTE.danger;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(22, 0);
      ctx.lineTo(120, 0);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  } else if (e.type === 'spinner') {
    ctx.rotate(e.angle);
    ctx.fillStyle = flash ? '#ffffff' : PALETTE.spinner;
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.ellipse(0, -e.radius - 2, 7, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, 0, e.radius - 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2a0a44';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.type === 'splitter') {
    ctx.rotate(e.angle);
    ctx.fillStyle = flash ? '#ffffff' : PALETTE.splitter;
    ctx.beginPath();
    ctx.moveTo(0, -e.radius);
    ctx.lineTo(e.radius * 0.9, 0);
    ctx.lineTo(0, e.radius);
    ctx.lineTo(-e.radius * 0.9, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#7a1020';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-e.radius * 0.55, 0);
    ctx.lineTo(e.radius * 0.55, 0);
    ctx.stroke();
    ctx.fillStyle = '#ffd9d9';
    ctx.beginPath();
    ctx.arc(-7, -4, 3.5, 0, Math.PI * 2);
    ctx.arc(7, -4, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.type === 'boss') {
    // Thornmother: a huge blooming thorn-rose.
    ctx.rotate(Math.sin(t * 0.7) * 0.15);
    ctx.fillStyle = flash ? '#ffffff' : PALETTE.boss;
    for (let i = 0; i < 12; i++) {
      ctx.rotate(Math.PI / 6);
      ctx.beginPath();
      ctx.ellipse(0, -e.radius - 6, 16, 30, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, 0, e.radius - 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4d0218';
    ctx.beginPath();
    ctx.arc(-18, -8, 8, 0, Math.PI * 2);
    ctx.arc(18, -8, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe66d';
    ctx.beginPath();
    ctx.arc(-18, -8, 3.5, 0, Math.PI * 2);
    ctx.arc(18, -8, 3.5, 0, Math.PI * 2);
    ctx.fill();
    // Boss health bar under the sprite.
    const bw = 130;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, -bw / 2, e.radius + 14, bw, 9, 4);
    ctx.fill();
    ctx.fillStyle = PALETTE.boss;
    roundRect(ctx, -bw / 2, e.radius + 14, bw * Math.max(0, e.hp / e.maxHp), 9, 4);
    ctx.fill();
  }
  ctx.restore();
}

function drawPickup(ctx, p, t) {
  const bob = Math.sin(t * 4 + p.bob) * 3;
  if (p.type === 'spore') {
    glowDot(ctx, p.x, p.y + bob, 7, PALETTE.spore, PALETTE.sporeCore);
  } else if (p.type === 'shield') {
    ctx.save();
    ctx.translate(p.x, p.y + bob);
    ctx.strokeStyle = PALETTE.shield;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.shield;
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('S', 0, 1);
    ctx.restore();
  } else if (p.type === 'rapid') {
    ctx.save();
    ctx.translate(p.x, p.y + bob);
    ctx.fillStyle = PALETTE.rapid;
    ctx.beginPath();
    ctx.moveTo(2, -12);
    ctx.lineTo(-6, 1);
    ctx.lineTo(0, 1);
    ctx.lineTo(-2, 12);
    ctx.lineTo(7, -2);
    ctx.lineTo(1, -2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (p.type === 'heart') {
    ctx.save();
    ctx.translate(p.x, p.y + bob);
    ctx.fillStyle = PALETTE.heart;
    ctx.beginPath();
    ctx.moveTo(0, 9);
    ctx.bezierCurveTo(-13, -2, -8, -12, 0, -5);
    ctx.bezierCurveTo(8, -12, 13, -2, 0, 9);
    ctx.fill();
    ctx.restore();
  }
}

export function drawWorld(ctx, s, t, dt) {
  drawBackground(ctx, s.bg, t, dt);
  ctx.save();
  if (s.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
  }
  for (const p of s.pickups) drawPickup(ctx, p, t);
  for (const b of s.bullets) {
    glowDot(ctx, b.x, b.y, b.radius, PALETTE.bullet, '#fff7c2');
  }
  for (const th of s.thorns) {
    ctx.save();
    ctx.translate(th.x, th.y);
    ctx.rotate(Math.atan2(th.vy, th.vx));
    ctx.fillStyle = PALETTE.thorn;
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-6, -5);
    ctx.lineTo(-6, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  for (const e of s.enemies) drawEnemy(ctx, e, t);
  if (!s.player.dead) drawShip(ctx, s.player, t);
  for (const pt of s.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  for (const f of s.floaters) {
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

export function drawHud(ctx, s) {
  const p = s.player;
  // Score, top centre.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(String(s.score).padStart(6, '0'), VIEW.w / 2, 44);
  ctx.font = '12px sans-serif';
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('SCORE', VIEW.w / 2, 62);
  // Combo meter under the score.
  if (s.combo.count > 1) {
    const mult = (1 + (s.combo.count - 1) * COMBO.step).toFixed(2).replace(/\.?0+$/, '');
    ctx.font = 'bold 18px sans-serif';
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`COMBO x${mult}`, VIEW.w / 2, 88);
    ctx.fillStyle = 'rgba(255,209,102,0.35)';
    ctx.fillRect(VIEW.w / 2 - 60, 96, 120 * (s.combo.timer / COMBO.window), 4);
  }
  // Lives, top-left corner as hearts.
  ctx.textAlign = 'left';
  for (let i = 0; i < PLAYER.maxLives; i++) {
    const x = 30 + i * 30;
    const y = 32;
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = i < p.lives ? 1 : 0.22;
    ctx.fillStyle = PALETTE.heart;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.bezierCurveTo(-12, -2, -7, -11, 0, -4);
    ctx.bezierCurveTo(7, -11, 12, -2, 0, 8);
    ctx.fill();
    ctx.restore();
  }
  ctx.font = '12px sans-serif';
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('LIVES', 24, 58);
  // Wave, top-right corner.
  ctx.textAlign = 'right';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(`WAVE ${s.director.wave}`, VIEW.w - 24, 42);
  ctx.font = '12px sans-serif';
  ctx.fillStyle = PALETTE.dim;
  const left = s.enemies.length + s.director.queue.length;
  ctx.fillText(left > 0 ? `${left} THORNS LEFT` : 'FIELD CLEAR', VIEW.w - 24, 60);
  // Dash cooldown + active timers, bottom-left.
  const dashFrac = 1 - Math.max(0, p.dashCooldown) / PLAYER.dashCooldown;
  ctx.textAlign = 'left';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('DASH [SPACE]', 24, VIEW.h - 44);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  roundRect(ctx, 24, VIEW.h - 36, 120, 8, 4);
  ctx.fill();
  ctx.fillStyle = dashFrac >= 1 ? PALETTE.player : '#2b8f7d';
  roundRect(ctx, 24, VIEW.h - 36, 120 * dashFrac, 8, 4);
  ctx.fill();
  if (p.shield > 0 || p.rapid > 0) {
    ctx.font = 'bold 12px sans-serif';
    ctx.fillStyle = PALETTE.shield;
    let line = '';
    if (p.shield > 0) line += `SHIELD ${Math.ceil(p.shield)}s  `;
    if (p.rapid > 0) line += `RAPID ${Math.ceil(p.rapid)}s`;
    ctx.fillText(line, 24, VIEW.h - 56);
  }
  // Best score, bottom-right.
  ctx.textAlign = 'right';
  ctx.font = '12px sans-serif';
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText(`BEST ${String(s.best).padStart(6, '0')}`, VIEW.w - 24, VIEW.h - 24);
  // Wave banner.
  if (s.director.bannerTimer > 0) {
    const a = Math.min(1, s.director.bannerTimer);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(s.director.banner, VIEW.w / 2, VIEW.h / 2 - 40);
    ctx.font = '15px sans-serif';
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText('Clear every thorn to advance', VIEW.w / 2, VIEW.h / 2 - 8);
    ctx.restore();
  }
  // Mute hint.
  ctx.textAlign = 'right';
  ctx.font = '11px sans-serif';
  ctx.fillStyle = 'rgba(157,148,199,0.6)';
  ctx.fillText(s.audio.muted ? 'MUTED [M]' : 'M SOUND · P PAUSE', VIEW.w - 24, VIEW.h - 44);
}

function panel(ctx, title, lines, accent) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,4,20,0.72)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText(title, VIEW.w / 2, 210);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '18px sans-serif';
  lines.forEach((line, i) => {
    ctx.fillText(line, VIEW.w / 2, 268 + i * 30);
  });
  ctx.restore();
}

export function drawTitle(ctx, s) {
  panel(ctx, 'STARSPORE', [
    'A tiny living ship. A garden full of thorns.',
    '',
    'WASD / ARROWS — drift     MOUSE — aim     HOLD CLICK — fire seeds',
    'SPACE — dash through danger (dash kills pay double)',
    'Chain kills to grow your combo. Survive the waves. Bloom.',
    '',
    'CLICK or press ENTER to play',
  ], PALETTE.player);
  // A little ship bobbing over the title, drawn by the same ship code.
  ctx.save();
  ctx.translate(VIEW.w / 2, 512 + Math.sin(s.time * 2) * 8);
  ctx.rotate(-Math.PI / 2 + Math.sin(s.time * 1.4) * 0.2);
  ctx.fillStyle = PALETTE.player;
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.quadraticCurveTo(4, -13, -12, -9);
  ctx.quadraticCurveTo(-18, 0, -12, 9);
  ctx.quadraticCurveTo(4, 13, 22, 0);
  ctx.fill();
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.font = '13px sans-serif';
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('Best score this garden: ' + String(s.best).padStart(6, '0'), VIEW.w / 2, 580);
}

export function drawPause(ctx) {
  panel(ctx, 'PAUSED', [
    'The garden waits.',
    '',
    'P or CLICK — keep playing',
  ], PALETTE.dim);
}

export function drawGameOver(ctx, s) {
  panel(ctx, 'THE GARDEN CLAIMS YOU', [
    `FINAL SCORE  ${String(s.score).padStart(6, '0')}`,
    `WAVE REACHED  ${s.director.wave}     BEST  ${String(s.best).padStart(6, '0')}`,
    '',
    s.score >= s.best && s.score > 0 ? 'A new best bloom.' : 'The spores remember. Try again.',
    '',
    'R or ENTER — bloom again',
  ], PALETTE.boss);
}
