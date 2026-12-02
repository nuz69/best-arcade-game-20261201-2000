// render.js — every pixel of NARA'S STARLIGHT SALVAGE, drawn on canvas.
// No images, no fonts fetched: all art is vector shapes + system fonts,
// so the game runs with zero network requests.
'use strict';

const Render = {
  draw(ctx, game) {
    const C = CONFIG;
    ctx.save();
    // Screen shake.
    if (game.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
    }
    this.background(ctx, game);
    this.asteroids(ctx, game);
    this.shards(ctx, game);
    this.powerups(ctx, game);
    this.enemies(ctx, game);
    this.bullets(ctx, game);
    if (game.state === 'playing' || game.state === 'paused' || game.state === 'draft' || game.state === 'card') {
      this.player(ctx, game);
      this.pip(ctx, game);
    }
    this.particles(ctx, game);
    this.floaters(ctx, game);
    ctx.restore();

    // Red damage flash.
    if (game.flash > 0) {
      ctx.fillStyle = 'rgba(255,46,99,' + (game.flash * 0.22).toFixed(3) + ')';
      ctx.fillRect(0, 0, C.W, C.H);
    }

    if (game.state === 'playing' || game.state === 'paused' || game.state === 'draft' || game.state === 'card') {
      this.hud(ctx, game);
    }
    if (game.state === 'title') this.title(ctx, game);
    else if (game.state === 'card') this.card(ctx, game);
    else if (game.state === 'draft') this.draft(ctx, game);
    else if (game.state === 'paused') this.paused(ctx, game);
    else if (game.state === 'gameover') this.gameover(ctx, game);
    else if (game.state === 'victory') this.victory(ctx, game);
  },

  background(ctx, game) {
    const C = CONFIG;
    const g = ctx.createLinearGradient(0, 0, 0, C.H);
    g.addColorStop(0, '#070b1d');
    g.addColorStop(0.55, '#0d1230');
    g.addColorStop(1, '#120a24');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, C.W, C.H);
    // Nebula blobs.
    ctx.save();
    ctx.globalAlpha = 0.16;
    const blobs = [
      [220, 140, 260, '#27408b'], [1020, 110, 220, '#5b2a86'],
      [1080, 600, 280, '#123a5c'], [180, 600, 200, '#3a1c5c'],
    ];
    for (const [x, y, r, col] of blobs) {
      const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, col);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    // Stars (twinkle).
    for (const s of game.stars) {
      const a = 0.35 + 0.65 * Math.abs(Math.sin(s.tw));
      ctx.globalAlpha = a;
      ctx.fillStyle = '#dfe8ff';
      ctx.fillRect(s.x, s.y, s.size, s.size);
    }
    ctx.globalAlpha = 1;
  },

  asteroids(ctx, game) {
    ctx.save();
    ctx.fillStyle = '#2a2f4a';
    ctx.strokeStyle = '#4a5178';
    ctx.lineWidth = 2;
    for (const a of game.asteroids) {
      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.rotate(a.rot);
      ctx.beginPath();
      for (let i = 0; i < a.verts.length; i++) {
        const ang = (i / a.verts.length) * Math.PI * 2;
        const r = a.r * a.verts[i];
        if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
        else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  },

  player(ctx, game) {
    const p = game.player;
    if (p.dead) return;
    // Invulnerability blink.
    if (p.invuln > 0 && Math.floor(game.time * 12) % 2 === 0) return;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle + Math.PI / 2);
    // Engine flame.
    const flame = 10 + Math.random() * 8;
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.moveTo(-5, 12); ctx.lineTo(0, 12 + flame); ctx.lineTo(5, 12);
    ctx.closePath(); ctx.fill();
    // Hull: the Kestrel Dart.
    ctx.fillStyle = '#e8f1ff';
    ctx.strokeStyle = '#37b6ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -16); ctx.lineTo(11, 10); ctx.lineTo(4, 7); ctx.lineTo(0, 10);
    ctx.lineTo(-4, 7); ctx.lineTo(-11, 10);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Cockpit.
    ctx.fillStyle = '#37b6ff';
    ctx.beginPath(); ctx.arc(0, -4, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // Shield ring.
    if (game.time < p.shieldUntil) {
      ctx.save();
      ctx.strokeStyle = 'rgba(77,227,255,0.8)';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(p.x, p.y, 26 + Math.sin(game.time * 6) * 2, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    // Hull bar above the ship when damaged.
    if (p.hull < p.maxHull) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(p.x - 20, p.y - 30, 40, 5);
      ctx.fillStyle = p.hull > 30 ? '#7dff8a' : '#ff5d73';
      ctx.fillRect(p.x - 19, p.y - 29, 38 * (p.hull / p.maxHull), 3);
    }
  },

  pip(ctx, game) {
    const p = game.player;
    if (p.dead) return;
    const x = p.x + Math.cos(game.pipAngle) * CONFIG.pip.orbitRadius;
    const y = p.y + Math.sin(game.pipAngle) * CONFIG.pip.orbitRadius;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#ffe066';
    ctx.strokeStyle = '#b8860b';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#123';
    ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff5d73';
    ctx.beginPath(); ctx.arc(2.5, -2.5, 1.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  },

  enemies(ctx, game) {
    for (const e of game.enemies) {
      ctx.save();
      ctx.translate(e.x, e.y);
      const flash = e.flash > 0;
      if (e.type === 'mite') {
        ctx.rotate(e.angle);
        ctx.fillStyle = flash ? '#ffffff' : e.color;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const r = i % 2 === 0 ? e.radius + 5 : e.radius - 2;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#1a0b12';
        ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
      } else if (e.type === 'lurker') {
        ctx.rotate(Math.atan2(game.player.y - e.y, game.player.x - e.x));
        ctx.fillStyle = flash ? '#ffffff' : e.color;
        ctx.beginPath();
        ctx.moveTo(14, 0); ctx.lineTo(-10, 8); ctx.lineTo(-5, 0); ctx.lineTo(-10, -8);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#1a0b12';
        ctx.beginPath(); ctx.arc(3, 0, 2.5, 0, Math.PI * 2); ctx.fill();
      } else if (e.type === 'spitter') {
        ctx.fillStyle = flash ? '#ffffff' : e.color;
        ctx.beginPath(); ctx.arc(0, 0, e.radius, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#2a0a3a';
        ctx.lineWidth = 2;
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2 + 0.4;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * e.radius, Math.sin(a) * e.radius);
          ctx.lineTo(Math.cos(a) * (e.radius + 6), Math.sin(a) * (e.radius + 6));
          ctx.stroke();
        }
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1a0b12';
        ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill();
      } else if (e.type === 'splitter') {
        ctx.rotate(e.angle * 0.3);
        ctx.fillStyle = flash ? '#ffffff' : e.color;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          if (i === 0) ctx.moveTo(Math.cos(a) * e.radius, Math.sin(a) * e.radius);
          else ctx.lineTo(Math.cos(a) * e.radius, Math.sin(a) * e.radius);
        }
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(7,11,29,0.85)';
        ctx.beginPath(); ctx.arc(0, 0, e.radius * 0.45, 0, Math.PI * 2); ctx.fill();
      } else if (e.type === 'maw') {
        ctx.rotate(e.angle);
        // Outer shell: segmented ring.
        ctx.fillStyle = flash ? '#ffffff' : '#3d0a1e';
        ctx.beginPath(); ctx.arc(0, 0, e.radius, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = e.color;
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(0, 0, e.radius - 4, 0, Math.PI * 2); ctx.stroke();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          ctx.strokeStyle = e.color;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * (e.radius - 16), Math.sin(a) * (e.radius - 16));
          ctx.lineTo(Math.cos(a) * (e.radius - 2), Math.sin(a) * (e.radius - 2));
          ctx.stroke();
        }
        // Eye.
        ctx.fillStyle = '#ffe066';
        ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1a0b12';
        ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      // Small HP bar for tough enemies.
      if ((e.type === 'splitter' || e.type === 'spitter') && e.hp < e.maxHp) {
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(e.x - 16, e.y - e.radius - 10, 32, 4);
        ctx.fillStyle = '#ff5d73';
        ctx.fillRect(e.x - 15, e.y - e.radius - 9, 30 * (e.hp / e.maxHp), 2);
      }
    }
  },

  bullets(ctx, game) {
    for (const b of game.bullets) {
      ctx.save();
      ctx.fillStyle = b.pip ? '#ffe066' : '#aee6ff';
      ctx.shadowColor = '#37b6ff';
      ctx.shadowBlur = 8;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    for (const b of game.enemyBullets) {
      ctx.save();
      ctx.fillStyle = '#ff2e63';
      ctx.shadowColor = '#ff2e63';
      ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  },

  shards(ctx, game) {
    for (const s of game.shardsArr) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(game.time * 3 + s.x);
      ctx.fillStyle = '#ffe066';
      ctx.shadowColor = '#ffe066';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(0, -s.radius); ctx.lineTo(s.radius * 0.7, 0);
      ctx.lineTo(0, s.radius); ctx.lineTo(-s.radius * 0.7, 0);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  },

  powerups(ctx, game) {
    const colors = { spread: '#ff9d2e', rapid: '#4de3ff', shield: '#7dff8a', magnet: '#c86bff' };
    const glyphs = { spread: '✦', rapid: '»', shield: '◉', magnet: 'U' };
    for (const u of game.powerups) {
      ctx.save();
      ctx.translate(u.x, u.y);
      const pulse = 1 + Math.sin(game.time * 6) * 0.12;
      ctx.scale(pulse, pulse);
      ctx.fillStyle = 'rgba(7,11,29,0.85)';
      ctx.strokeStyle = colors[u.kind];
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, u.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = colors[u.kind];
      ctx.font = 'bold 13px Trebuchet MS, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(glyphs[u.kind], 0, 1);
      ctx.restore();
    }
  },

  particles(ctx, game) {
    for (const pt of game.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
  },

  floaters(ctx, game) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 14px Trebuchet MS, sans-serif';
    for (const f of game.floaters) {
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  },

  hud(ctx, game) {
    const C = CONFIG;
    const p = game.player;
    ctx.save();
    // Top bar backdrop.
    ctx.fillStyle = 'rgba(4,7,20,0.62)';
    ctx.fillRect(0, 0, C.W, 54);
    ctx.fillStyle = '#37b6ff';
    ctx.fillRect(0, 54, C.W, 2);

    // Lives — top-left corner, little ships.
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#8fa8d8';
    ctx.font = 'bold 12px Trebuchet MS, sans-serif';
    ctx.fillText('LIVES', 16, 14);
    for (let i = 0; i < Math.max(p.lives, 0); i++) {
      const x = 24 + i * 24;
      ctx.save();
      ctx.translate(x, 36);
      ctx.fillStyle = i < p.lives ? '#e8f1ff' : 'rgba(232,241,255,0.2)';
      ctx.beginPath();
      ctx.moveTo(0, -8); ctx.lineTo(6, 6); ctx.lineTo(0, 3); ctx.lineTo(-6, 6);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    // Hull bar under the lives.
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(16, 46, 110, 6);
    ctx.fillStyle = p.hull > 30 ? '#7dff8a' : '#ff5d73';
    ctx.fillRect(17, 47, 108 * Math.max(0, p.hull / p.maxHull), 4);

    // Score — top-center, big.
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8fa8d8';
    ctx.font = 'bold 12px Trebuchet MS, sans-serif';
    ctx.fillText('SCORE', C.W / 2, 14);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px Trebuchet MS, sans-serif';
    ctx.fillText(String(game.score).padStart(6, '0'), C.W / 2, 34);
    // Combo under the score.
    if (game.comboMul > 1) {
      ctx.fillStyle = '#ffe066';
      ctx.font = 'bold 13px Trebuchet MS, sans-serif';
      ctx.fillText('COMBO x' + game.comboMul, C.W / 2, 52 - 4 + 12);
    }

    // Wave — top-right corner.
    ctx.textAlign = 'right';
    ctx.fillStyle = '#8fa8d8';
    ctx.font = 'bold 12px Trebuchet MS, sans-serif';
    ctx.fillText('WAVE', C.W - 16, 14);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px Trebuchet MS, sans-serif';
    ctx.fillText(game.wave + ' / ' + C.totalWaves, C.W - 16, 34);

    // Shards + active power-ups — bottom-left.
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffe066';
    ctx.font = 'bold 15px Trebuchet MS, sans-serif';
    ctx.fillText('◆ ' + game.shards + ' salvage', 16, C.H - 34);
    ctx.fillStyle = '#8fa8d8';
    ctx.font = '12px Trebuchet MS, sans-serif';
    ctx.fillText('25 shards = +10 hull', 16, C.H - 16);
    // Power-up timers, bottom-right.
    const act = [];
    if (game.time < p.spreadUntil) act.push('SPREAD ' + Math.ceil(p.spreadUntil - game.time) + 's');
    if (game.time < p.rapidUntil) act.push('RAPID ' + Math.ceil(p.rapidUntil - game.time) + 's');
    if (game.time < p.shieldUntil) act.push('SHIELD ' + Math.ceil(p.shieldUntil - game.time) + 's');
    if (game.time < p.magnetUntil) act.push('MAGNET ' + Math.ceil(p.magnetUntil - game.time) + 's');
    if (p.pipLevel > 1) act.push('PIP Lv' + p.pipLevel);
    if (act.length) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#4de3ff';
      ctx.font = 'bold 13px Trebuchet MS, sans-serif';
      ctx.fillText(act.join('  ·  '), C.W - 16, C.H - 16);
    }

    // Boss HP bar.
    if (game.boss) {
      const b = game.boss;
      const bw = 420;
      const bx = (C.W - bw) / 2;
      const by = 66;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff2e63';
      ctx.font = 'bold 13px Trebuchet MS, sans-serif';
      ctx.fillText('THE MAW', C.W / 2, by + 8);
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(bx, by + 16, bw, 10);
      ctx.fillStyle = '#ff2e63';
      ctx.fillRect(bx + 1, by + 17, (bw - 2) * Math.max(0, b.hp / b.maxHp), 8);
      ctx.strokeStyle = '#ff8fab';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx, by + 16, bw, 10);
    }
    ctx.restore();
  },

  panel(ctx, x, y, w, h) {
    ctx.save();
    ctx.fillStyle = 'rgba(4,7,20,0.88)';
    ctx.strokeStyle = '#37b6ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 14);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  },

  title(ctx, game) {
    const C = CONFIG;
    ctx.save();
    ctx.fillStyle = 'rgba(4,7,20,0.55)';
    ctx.fillRect(0, 0, C.W, C.H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#37b6ff';
    ctx.font = 'bold 15px Trebuchet MS, sans-serif';
    ctx.fillText('A  N  A R C A D E  S A L V A G E  R U N', C.W / 2, 118);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px Trebuchet MS, sans-serif';
    ctx.fillText("NARA'S", C.W / 2, 182);
    ctx.fillStyle = '#ffe066';
    ctx.fillText('STARLIGHT SALVAGE', C.W / 2, 246);
    ctx.fillStyle = '#c8d6f2';
    ctx.font = '16px Trebuchet MS, sans-serif';
    const lines = [
      'The freighter KESTREL went silent in the Shatter Belt.',
      'Pilot Nara Voss and her drone Pip are going in to salvage the core —',
      'but the Void Mites got there first. Clear 10 waves. Break the Maw.',
    ];
    lines.forEach((l, i) => ctx.fillText(l, C.W / 2, 292 + i * 24));
    // Controls box.
    this.panel(ctx, C.W / 2 - 330, 380, 660, 108);
    ctx.fillStyle = '#8fa8d8';
    ctx.font = 'bold 13px Trebuchet MS, sans-serif';
    ctx.fillText('HOW TO FLY', C.W / 2, 404);
    ctx.fillStyle = '#ffffff';
    ctx.font = '15px Trebuchet MS, sans-serif';
    ctx.fillText('WASD / ARROWS — fly      MOUSE — aim      HOLD CLICK / SPACE — fire', C.W / 2, 432);
    ctx.fillText('Collect ◆ salvage (25 = +10 hull)   ·   Pick 1 upgrade between waves', C.W / 2, 458);
    ctx.fillStyle = '#7dff8a';
    ctx.font = 'bold 17px Trebuchet MS, sans-serif';
    ctx.fillText('CLICK OR PRESS ENTER TO LAUNCH  —  P pause  ·  M mute', C.W / 2, 528);
    ctx.fillStyle = '#8fa8d8';
    ctx.font = '13px Trebuchet MS, sans-serif';
    ctx.fillText('10 waves · 5 enemy types · 2 Maw bosses · Pip the drone fights beside you', C.W / 2, 560);
    ctx.fillText('An original game — art, sound, story and names are all our own.', C.W / 2, 584);
    ctx.restore();
  },

  card(ctx, game) {
    const C = CONFIG;
    ctx.save();
    ctx.fillStyle = 'rgba(4,7,20,0.45)';
    ctx.fillRect(0, 0, C.W, C.H);
    this.panel(ctx, C.W / 2 - 380, C.H / 2 - 90, 760, 180);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe066';
    ctx.font = 'bold 34px Trebuchet MS, sans-serif';
    ctx.fillText(game.cardText, C.W / 2, C.H / 2 - 32);
    ctx.fillStyle = '#ffffff';
    ctx.font = '17px Trebuchet MS, sans-serif';
    this.wrap(ctx, game.cardSub, C.W / 2, C.H / 2 + 8, 700, 24);
    ctx.restore();
  },

  draft(ctx, game) {
    const C = CONFIG;
    ctx.save();
    ctx.fillStyle = 'rgba(4,7,20,0.6)';
    ctx.fillRect(0, 0, C.W, C.H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe066';
    ctx.font = 'bold 30px Trebuchet MS, sans-serif';
    ctx.fillText('WAVE ' + game.wave + ' CLEAR — CHOOSE AN UPGRADE', C.W / 2, 130);
    ctx.fillStyle = '#c8d6f2';
    ctx.font = '15px Trebuchet MS, sans-serif';
    ctx.fillText('Pip is already welding. Pick one — the belt will not wait.', C.W / 2, 160);
    const cw = 300, ch = 210, gap = 30;
    const total = cw * 3 + gap * 2;
    const x0 = (C.W - total) / 2;
    const y0 = 210;
    game.draftChoices.forEach((choice, i) => {
      const x = x0 + i * (cw + gap);
      this.panel(ctx, x, y0, cw, ch);
      ctx.fillStyle = '#37b6ff';
      ctx.font = 'bold 15px Trebuchet MS, sans-serif';
      ctx.fillText('[' + (i + 1) + ']', x + cw / 2, y0 + 34);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 19px Trebuchet MS, sans-serif';
      this.wrap(ctx, choice.name, x + cw / 2, y0 + 72, cw - 30, 24);
      ctx.fillStyle = '#c8d6f2';
      ctx.font = '15px Trebuchet MS, sans-serif';
      this.wrap(ctx, choice.label, x + cw / 2, y0 + 122, cw - 30, 22);
      ctx.fillStyle = '#8fa8d8';
      ctx.font = '13px Trebuchet MS, sans-serif';
      ctx.fillText('click or press ' + (i + 1), x + cw / 2, y0 + ch - 22);
    });
    ctx.fillStyle = '#8fa8d8';
    ctx.font = '14px Trebuchet MS, sans-serif';
    ctx.fillText('Score ' + game.score.toLocaleString() + '  ·  Wave ' + game.wave + '/' + C.totalWaves +
      '  ·  Lives ' + game.player.lives + '  ·  Salvage ' + game.shards, C.W / 2, 480);
    ctx.restore();
  },

  paused(ctx, game) {
    const C = CONFIG;
    ctx.save();
    ctx.fillStyle = 'rgba(4,7,20,0.65)';
    ctx.fillRect(0, 0, C.W, C.H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px Trebuchet MS, sans-serif';
    ctx.fillText('PAUSED', C.W / 2, C.H / 2 - 10);
    ctx.fillStyle = '#c8d6f2';
    ctx.font = '16px Trebuchet MS, sans-serif';
    ctx.fillText('Press P to keep flying', C.W / 2, C.H / 2 + 28);
    ctx.restore();
  },

  statsLines(game) {
    return [
      'Final score  ' + game.score.toLocaleString(),
      'Waves cleared  ' + Math.min(game.wave, CONFIG.totalWaves) + ' / ' + CONFIG.totalWaves,
      'Kills  ' + game.kills + '   ·   Accuracy  ' + game.accuracy() + '%',
      'Salvage collected  ' + game.shardsCollected + ' shards',
      'Time in the belt  ' + Math.floor(game.time / 60) + ':' + String(Math.floor(game.time % 60)).padStart(2, '0'),
    ];
  },

  gameover(ctx, game) {
    const C = CONFIG;
    ctx.save();
    ctx.fillStyle = 'rgba(20,4,12,0.72)';
    ctx.fillRect(0, 0, C.W, C.H);
    this.panel(ctx, C.W / 2 - 360, 150, 720, 380);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5d73';
    ctx.font = 'bold 46px Trebuchet MS, sans-serif';
    ctx.fillText('THE DART IS DOWN', C.W / 2, 216);
    ctx.fillStyle = '#c8d6f2';
    ctx.font = '15px Trebuchet MS, sans-serif';
    ctx.fillText('The mites keep the Kestrel tonight. Nara will be back — she always is.', C.W / 2, 248);
    ctx.fillStyle = '#8fa8d8';
    ctx.font = 'bold 13px Trebuchet MS, sans-serif';
    ctx.fillText('FINAL SCORE', C.W / 2, 292);
    ctx.fillStyle = '#ffe066';
    ctx.font = 'bold 52px Trebuchet MS, sans-serif';
    ctx.fillText(game.score.toLocaleString(), C.W / 2, 346);
    ctx.fillStyle = '#ffffff';
    ctx.font = '16px Trebuchet MS, sans-serif';
    this.statsLines(game).slice(1).forEach((l, i) => ctx.fillText(l, C.W / 2, 388 + i * 24));
    ctx.fillStyle = '#7dff8a';
    ctx.font = 'bold 17px Trebuchet MS, sans-serif';
    ctx.fillText('PRESS R TO FLY AGAIN', C.W / 2, 500);
    ctx.restore();
  },

  victory(ctx, game) {
    const C = CONFIG;
    ctx.save();
    ctx.fillStyle = 'rgba(4,20,10,0.72)';
    ctx.fillRect(0, 0, C.W, C.H);
    this.panel(ctx, C.W / 2 - 360, 140, 720, 400);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#7dff8a';
    ctx.font = 'bold 42px Trebuchet MS, sans-serif';
    ctx.fillText('KESTREL CORE SECURED', C.W / 2, 206);
    ctx.fillStyle = '#c8d6f2';
    ctx.font = '15px Trebuchet MS, sans-serif';
    this.wrap(ctx, CONFIG.story.victory, C.W / 2, 240, 640, 22);
    ctx.fillStyle = '#8fa8d8';
    ctx.font = 'bold 13px Trebuchet MS, sans-serif';
    ctx.fillText('FINAL SCORE', C.W / 2, 306);
    ctx.fillStyle = '#ffe066';
    ctx.font = 'bold 52px Trebuchet MS, sans-serif';
    ctx.fillText(game.score.toLocaleString(), C.W / 2, 360);
    ctx.fillStyle = '#ffffff';
    ctx.font = '16px Trebuchet MS, sans-serif';
    this.statsLines(game).slice(1).forEach((l, i) => ctx.fillText(l, C.W / 2, 402 + i * 24));
    ctx.fillStyle = '#7dff8a';
    ctx.font = 'bold 17px Trebuchet MS, sans-serif';
    ctx.fillText('PRESS R TO FLY AGAIN', C.W / 2, 514);
    ctx.restore();
  },

  wrap(ctx, text, cx, y, maxW, lineH) {
    const words = String(text).split(' ');
    const lines = [];
    let line = '';
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && line) {
        lines.push(line);
        line = w;
      } else line = test;
    }
    if (line) lines.push(line);
    lines.forEach((l, i) => ctx.fillText(l, cx, y + i * lineH));
  },
};
