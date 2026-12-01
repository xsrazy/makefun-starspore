// STARSPORE — sound.
// One clear job: every sound the game makes, synthesised live with
// WebAudio. No audio files, no network, nothing to load.

export function createAudio() {
  let ctx = null;
  let master = null;
  let musicTimer = null;
  let muted = false;
  let step = 0;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.32;
      master.connect(ctx.destination);
    } catch {
      return false;
    }
    return true;
  }

  function unlock() {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone({ freq = 440, to = null, dur = 0.12, type = 'sine', vol = 0.5, when = 0 }) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + when;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (to !== null) o.frequency.exponentialRampToValueAtTime(Math.max(to, 1), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g);
    g.connect(master);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  function noise({ dur = 0.2, vol = 0.4, low = 400, when = 0 }) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + when;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = low;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t0);
  }

  // Tiny bass arpeggio loop: A minor garden groove, 8 steps, 132 bpm.
  const BASS = [110, 0, 130.81, 0, 98, 0, 146.83, 164.81];
  function startMusic() {
    if (!ctx || musicTimer) return;
    musicTimer = setInterval(() => {
      if (muted || !ctx) return;
      const f = BASS[step % BASS.length];
      step += 1;
      if (f) tone({ freq: f, dur: 0.22, type: 'triangle', vol: 0.16 });
      if (step % 16 === 0) tone({ freq: 440, to: 660, dur: 0.5, type: 'sine', vol: 0.05 });
    }, 227);
  }

  return {
    unlock,
    startMusic,
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    shoot() {
      tone({ freq: 720, to: 320, dur: 0.07, type: 'square', vol: 0.12 });
    },
    dash() {
      noise({ dur: 0.18, vol: 0.25, low: 2400 });
      tone({ freq: 300, to: 900, dur: 0.14, type: 'sine', vol: 0.18 });
    },
    pop(combo = 1) {
      const base = 520 + Math.min(combo, 8) * 40;
      tone({ freq: base, to: base * 1.6, dur: 0.09, type: 'sine', vol: 0.3 });
      noise({ dur: 0.12, vol: 0.2, low: 1800 });
    },
    hurt() {
      tone({ freq: 220, to: 55, dur: 0.3, type: 'sawtooth', vol: 0.4 });
      noise({ dur: 0.25, vol: 0.3, low: 900 });
    },
    pickup() {
      tone({ freq: 880, dur: 0.08, type: 'sine', vol: 0.25 });
      tone({ freq: 1318, dur: 0.12, type: 'sine', vol: 0.22, when: 0.07 });
    },
    heart() {
      [523, 659, 784, 1046].forEach((f, i) => tone({ freq: f, dur: 0.14, type: 'sine', vol: 0.25, when: i * 0.08 }));
    },
    waveHorn() {
      tone({ freq: 196, dur: 0.3, type: 'triangle', vol: 0.3 });
      tone({ freq: 294, dur: 0.35, type: 'triangle', vol: 0.28, when: 0.12 });
      tone({ freq: 392, dur: 0.4, type: 'triangle', vol: 0.24, when: 0.24 });
    },
    bossRoar() {
      tone({ freq: 90, to: 45, dur: 0.7, type: 'sawtooth', vol: 0.4 });
      noise({ dur: 0.6, vol: 0.3, low: 500 });
    },
    gameOver() {
      [392, 311, 233, 175].forEach((f, i) => tone({ freq: f, dur: 0.4, type: 'triangle', vol: 0.28, when: i * 0.22 }));
    },
  };
}
