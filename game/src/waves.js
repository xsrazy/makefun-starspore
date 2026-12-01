// STARSPORE — wave director.
// One clear job: decide what spawns, when, and when a wave is won.
// The field asks for the next batch; the director answers.

import { WAVES, VIEW } from './config.js';
import { spawnForWave } from './entities.js';

export function createDirector(rng) {
  return {
    wave: 0,
    queue: [], // enemies waiting to enter
    spawnTimer: 0,
    betweenTimer: 0,
    banner: '', // text shown while the next wave brews
    bannerTimer: 0,
    bossActive: false,

    startWave(n) {
      this.wave = n;
      this.queue = spawnForWave(n, rng, VIEW.w, VIEW.h);
      this.spawnTimer = 0.4;
      this.bossActive = this.queue.some((e) => e.type === 'boss');
      this.banner = n % WAVES.bossEvery === 0
        ? `WAVE ${n} — THE THORNMOTHER BLOOMS`
        : `WAVE ${n}`;
      this.bannerTimer = 2.0;
    },

    // Seconds between spawns: faster every wave, never frantic.
    interval() {
      return Math.max(
        WAVES.minSpawnInterval,
        WAVES.spawnInterval - this.wave * 0.05,
      );
    },

    // Pull the next enemy off the queue when its moment comes.
    // Returns the enemy to place, or null.
    tick(dt, aliveCount) {
      this.bannerTimer = Math.max(0, this.bannerTimer - dt);
      if (this.queue.length === 0) return null;
      // Keep the field readable: never flood while many are alive.
      if (aliveCount >= 14) return null;
      this.spawnTimer -= dt;
      if (this.spawnTimer > 0) return null;
      this.spawnTimer = this.interval();
      return this.queue.shift();
    },

    get spawning() {
      return this.queue.length > 0;
    },

    // True when the wave is fully cleared: nothing queued, nothing alive.
    cleared(aliveCount) {
      return this.queue.length === 0 && aliveCount === 0 && this.wave > 0;
    },

    beginBreather() {
      this.betweenTimer = WAVES.betweenDelay;
    },

    breatherDone(dt) {
      if (this.betweenTimer <= 0) return true;
      this.betweenTimer -= dt;
      return this.betweenTimer <= 0;
    },
  };
}
