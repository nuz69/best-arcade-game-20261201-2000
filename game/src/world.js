// world.js — the whole simulation: player, Pip, enemies, bullets,
// shards, power-ups, waves, the draft, the boss, and the score.
// Rendering lives in render.js; this file only moves numbers around.
// Everything random comes from the seeded RNG, so a seed replays exactly.
'use strict';

function createGame(seed) {
  const rng = makeRng(seed || 7);
  const C = CONFIG;

  const game = {
    seed: seed || 7,
    state: 'title',           // title | playing | draft | card | gameover | victory | paused
    prevState: null,
    time: 0,
    wave: 0,
    score: 0,
    shards: 0,                // banked shards (25 = +10 hull)
    shardsCollected: 0,
    kills: 0,
    shotsFired: 0,
    shotsHit: 0,
    stateTimer: 0,            // seconds spent in the current state
    cardText: '',
    cardSub: '',
    draftChoices: [],
    draftUsedOnce: {},
    shake: 0,
    flash: 0,                 // red damage flash 0..1
    waveClearPending: false,

    player: null,
    pipAngle: 0,
    bullets: [],
    enemyBullets: [],
    enemies: [],
    shardsArr: [],
    powerups: [],
    particles: [],
    floaters: [],
    spawnQueue: [],
    spawnTimer: 0,
    boss: null,
    bossBurstTimer: 0,
    bossSpawnTimer: 0,

    comboChain: 0,
    comboTimer: 0,
    comboMul: 1,

    stars: [],
    asteroids: [],
  };

  // ---- background dressing (seeded, so screenshots are stable) ----
  for (let i = 0; i < 130; i++) {
    game.stars.push({
      x: rng.range(0, C.W), y: rng.range(0, C.H),
      size: rng.range(0.6, 2.2), speed: rng.range(4, 26),
      tw: rng.range(0, Math.PI * 2),
    });
  }
  for (let i = 0; i < 7; i++) {
    game.asteroids.push({
      x: rng.range(0, C.W), y: rng.range(0, C.H),
      r: rng.range(22, 58), rot: rng.range(0, Math.PI * 2),
      rotSpeed: rng.range(-0.15, 0.15), vx: rng.range(-8, 8), vy: rng.range(-5, 5),
      verts: Array.from({ length: 9 }, () => rng.range(0.75, 1.15)),
    });
  }

  // ---- player ----
  function freshPlayer() {
    return {
      x: C.W / 2, y: C.H / 2 + 80, vx: 0, vy: 0, angle: -Math.PI / 2,
      radius: C.player.radius,
      hull: C.player.hull, maxHull: C.player.hull,
      lives: C.player.lives,
      invuln: 0, fireTimer: 0,
      spreadUntil: 0, rapidUntil: 0, shieldUntil: 0, magnetUntil: 0,
      magnetBonus: 0, damageMul: 1, fireRateMul: 1, pipLevel: 1,
      respawnTimer: 0, dead: false,
    };
  }
  game.player = freshPlayer();

  // ---- helpers ----
  function dist2(ax, ay, bx, by) {
    const dx = ax - bx, dy = ay - by;
    return dx * dx + dy * dy;
  }
  function burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i++) {
      if (game.particles.length >= C.fx.maxParticles) return;
      const a = rng.angle();
      const s = rng.range(speed * 0.3, speed);
      game.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: rng.range(0.3, 0.8), maxLife: 0.8, color, size: rng.range(1.5, 3.5),
      });
    }
  }
  function floater(x, y, text, color) {
    game.floaters.push({ x, y, text, color: color || '#ffffff', life: 1.1, maxLife: 1.1 });
  }
  function addScore(base, x, y) {
    const pts = base * game.comboMul;
    game.score += pts;
    if (x !== undefined) floater(x, y, '+' + pts, '#ffe066');
  }
  function registerKill() {
    game.kills++;
    game.comboChain++;
    game.comboTimer = C.combo.window;
    game.comboMul = Math.min(C.combo.max, Math.max(1, game.comboChain));
  }

  // ---- spawning ----
  function edgePoint() {
    const side = rng.int(0, 3);
    const m = C.spawnEdge;
    if (side === 0) return { x: rng.range(0, C.W), y: -m };
    if (side === 1) return { x: C.W + m, y: rng.range(0, C.H) };
    if (side === 2) return { x: rng.range(0, C.W), y: C.H + m };
    return { x: -m, y: rng.range(0, C.H) };
  }
  function spawnEnemy(type, x, y) {
    const spec = C.enemies[type];
    const p = x !== undefined ? { x, y } : edgePoint();
    const e = {
      type, x: p.x, y: p.y, hp: spec.hp, maxHp: spec.hp,
      radius: spec.radius, speed: spec.speed * rng.range(0.9, 1.1),
      score: spec.score, color: spec.color, touch: spec.touch,
      angle: rng.angle(), shootTimer: rng.range(1, spec.shootInterval || 2),
      wobble: rng.range(0, Math.PI * 2), flash: 0,
      isBoss: type === 'maw',
    };
    if (e.isBoss) game.boss = e;
    game.enemies.push(e);
    return e;
  }
  function buildSpawnQueue(waveDef) {
    const q = [];
    for (const [type, count] of waveDef.comp) {
      for (let i = 0; i < count; i++) q.push(type);
    }
    // Fisher-Yates with the seeded RNG.
    for (let i = q.length - 1; i > 0; i--) {
      const j = Math.floor(rng.next() * (i + 1));
      [q[i], q[j]] = [q[j], q[i]];
    }
    return q;
  }

  // ---- waves ----
  function startWave(n) {
    game.wave = n;
    const def = C.waves[n - 1];
    game.spawnQueue = buildSpawnQueue(def);
    game.spawnTimer = 0.5;
    game.state = 'playing';
    game.stateTimer = 0;
    if (def.boss) {
      game.state = 'card';
      game.cardText = 'WARNING: THE MAW';
      game.cardSub = C.story.bossIntro;
      game.stateTimer = 0;
      game.waveClearPending = false;
      game._afterCard = () => {
        game.state = 'playing';
        game.stateTimer = 0;
        spawnEnemy('maw', C.W / 2, -80);
        game.bossBurstTimer = 2.0;
        game.bossSpawnTimer = 5.0;
        Sound.bossAlarm();
      };
    }
  }
  function waveCleared() {
    game.waveClearPending = false;
    if (game.wave >= C.totalWaves) {
      game.state = 'victory';
      game.stateTimer = 0;
      Sound.victory();
      return;
    }
    game.state = 'draft';
    game.stateTimer = 0;
    game.draftChoices = rollDraft();
    Sound.waveClear();
  }
  function rollDraft() {
    const pool = C.draft.pool.filter((d) => {
      if (d.once && game.draftUsedOnce[d.id]) return false;
      if (d.id === 'pip' && game.player.pipLevel >= C.pip.maxLevel) return false;
      if (d.id === 'life' && game.player.lives >= 5) return false;
      return true;
    });
    const picks = [];
    const bag = pool.slice();
    while (picks.length < 3 && bag.length) {
      const total = bag.reduce((s, d) => s + d.weight, 0);
      let roll = rng.next() * total;
      let idx = 0;
      for (let i = 0; i < bag.length; i++) {
        roll -= bag[i].weight;
        if (roll <= 0) { idx = i; break; }
      }
      picks.push(bag.splice(idx, 1)[0]);
    }
    return picks;
  }
  function applyDraft(choice) {
    const p = game.player;
    if (choice.once) game.draftUsedOnce[choice.id] = true;
    if (choice.id === 'damage') p.damageMul *= 1.15;
    else if (choice.id === 'firerate') p.fireRateMul *= 1.2;
    else if (choice.id === 'hull') { p.maxHull += 25; p.hull = Math.min(p.maxHull, p.hull + 25); }
    else if (choice.id === 'pip') p.pipLevel = Math.min(C.pip.maxLevel, p.pipLevel + 1);
    else if (choice.id === 'magnet') p.magnetBonus += 60;
    else if (choice.id === 'life') p.lives = Math.min(5, p.lives + 1);
    Sound.powerup();
    // Story card, then the next wave.
    game.state = 'card';
    game.cardText = 'WAVE ' + game.wave + ' CLEAR';
    game.cardSub = C.story.waveClear[(game.wave - 1) % C.story.waveClear.length];
    game.stateTimer = 0;
    game._afterCard = () => startWave(game.wave + 1);
  }

  // ---- combat ----
  function firePlayerBullet(angle, damage, speed) {
    const p = game.player;
    const bx = p.x + Math.cos(angle) * (p.radius + 6);
    const by = p.y + Math.sin(angle) * (p.radius + 6);
    game.bullets.push({
      x: bx, y: by,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      damage, radius: C.player.bulletRadius, friendly: true,
    });
    game.shotsFired++;
  }
  function playerShoot(dt) {
    const p = game.player;
    p.fireTimer -= dt;
    if (p.fireTimer > 0) return;
    const interval = C.player.fireInterval / p.fireRateMul / (game.time < p.rapidUntil ? 2 : 1);
    p.fireTimer = interval;
    const base = C.player.bulletDamage * p.damageMul;
    const spread = game.time < p.spreadUntil;
    const a = p.angle;
    firePlayerBullet(a, base, C.player.bulletSpeed);
    if (spread) {
      firePlayerBullet(a - 0.16, base * 0.8, C.player.bulletSpeed);
      firePlayerBullet(a + 0.16, base * 0.8, C.player.bulletSpeed);
    }
    Sound.shoot();
  }
  function pipShoot(dt) {
    const p = game.player;
    if (!game.enemies.length) return;
    p._pipTimer = (p._pipTimer || 0) - dt;
    if (p._pipTimer > 0) return;
    p._pipTimer = C.pip.baseInterval - (p.pipLevel - 1) * 0.1;
    // Nearest enemy to the drone.
    const px = p.x + Math.cos(game.pipAngle) * C.pip.orbitRadius;
    const py = p.y + Math.sin(game.pipAngle) * C.pip.orbitRadius;
    let best = null, bestD = Infinity;
    for (const e of game.enemies) {
      const d = dist2(px, py, e.x, e.y);
      if (d < bestD) { bestD = d; best = e; }
    }
    if (!best) return;
    const a = Math.atan2(best.y - py, best.x - px);
    game.bullets.push({
      x: px, y: py,
      vx: Math.cos(a) * 560, vy: Math.sin(a) * 560,
      damage: C.pip.baseDamage * p.pipLevel, radius: 3, friendly: true, pip: true,
    });
    game.shotsFired++;
  }
  function damageEnemy(e, dmg, hx, hy) {
    e.hp -= dmg;
    e.flash = 0.08;
    game.shotsHit++;
    if (e.hp <= 0) killEnemy(e, hx, hy);
  }
  function killEnemy(e, hx, hy) {
    const idx = game.enemies.indexOf(e);
    if (idx === -1) return;
    game.enemies.splice(idx, 1);
    registerKill();
    addScore(e.score, e.x, e.y);
    burst(e.x, e.y, e.color, e.isBoss ? 60 : 16, e.isBoss ? 320 : 200);
    Sound.enemyDie();
    if (e.isBoss) {
      game.boss = null;
      game.shake = Math.max(game.shake, 12);
      dropShards(e.x, e.y, 10);
      dropPowerup(e.x, e.y, true);
      floater(e.x, e.y - 40, 'MAW DOWN!', '#ff2e63');
    } else {
      game.shake = Math.max(game.shake, C.fx.shakeOnHit);
      if (rng.chance(C.shards.dropChance)) dropShards(e.x, e.y, rng.chance(0.3) ? 2 : 1);
      if (rng.chance(C.powerups.dropChance)) dropPowerup(e.x, e.y, false);
      if (e.type === 'splitter') {
        for (let i = 0; i < C.enemies.splitter.children; i++) {
          const m = spawnEnemy('mite', e.x + rng.range(-20, 20), e.y + rng.range(-20, 20));
          m.hp = C.enemies.mite.hp;
        }
      }
    }
  }
  function dropShards(x, y, n) {
    for (let i = 0; i < n; i++) {
      game.shardsArr.push({
        x: x + rng.range(-14, 14), y: y + rng.range(-14, 14),
        vx: rng.range(-40, 40), vy: rng.range(-40, 40),
        radius: C.shards.radius, life: 12,
      });
    }
  }
  function dropPowerup(x, y, force) {
    const kind = force ? rng.pick(C.powerups.kinds) : rng.pick(C.powerups.kinds);
    game.powerups.push({ x, y, kind, radius: 13, life: 10, vy: 12 });
  }
  function hurtPlayer(dmg, sx, sy) {
    const p = game.player;
    if (p.invuln > 0 || p.dead || game.state !== 'playing') return;
    if (game.time < p.shieldUntil) {
      burst(p.x, p.y, '#4de3ff', 8, 160);
      Sound.click();
      return;
    }
    p.hull -= dmg;
    p.invuln = C.player.invulnTime;
    game.shake = Math.max(game.shake, C.fx.shakeOnDeath);
    game.flash = 1;
    burst(p.x, p.y, '#ff5d73', 20, 240);
    Sound.playerHit();
    if (p.hull <= 0) {
      p.lives--;
      p.dead = true;
      p.respawnTimer = C.player.respawnTime;
      burst(p.x, p.y, '#ffb347', 40, 300);
      game.enemyBullets.length = 0;
      if (p.lives <= 0) {
        game.state = 'gameover';
        game.stateTimer = 0;
        Sound.gameOver();
      }
    }
  }

  // ---- per-frame update ----
  function update(dt) {
    game.time += dt;
    game.stateTimer += dt;
    game.shake = Math.max(0, game.shake - dt * 30);
    game.flash = Math.max(0, game.flash - dt * 2.2);
    if (game.comboTimer > 0) {
      game.comboTimer -= dt;
      if (game.comboTimer <= 0) {
        game.comboChain = 0;
        game.comboMul = 1;
      }
    }

    // Background drift always moves (even on menus — it looks alive).
    for (const s of game.stars) {
      s.y += s.speed * dt;
      s.tw += dt * 2;
      if (s.y > C.H + 2) { s.y = -2; s.x = rng.range(0, C.W); }
    }
    for (const a of game.asteroids) {
      a.x += a.vx * dt; a.y += a.vy * dt; a.rot += a.rotSpeed * dt;
      if (a.x < -80) a.x = C.W + 70;
      if (a.x > C.W + 80) a.x = -70;
      if (a.y < -80) a.y = C.H + 70;
      if (a.y > C.H + 80) a.y = -70;
    }

    if (game.state === 'card') {
      if (game.stateTimer > 2.2 && game._afterCard) {
        const cb = game._afterCard;
        game._afterCard = null;
        cb();
      }
      updateParticles(dt);
      return;
    }
    if (game.state !== 'playing') {
      updateParticles(dt);
      updateFloaters(dt);
      return;
    }

    const p = game.player;
    if (p.dead) {
      p.respawnTimer -= dt;
      if (p.respawnTimer <= 0 && p.lives > 0) {
        p.dead = false;
        p.x = C.W / 2; p.y = C.H / 2 + 80;
        p.vx = 0; p.vy = 0;
        p.hull = p.maxHull;
        p.invuln = C.player.invulnTime;
      }
    } else {
      // Movement (WASD / arrows).
      let ax = 0, ay = 0;
      if (Input.moveUp) ay -= 1;
      if (Input.moveDown) ay += 1;
      if (Input.moveLeft) ax -= 1;
      if (Input.moveRight) ax += 1;
      if (ax || ay) {
        const len = Math.hypot(ax, ay);
        p.vx += (ax / len) * C.player.accel * dt;
        p.vy += (ay / len) * C.player.accel * dt;
      }
      const sp = Math.hypot(p.vx, p.vy);
      const max = C.player.maxSpeed;
      if (sp > max) { p.vx = (p.vx / sp) * max; p.vy = (p.vy / sp) * max; }
      p.vx *= Math.pow(C.player.friction, dt * 60);
      p.vy *= Math.pow(C.player.friction, dt * 60);
      p.x = Math.max(p.radius, Math.min(C.W - p.radius, p.x + p.vx * dt));
      p.y = Math.max(p.radius, Math.min(C.H - p.radius, p.y + p.vy * dt));
      // Aim at the mouse; fire while held.
      p.angle = Math.atan2(Input.mouse.y - p.y, Input.mouse.x - p.x);
      if (Input.firing) playerShoot(dt);
      p.invuln = Math.max(0, p.invuln - dt);
      // Pip orbits and shoots.
      game.pipAngle += C.pip.orbitSpeed * dt;
      pipShoot(dt);
    }

    // Spawning.
    if (game.spawnQueue.length) {
      game.spawnTimer -= dt;
      if (game.spawnTimer <= 0) {
        game.spawnTimer = C.spawnInterval;
        spawnEnemy(game.spawnQueue.shift());
      }
    }

    // Boss behaviour.
    if (game.boss) {
      const b = game.boss;
      const enraged = b.hp < b.maxHp * C.boss.enrageAt;
      game.bossBurstTimer -= dt;
      if (game.bossBurstTimer <= 0) {
        game.bossBurstTimer = C.boss.burstInterval * (enraged ? 0.55 : 1);
        const n = C.boss.burstCount;
        const off = rng.angle();
        for (let i = 0; i < n; i++) {
          const a = off + (i / n) * Math.PI * 2;
          game.enemyBullets.push({
            x: b.x + Math.cos(a) * (b.radius + 6),
            y: b.y + Math.sin(a) * (b.radius + 6),
            vx: Math.cos(a) * C.boss.bulletSpeed,
            vy: Math.sin(a) * C.boss.bulletSpeed,
            radius: 6, damage: 12,
          });
        }
        Sound.bossAlarm();
      }
      game.bossSpawnTimer -= dt;
      if (game.bossSpawnTimer <= 0) {
        game.bossSpawnTimer = C.boss.spawnInterval;
        for (let i = 0; i < C.boss.spawnCount; i++) {
          spawnEnemy('mite', b.x + rng.range(-40, 40), b.y + rng.range(-40, 40));
        }
      }
    }

    // Enemies.
    for (let i = game.enemies.length - 1; i >= 0; i--) {
      const e = game.enemies[i];
      e.flash = Math.max(0, e.flash - dt);
      const dx = p.x - e.x, dy = p.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      if (e.type === 'mite' || e.type === 'splitter') {
        e.x += (dx / d) * e.speed * dt;
        e.y += (dy / d) * e.speed * dt;
      } else if (e.type === 'lurker') {
        e.wobble += dt * 6;
        const px = -dy / d, py = dx / d;
        e.x += ((dx / d) * e.speed + px * Math.sin(e.wobble) * 90) * dt;
        e.y += ((dy / d) * e.speed + py * Math.sin(e.wobble) * 90) * dt;
      } else if (e.type === 'spitter') {
        const want = 260;
        const dir = d > want + 30 ? 1 : d < want - 30 ? -1 : 0;
        e.x += (dx / d) * e.speed * dir * dt;
        e.y += (dy / d) * e.speed * dir * dt;
        e.shootTimer -= dt;
        if (e.shootTimer <= 0 && !p.dead) {
          e.shootTimer = C.enemies.spitter.shootInterval * rng.range(0.9, 1.2);
          const a = Math.atan2(dy, dx);
          game.enemyBullets.push({
            x: e.x, y: e.y,
            vx: Math.cos(a) * C.enemies.spitter.bulletSpeed,
            vy: Math.sin(a) * C.enemies.spitter.bulletSpeed,
            radius: 5, damage: 10,
          });
        }
      } else if (e.type === 'maw') {
        e.x += (dx / d) * e.speed * dt;
        e.y += (dy / d) * e.speed * dt;
        e.angle += dt * 0.5;
      }
      // Touch damage.
      if (!p.dead && dist2(e.x, e.y, p.x, p.y) < (e.radius + C.player.radius) ** 2) {
        hurtPlayer(e.touch, e.x, e.y);
        // Bounce the enemy off so it does not stick.
        e.x -= (dx / d) * 24;
        e.y -= (dy / d) * 24;
      }
      // Despawn far strays (they walked off the belt).
      if (e.x < -160 || e.x > C.W + 160 || e.y < -160 || e.y > C.H + 160) {
        game.enemies.splice(i, 1);
      }
    }

    // Player bullets.
    for (let i = game.bullets.length - 1; i >= 0; i--) {
      const b = game.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      let dead = b.x < -20 || b.x > C.W + 20 || b.y < -20 || b.y > C.H + 20;
      if (!dead) {
        for (let j = game.enemies.length - 1; j >= 0; j--) {
          const e = game.enemies[j];
          if (dist2(b.x, b.y, e.x, e.y) < (e.radius + b.radius) ** 2) {
            damageEnemy(e, b.damage, b.x, b.y);
            burst(b.x, b.y, '#ffe066', 4, 120);
            dead = true;
            break;
          }
        }
      }
      if (dead) game.bullets.splice(i, 1);
    }

    // Enemy bullets.
    for (let i = game.enemyBullets.length - 1; i >= 0; i--) {
      const b = game.enemyBullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      let dead = b.x < -20 || b.x > C.W + 20 || b.y < -20 || b.y > C.H + 20;
      if (!dead && !p.dead && dist2(b.x, b.y, p.x, p.y) < (C.player.radius + b.radius) ** 2) {
        hurtPlayer(b.damage, b.x, b.y);
        dead = true;
      }
      if (dead) game.enemyBullets.splice(i, 1);
    }

    // Shards: drift, then home to the player.
    const magnetR = C.player.magnetRadius + p.magnetBonus + (game.time < p.magnetUntil ? 1000 : 0);
    for (let i = game.shardsArr.length - 1; i >= 0; i--) {
      const s = game.shardsArr[i];
      s.life -= dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= 0.96; s.vy *= 0.96;
      if (!p.dead) {
        const d = Math.hypot(p.x - s.x, p.y - s.y);
        if (d < magnetR) {
          const pull = C.shards.attractSpeed * dt;
          s.x += ((p.x - s.x) / (d || 1)) * pull;
          s.y += ((p.y - s.y) / (d || 1)) * pull;
        }
        if (d < C.player.radius + s.radius + 6) {
          game.shardsArr.splice(i, 1);
          game.shards++;
          game.shardsCollected++;
          addScore(C.shards.value, s.x, s.y);
          Sound.shard();
          if (game.shards % C.shards.healEvery === 0) {
            p.hull = Math.min(p.maxHull, p.hull + C.shards.healAmount);
            floater(p.x, p.y - 26, '+' + C.shards.healAmount + ' HULL', '#7dff8a');
          }
          continue;
        }
      }
      if (s.life <= 0) game.shardsArr.splice(i, 1);
    }

    // Power-ups.
    for (let i = game.powerups.length - 1; i >= 0; i--) {
      const u = game.powerups[i];
      u.life -= dt;
      u.y += u.vy * dt;
      if (!p.dead && dist2(u.x, u.y, p.x, p.y) < (C.player.radius + u.radius + 8) ** 2) {
        game.powerups.splice(i, 1);
        const dur = C.powerups.durations[u.kind];
        if (u.kind === 'spread') p.spreadUntil = game.time + dur;
        else if (u.kind === 'rapid') p.rapidUntil = game.time + dur;
        else if (u.kind === 'shield') p.shieldUntil = game.time + dur;
        else if (u.kind === 'magnet') p.magnetUntil = game.time + dur;
        floater(p.x, p.y - 26, u.kind.toUpperCase() + '!', '#4de3ff');
        Sound.powerup();
        continue;
      }
      if (u.life <= 0) game.powerups.splice(i, 1);
    }

    // Wave complete?
    if (!game.spawnQueue.length && !game.enemies.length && !game.boss) {
      waveCleared();
    }

    updateParticles(dt);
    updateFloaters(dt);
  }

  function updateParticles(dt) {
    for (let i = game.particles.length - 1; i >= 0; i--) {
      const pt = game.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.98; pt.vy *= 0.98;
      if (pt.life <= 0) game.particles.splice(i, 1);
    }
  }
  function updateFloaters(dt) {
    for (let i = game.floaters.length - 1; i >= 0; i--) {
      const f = game.floaters[i];
      f.life -= dt;
      f.y -= 34 * dt;
      if (f.life <= 0) game.floaters.splice(i, 1);
    }
  }

  // ---- public API ----
  game.start = function () {
    game.player = freshPlayer();
    game.bullets = [];
    game.enemyBullets = [];
    game.enemies = [];
    game.shardsArr = [];
    game.powerups = [];
    game.particles = [];
    game.floaters = [];
    game.score = 0;
    game.shards = 0;
    game.shardsCollected = 0;
    game.kills = 0;
    game.shotsFired = 0;
    game.shotsHit = 0;
    game.comboChain = 0;
    game.comboMul = 1;
    game.comboTimer = 0;
    game.boss = null;
    game.draftUsedOnce = {};
    game.state = 'card';
    game.cardText = 'MISSION BRIEF';
    game.cardSub = C.story.intro;
    game.stateTimer = 0;
    game._afterCard = () => startWave(1);
    Sound.ensure();
  };
  game.togglePause = function () {
    if (game.state === 'playing') {
      game.prevState = 'playing';
      game.state = 'paused';
    } else if (game.state === 'paused') {
      game.state = game.prevState || 'playing';
    }
  };
  game.applyDraft = applyDraft;
  game.update = update;
  game.startWave = startWave;
  game.accuracy = function () {
    return game.shotsFired ? Math.round((game.shotsHit / game.shotsFired) * 100) : 0;
  };

  return game;
}
