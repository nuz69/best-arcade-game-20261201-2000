// sound.js — all sounds are synthesized with WebAudio oscillators.
// No audio files ship with the game; nothing is fetched at runtime.
// The context is created on the first user gesture (browsers require it)
// and every call is guarded, so the game never crashes headless.
'use strict';

const Sound = {
  ctx: null,
  muted: false,
  _noiseBuf: null,

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const len = this.ctx.sampleRate * 0.3;
      this._noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this._noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    } catch (e) { /* headless or blocked: stay silent */ }
  },

  _tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type || 'square';
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t + dur);
      gain.gain.setValueAtTime(vol || 0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch (e) { /* ignore */ }
  },

  _noise(dur, vol, filterFreq) {
    if (!this.ctx || this.muted || !this._noiseBuf) return;
    try {
      const t = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this._noiseBuf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = filterFreq || 1200;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol || 0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(filter).connect(gain).connect(this.ctx.destination);
      src.start(t);
      src.stop(t + dur + 0.02);
    } catch (e) { /* ignore */ }
  },

  shoot() { this._tone(880, 0.07, 'square', 0.045, 320); },
  enemyDie() { this._noise(0.18, 0.10, 900); this._tone(220, 0.15, 'sawtooth', 0.06, 60); },
  playerHit() { this._noise(0.25, 0.16, 500); this._tone(140, 0.3, 'sawtooth', 0.10, 40); },
  shard() { this._tone(1320, 0.06, 'sine', 0.06, 1760); },
  powerup() { this._tone(523, 0.09, 'sine', 0.08); setTimeout(() => this._tone(784, 0.12, 'sine', 0.08), 80); },
  waveClear() {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this._tone(f, 0.14, 'triangle', 0.09), i * 90));
  },
  bossAlarm() { this._tone(98, 0.5, 'sawtooth', 0.12, 65); setTimeout(() => this._tone(98, 0.5, 'sawtooth', 0.12, 65), 550); },
  gameOver() {
    [392, 330, 262, 196].forEach((f, i) => setTimeout(() => this._tone(f, 0.25, 'triangle', 0.10), i * 180));
  },
  victory() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => setTimeout(() => this._tone(f, 0.2, 'triangle', 0.10), i * 110));
  },
  click() { this._tone(660, 0.05, 'sine', 0.05); },
  toggleMute() { this.muted = !this.muted; return this.muted; },
};
