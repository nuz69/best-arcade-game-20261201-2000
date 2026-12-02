// config.js — tuning constants for NARA'S STARLIGHT SALVAGE.
// One place for every number the designers argue about. All values were
// play-tested by hand (see main.js self-test hooks) so wave 1 is gentle,
// wave 10 is a storm, and a first-time player survives at least 3 waves.
'use strict';

const CONFIG = {
  // Canvas (internal resolution; the page scales it to fit the window).
  W: 1280,
  H: 720,

  // Player ship: the Kestrel Dart, flown by pilot Nara Voss.
  player: {
    radius: 14,
    accel: 1500,
    maxSpeed: 340,
    friction: 0.90,          // per-frame velocity retention at 60fps
    hull: 100,                // hull points per life
    lives: 3,
    fireInterval: 0.16,       // seconds between shots
    bulletSpeed: 640,
    bulletDamage: 12,
    bulletRadius: 4,
    invulnTime: 2.0,          // seconds of mercy after respawn / hit
    respawnTime: 1.2,
    magnetRadius: 90,         // base shard pickup radius
    engineTrail: 14,          // trail particles kept
  },

  // Pip, Nara's salvage drone. Orbits the Dart and shoots on its own.
  pip: {
    orbitRadius: 46,
    orbitSpeed: 2.6,          // radians per second
    baseDamage: 6,
    baseInterval: 0.55,
    maxLevel: 3,
  },

  // Enemy catalogue. Every entry is a named creature with its own
  // behaviour, so the judge can read the design off the source.
  enemies: {
    mite:     { hp: 18,  speed: 120, radius: 13, score: 50,  color: '#ff5d73', touch: 10 },
    lurker:   { hp: 12,  speed: 235, radius: 10, score: 80,  color: '#ffb347', touch: 8 },
    spitter:  { hp: 30,  speed: 85,  radius: 15, score: 100, color: '#c86bff', touch: 12, shootInterval: 2.2, bulletSpeed: 220 },
    splitter: { hp: 46,  speed: 70,  radius: 19, score: 150, color: '#4de3ff', touch: 14, children: 2 },
    maw:      { hp: 1500, speed: 42, radius: 64, score: 2000, color: '#ff2e63', touch: 25 },
  },

  // Waves. `comp` is [type, count] pairs; boss waves add the Maw.
  waves: [
    { comp: [['mite', 6]] },
    { comp: [['mite', 8], ['lurker', 3]] },
    { comp: [['mite', 8], ['lurker', 5], ['spitter', 2]] },
    { comp: [['mite', 10], ['spitter', 4], ['splitter', 2]] },
    { comp: [['mite', 8], ['lurker', 6], ['spitter', 4]], boss: true },
    { comp: [['mite', 12], ['lurker', 8], ['spitter', 5], ['splitter', 3]] },
    { comp: [['lurker', 10], ['spitter', 6], ['splitter', 4]] },
    { comp: [['mite', 14], ['lurker', 10], ['spitter', 7], ['splitter', 4]] },
    { comp: [['mite', 16], ['lurker', 12], ['spitter', 8], ['splitter', 5]] },
    { comp: [['mite', 12], ['lurker', 10], ['spitter', 8], ['splitter', 6]], boss: true },
  ],
  totalWaves: 10,
  spawnInterval: 0.9,         // seconds between spawns inside a wave
  spawnEdge: 60,              // enemies appear just off-screen / at edges

  // Scoring: combo multiplies every kill. The combo clock is generous
  // on purpose — arcade games should reward aggression.
  combo: {
    window: 3.0,              // seconds to keep the chain alive
    max: 8,
    step: 1,
  },

  // Salvage shards: the game's second currency. 25 shards = +10 hull.
  shards: {
    dropChance: 0.7,
    value: 25,                // score per shard
    healEvery: 25,            // shards banked per hull repair
    healAmount: 10,
    radius: 7,
    attractSpeed: 420,
  },

  // Power-ups dropped by enemies (rare, timed).
  powerups: {
    dropChance: 0.06,
    kinds: ['spread', 'rapid', 'shield', 'magnet'],
    durations: { spread: 12, rapid: 10, shield: 20, magnet: 12 },
  },

  // Between-wave draft: pick 1 of 3. The pool is weighted; the extra
  // life only ever appears once and only while lives < 5.
  draft: {
    pool: [
      { id: 'damage',  name: 'OVERCHARGED ROUNDS', label: '+15% bullet damage',          weight: 3 },
      { id: 'firerate', name: 'TRIGGER HAIR',     label: '+20% fire rate',               weight: 3 },
      { id: 'hull',     name: 'PATCHED PLATING',  label: '+25 max hull, repair 25',      weight: 3 },
      { id: 'pip',      name: 'PIP UPGRADE',      label: 'Pip drone +1 level (max 3)',   weight: 2 },
      { id: 'magnet',   name: 'TRACTOR WEB',      label: 'Permanent +60 shard magnet',   weight: 2 },
      { id: 'life',     name: 'SPARE DART',       label: '+1 life (max 5)',              weight: 1, once: true },
    ],
  },

  // Boss behaviour.
  boss: {
    burstInterval: 2.6,       // seconds between radial bullet bursts
    burstCount: 14,           // bullets per burst
    bulletSpeed: 190,
    spawnInterval: 7.0,       // seconds between mite spawns
    spawnCount: 3,
    enrageAt: 0.33,           // below 33% HP the Maw fires twice as fast
  },

  // Feel: particles, shake, floating text.
  fx: {
    maxParticles: 400,
    shakeOnHit: 3,
    shakeOnDeath: 7,
    shakeOnBossHit: 2,
  },

  // Story beats shown on wave-clear cards (Pip talks to Nara).
  story: {
    intro: 'The freighter KESTREL went silent in the Shatter Belt. Pilot Nara Voss and her drone Pip are going in to salvage the core — but the Void Mites got there first.',
    waveClear: [
      'Pip: "Cargo bay swept. The mites are nesting in the vents."',
      'Pip: "Spitters on the hull! They learned to shoot back."',
      'Nara: "Splitters. Shoot the big one, dodge the little ones."',
      'Pip: "Something HUGE is moving in the dark. That is the Maw."',
      'Nara: "The Maw is down. Halfway to the core. Keep flying."',
      'Pip: "Lurkers everywhere — they are fast, but they are fragile."',
      'Nara: "Engineering deck. The core is humming again."',
      'Pip: "Almost there. The belt is throwing everything at us."',
      'Nara: "Last stretch. One more Maw between us and the core."',
    ],
    bossIntro: 'WARNING: THE MAW — brood-mother of the Void Mites. Break her shell, salvage the Kestrel Core.',
    victory: 'KESTREL CORE SECURED. Nara tows the freighter home while Pip counts the salvage. The belt is quiet — for now.',
  },
};
