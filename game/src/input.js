// input.js — keyboard + mouse state, in game coordinates.
// The canvas is scaled to fit the window, so mouse pixels are mapped
// back through the same scale the renderer uses.
'use strict';

const Input = {
  keys: {},
  mouse: { x: 0, y: 0, down: false, clicked: false },
  // Callbacks the game wires up: onKey(code), onClick(x, y).
  onKey: null,
  onClick: null,

  attach(canvas) {
    const toGame = (clientX, clientY) => {
      const r = canvas.getBoundingClientRect();
      const scale = Math.min(r.width / CONFIG.W, r.height / CONFIG.H);
      const ox = (r.width - CONFIG.W * scale) / 2;
      const oy = (r.height - CONFIG.H * scale) / 2;
      return {
        x: (clientX - r.left - ox) / scale,
        y: (clientY - r.top - oy) / scale,
      };
    };

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (!e.repeat) {
        this.keys[e.code] = true;
        if (this.onKey) this.onKey(e.code);
      }
    });
    window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    window.addEventListener('blur', () => { this.keys = {}; this.mouse.down = false; });

    canvas.addEventListener('mousemove', (e) => {
      const p = toGame(e.clientX, e.clientY);
      this.mouse.x = p.x;
      this.mouse.y = p.y;
    });
    canvas.addEventListener('mousedown', (e) => {
      const p = toGame(e.clientX, e.clientY);
      this.mouse.x = p.x;
      this.mouse.y = p.y;
      this.mouse.down = true;
      this.mouse.clicked = true;
      if (this.onClick) this.onClick(p.x, p.y);
    });
    window.addEventListener('mouseup', () => { this.mouse.down = false; });
    // Touch: treat a touch like the mouse, so the game is at least
    // startable on a trackpad-less kiosk. (Keyboard + mouse is the
    // competition's required input; touch is a courtesy.)
    canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const t = e.touches[0];
      const p = toGame(t.clientX, t.clientY);
      this.mouse.x = p.x; this.mouse.y = p.y;
      this.mouse.down = true;
      if (this.onClick) this.onClick(p.x, p.y);
    }, { passive: false });
    canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      const t = e.touches[0];
      const p = toGame(t.clientX, t.clientY);
      this.mouse.x = p.x; this.mouse.y = p.y;
    }, { passive: false });
    canvas.addEventListener('touchend', () => { this.mouse.down = false; });
  },

  get moveUp() { return this.keys['KeyW'] || this.keys['ArrowUp'] || false; },
  get moveDown() { return this.keys['KeyS'] || this.keys['ArrowDown'] || false; },
  get moveLeft() { return this.keys['KeyA'] || this.keys['ArrowLeft'] || false; },
  get moveRight() { return this.keys['KeyD'] || this.keys['ArrowRight'] || false; },
  get firing() {
    return this.mouse.down || this.keys['Space'] || false;
  },
};
