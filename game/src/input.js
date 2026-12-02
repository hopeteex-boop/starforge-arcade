// Keyboard and mouse input, read once per frame and handed to the loop as a
// plain object. Keys are tracked by code, so WASD and arrows both work; the
// mouse steers the ship when it has moved recently, and a held button fires.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const MOVE_KEYS = {
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
};

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let mouse = { x: 0, y: 0, movedAt: 0, held: false };
  let clicked = null;

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Space' || event.code === 'Enter') {
      actions |= ACTION_CONFIRM;
      event.preventDefault();
    }
    if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    if (event.code === 'KeyR') actions |= ACTION_CONFIRM;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse = {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
      movedAt: performance.now(),
      held: mouse.held,
    };
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse = {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
      movedAt: performance.now(),
      held: true,
    };
    clicked = { x: mouse.x, y: mouse.y };
    event.preventDefault();
  });
  window.addEventListener('pointerup', () => { mouse.held = false; });

  /** The frame's movement vector, normalized, from keys. */
  function move() {
    let x = 0;
    let y = 0;
    for (const code of keys) {
      const delta = MOVE_KEYS[code];
      if (delta) {
        x += delta[0];
        y += delta[1];
      }
    }
    const length = Math.hypot(x, y);
    if (length > 1) {
      x /= length;
      y /= length;
    }
    return { x, y };
  }

  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  function takeClicked() {
    const taken = clicked;
    clicked = null;
    return taken;
  }

  return {
    move,
    takeActions,
    takeClicked,
    mouse: () => mouse,
    firing: () => keys.has('Space') || mouse.held,
  };
}
