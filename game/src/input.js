// STARSPORE — input.
// One clear job: keyboard + mouse + touch state, with edge-triggered
// "pressed this frame" helpers so the game never misses a tap.

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set(); // keys pressed since last consume
  const mouse = { x: 0, y: 0, down: false, pressed: false };
  let anyGesture = false; // first key/mouse/touch: unlocks audio

  function markGesture() {
    anyGesture = true;
  }

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
      e.preventDefault();
    }
    if (!e.repeat) pressed.add(code(e));
    keys.add(code(e));
    markGesture();
  });
  window.addEventListener('keyup', (e) => keys.delete(code(e)));
  window.addEventListener('blur', () => keys.clear());

  function canvasPos(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (canvas.width / r.width), y: (e.clientY - r.top) * (canvas.height / r.height) };
  }

  canvas.addEventListener('mousemove', (e) => {
    const p = canvasPos(e);
    mouse.x = p.x;
    mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = canvasPos(e);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.down = true;
    mouse.pressed = true;
    markGesture();
  });
  window.addEventListener('mouseup', () => {
    mouse.down = false;
  });
  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    const t = e.touches[0];
    const p = canvasPos(t);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.down = true;
    mouse.pressed = true;
    markGesture();
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    const t = e.touches[0];
    const p = canvasPos(t);
    mouse.x = p.x;
    mouse.y = p.y;
  }, { passive: false });
  canvas.addEventListener('touchend', () => {
    mouse.down = false;
  });

  function code(e) {
    return e.code || e.key;
  }

  return {
    get anyGesture() {
      return anyGesture;
    },
    // Held keys: movement reads these every frame.
    down(...codes) {
      return codes.some((c) => keys.has(c));
    },
    // Edge: true once per physical press, then consumed by endFrame().
    wasPressed(...codes) {
      return codes.some((c) => pressed.has(c));
    },
    get mouse() {
      return mouse;
    },
    mousePressed() {
      const p = mouse.pressed;
      mouse.pressed = false;
      return p;
    },
    // Call once per frame after the game has read the edges.
    endFrame() {
      pressed.clear();
    },
    // Movement vector from WASD / arrows, normalised.
    moveVector() {
      let x = 0;
      let y = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
      if (x !== 0 && y !== 0) {
        x *= Math.SQRT1_2;
        y *= Math.SQRT1_2;
      }
      return { x, y };
    },
  };
}
