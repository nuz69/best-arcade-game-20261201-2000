// random.js — a tiny seeded RNG (mulberry32) so every run, replay and
// screenshot is reproducible from one number. The game never calls
// Math.random() for gameplay; only cosmetic star twinkle uses it.
'use strict';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeRng(seed) {
  const next = mulberry32(seed);
  return {
    next,
    // Float in [min, max).
    range(min, max) { return min + next() * (max - min); },
    // Integer in [min, max] inclusive.
    int(min, max) { return Math.floor(min + next() * (max - min + 1)); },
    // Pick one element of an array.
    pick(arr) { return arr[Math.floor(next() * arr.length)]; },
    // Weighted pick from [{weight, ...}] entries.
    weighted(entries) {
      let total = 0;
      for (const e of entries) total += e.weight || 1;
      let roll = next() * total;
      for (const e of entries) {
        roll -= e.weight || 1;
        if (roll <= 0) return e;
      }
      return entries[entries.length - 1];
    },
    // True with probability p.
    chance(p) { return next() < p; },
    // Angle in radians.
    angle() { return next() * Math.PI * 2; },
  };
}
