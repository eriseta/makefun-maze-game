// Keyboard, mouse and touch input for Lanterndeep.
//
// Held movement keys are polled each frame for smooth walking; discrete
// actions (compass pulse, chalk, pause, mute, confirm) are delivered as
// callbacks. Clicking or tapping the cave asks the game to pathfind there,
// which doubles as the touch control scheme.

const KEY_DIRECTIONS = {
  arrowup: { x: 0, y: -1 },
  w: { x: 0, y: -1 },
  arrowdown: { x: 0, y: 1 },
  s: { x: 0, y: 1 },
  arrowleft: { x: -1, y: 0 },
  a: { x: -1, y: 0 },
  arrowright: { x: 1, y: 0 },
  d: { x: 1, y: 0 },
};

export class InputControls {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.heldKeys = new Set();
    this.running = false;
    this.attachListeners();
  }

  attachListeners() {
    window.addEventListener("keydown", (event) => {
      const key = event.key.toLowerCase();
      if (KEY_DIRECTIONS[key] || key === " ") event.preventDefault();
      if (event.repeat) return;
      if (KEY_DIRECTIONS[key]) this.heldKeys.add(key);
      if (key === "shift") this.running = true;
      if (key === " " || key === "e") this.callbacks.onCompass();
      if (key === "q" || key === "c") this.callbacks.onChalk();
      if (key === "p" || key === "escape") this.callbacks.onPause();
      if (key === "m") this.callbacks.onMute();
      if (key === "enter") this.callbacks.onConfirm();
      if (key === "r") this.callbacks.onRestart();
      this.callbacks.onAnyGesture();
    });

    window.addEventListener("keyup", (event) => {
      const key = event.key.toLowerCase();
      this.heldKeys.delete(key);
      if (key === "shift") this.running = false;
    });

    window.addEventListener("blur", () => {
      this.heldKeys.clear();
      this.running = false;
    });

    const pointToCanvas = (clientX, clientY) => {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / rect.width) * this.canvas.width,
        y: ((clientY - rect.top) / rect.height) * this.canvas.height,
      };
    };

    this.canvas.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      this.callbacks.onAnyGesture();
      const point = pointToCanvas(event.clientX, event.clientY);
      this.callbacks.onCanvasTap(point.x, point.y);
    });
  }

  // Normalised desired movement direction from held keys, or null.
  movementVector() {
    let x = 0;
    let y = 0;
    for (const key of this.heldKeys) {
      const dir = KEY_DIRECTIONS[key];
      if (dir) {
        x += dir.x;
        y += dir.y;
      }
    }
    if (x === 0 && y === 0) return null;
    const length = Math.hypot(x, y);
    return { x: x / length, y: y / length };
  }

  isRunning() {
    return this.running;
  }
}
