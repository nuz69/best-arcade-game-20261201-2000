// shots.js — deterministic scene builder for the 4 screenshots.
// Each shot sets the game to an exact, seeded state and then steps the
// simulation a fixed number of ticks, so the same seed always renders
// the same frame. No input is needed; the harness waits for
// window.__SHOT_READY__ and then takes the picture.
//
//   ?shot=start     title screen (story + controls)
//   ?shot=action    wave 3, mid-fight: bullets, shards, combo x5, HUD full
//   ?shot=boss      wave 5, the Maw + boss HP bar + radial bullets
//   ?shot=gameover  game over screen with final score + salvage report
'use strict';

const Shots = {
  _ticks: 0,
  _built: false,

  run(game, shot, dt) {
    if (!this._built) {
      this._built = true;
      this._ticks = 0;
      this.build(game, shot);
    }
    // Step the world a fixed number of ticks so motion (trails,
    // particles, enemy drift) reads as a living frame, not a still.
    this._ticks++;
    if (shot === 'start') {
      // Title: let the starfield drift a little, nothing else moves.
      game.update(1 / 60);
      return this._ticks >= 30;
    }
    if (shot === 'gameover') {
      game.update(1 / 60);
      return this._ticks >= 20;
    }
    // Action / boss: run the sim briefly so bullets and particles exist.
    game.update(1 / 60);
    return this._ticks >= 45;
  },

  build(game, shot) {
    const C = CONFIG;
    if (shot === 'start') {
      game.state = 'title';
      game.stateTimer = 0;
      return;
    }
    if (shot === 'gameover') {
      // A finished run: wave 6, a real score, then the Dart goes down.
      game.start();
      game.state = 'playing';
      game.wave = 6;
      game.score = 18450;
      game.kills = 214;
      game.shotsFired = 1830;
      game.shotsHit = 1104;
      game.shardsCollected = 96;
      game.shards = 21;
      game.time = 372;
      game.player.lives = 0;
      game.player.hull = 0;
      game.player.dead = true;
      game.state = 'gameover';
      game.stateTimer = 0.5;
      // A few wrecks drifting behind the panel for atmosphere.
      for (let i = 0; i < 5; i++) {
        game.enemies.push({
          type: 'mite', x: 150 + i * 220, y: 120 + (i % 2) * 420,
          hp: 18, maxHp: 18, radius: 13, speed: 0, score: 50,
          color: '#ff5d73', touch: 10, angle: 0, shootTimer: 2,
          wobble: 0, flash: 0, isBoss: false,
        });
      }
      return;
    }
    // action + boss share the same skeleton: a live wave in progress.
    game.start();
    // Skip the mission-brief card.
    game._afterCard = null;
    game.state = 'playing';
    game.stateTimer = 0;
    const p = game.player;
    p.x = C.W / 2 - 60;
    p.y = C.H / 2 + 60;
    p.angle = -0.5;
    p.lives = 3;
    p.hull = 78;
    p.spreadUntil = game.time + 8;
    p.shieldUntil = game.time + 6;

    if (shot === 'action') {
      game.wave = 3;
      game.score = 8420;
      game.comboChain = 5;
      game.comboMul = 5;
      game.comboTimer = 2.4;
      game.shards = 17;
      game.kills = 86;
      // A busy mid-wave tableau, placed by hand so the frame is dense.
      const spots = [
        ['mite', 820, 180], ['mite', 900, 300], ['mite', 760, 420],
        ['lurker', 980, 180], ['lurker', 1060, 420],
        ['spitter', 880, 120], ['spitter', 1040, 260],
        ['splitter', 700, 260], ['mite', 620, 520], ['lurker', 1120, 540],
      ];
      for (const [type, x, y] of spots) {
        const e = this._enemy(game, type, x, y);
        e.hp = e.maxHp;
      }
      // Player bullets already in flight + a spray of shards.
      for (let i = 0; i < 6; i++) {
        game.bullets.push({
          x: p.x + 60 + i * 34, y: p.y - 30 - i * 8,
          vx: 640, vy: -40, damage: 12, radius: 4, friendly: true,
        });
      }
      for (let i = 0; i < 7; i++) {
        game.shardsArr.push({
          x: 700 + i * 46, y: 380 + (i % 3) * 40,
          vx: 0, vy: 0, radius: 7, life: 12,
        });
      }
      game.spawnQueue = ['mite', 'lurker', 'spitter'];
      return;
    }

    if (shot === 'boss') {
      game.wave = 5;
      game.score = 15230;
      game.comboChain = 3;
      game.comboMul = 3;
      game.comboTimer = 1.8;
      game.shards = 31;
      game.kills = 141;
      const boss = this._enemy(game, 'maw', C.W / 2 + 120, 210);
      boss.hp = 980;
      game.boss = boss;
      game.bossBurstTimer = 1.2;
      game.bossSpawnTimer = 4;
      // Mite escorts + a radial burst already in the air.
      for (const [x, y] of [[820, 300], [980, 340], [900, 120]]) {
        this._enemy(game, 'mite', x, y);
      }
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        game.enemyBullets.push({
          x: boss.x + Math.cos(a) * 70, y: boss.y + Math.sin(a) * 70,
          vx: Math.cos(a) * 190, vy: Math.sin(a) * 190,
          radius: 6, damage: 12,
        });
      }
      game.spawnQueue = [];
    }
  },

  _enemy(game, type, x, y) {
    const spec = CONFIG.enemies[type];
    const e = {
      type, x, y, hp: spec.hp, maxHp: spec.hp,
      radius: spec.radius, speed: spec.speed, score: spec.score,
      color: spec.color, touch: spec.touch,
      angle: 0, shootTimer: 1.5, wobble: 0, flash: 0,
      isBoss: type === 'maw',
    };
    game.enemies.push(e);
    return e;
  },
};
