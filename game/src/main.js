// main.js — boots the game: canvas setup, the frame loop, and every
// menu key / click. The simulation itself lives in world.js, the
// drawing in render.js; this file only wires them to the browser.
'use strict';

(function () {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(window.location.search);
  const seed = Number(params.get('seed') || 7);
  const shot = params.get('shot') || null;

  const game = createGame(seed);
  Input.attach(canvas);

  // Expose for the screenshot harness and for debugging in the console.
  window.__game = game;
  window.__SHOT_READY__ = false;

  function draftHit(x, y) {
    const C = CONFIG;
    const cw = 300, ch = 210, gap = 30;
    const total = cw * 3 + gap * 2;
    const x0 = (C.W - total) / 2;
    const y0 = 210;
    for (let i = 0; i < game.draftChoices.length; i++) {
      const cx = x0 + i * (cw + gap);
      if (x >= cx && x <= cx + cw && y >= y0 && y <= y0 + ch) return i;
    }
    return -1;
  }

  Input.onClick = (x, y) => {
    Sound.ensure();
    if (game.state === 'title') {
      Sound.click();
      game.start();
    } else if (game.state === 'draft') {
      const i = draftHit(x, y);
      if (i >= 0) game.applyDraft(game.draftChoices[i]);
    } else if (game.state === 'gameover' || game.state === 'victory') {
      // Click anywhere to fly again (but not in the first half-second,
      // so the click that killed you does not instantly restart).
      if (game.stateTimer > 0.6) {
        Sound.click();
        game.start();
      }
    }
  };

  Input.onKey = (code) => {
    Sound.ensure();
    if (code === 'KeyM') {
      const muted = Sound.toggleMute();
      console.log(muted ? 'muted' : 'sound on');
      return;
    }
    if (game.state === 'title' && (code === 'Enter' || code === 'Space')) {
      game.start();
    } else if (game.state === 'playing' && (code === 'KeyP' || code === 'Escape')) {
      game.togglePause();
    } else if (game.state === 'paused' && (code === 'KeyP' || code === 'Escape')) {
      game.togglePause();
    } else if (game.state === 'draft' && ['Digit1', 'Digit2', 'Digit3'].includes(code)) {
      const i = Number(code.slice(-1)) - 1;
      if (game.draftChoices[i]) game.applyDraft(game.draftChoices[i]);
    } else if ((game.state === 'gameover' || game.state === 'victory') && code === 'KeyR') {
      if (game.stateTimer > 0.3) game.start();
    }
  };

  // Shot mode: build one exact scene, freeze it, and tell the harness.
  // The harness (shots.js) sets the scene up; here we just run it.
  let last = performance.now();
  let shotDone = false;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!shot) {
      game.update(dt);
    } else if (!shotDone) {
      shotDone = Shots.run(game, shot, dt);
      if (shotDone) window.__SHOT_READY__ = true;
    }
    Render.draw(ctx, game);
    requestAnimationFrame(frame);
  }

  // Title screen behind everything until the player launches.
  if (!shot) game.state = 'title';
  requestAnimationFrame(frame);
})();
