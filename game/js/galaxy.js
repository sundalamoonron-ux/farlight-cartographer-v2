// galaxy.js — builds the Ember Reach: one star system worth rescuing in.
// One job: given a seed, lay out the sun, planets, stations, stranded ships,
// debris fields, cargo caches and anomalies. Nothing here moves; main.js does.
import { mulberry32, roll, rollInt, pick } from './rng.js';

export const WORLD = { w: 4200, h: 3200 };

const STRANDED_NAMES = [
  'SS Meridian', 'FV Lowtide', 'MS Cartwright', 'SS Vireo Queen',
  'FV Dustline', 'MS Harrow', 'SS Palefire', 'FV Brine',
  'MS Gullwing', 'SS Northlight',
];

const CACHE_NAMES = ['Med-kit pod', 'Fuel drum', 'Spare gyro', 'Ration crate', 'O2 scrubber', 'Nav core'];

export function buildSystem(seed) {
  const rand = mulberry32(seed);
  const sun = { x: WORLD.w / 2, y: WORLD.h / 2, r: 230, name: 'Ember' };

  const planets = [
    { name: 'Cinder', x: 1180, y: 1060, r: 96, color: '#b4552d', ring: false, orbit: 0 },
    { name: 'Vireo', x: 3150, y: 2050, r: 132, color: '#2d7fb4', ring: false, orbit: 0 },
    { name: 'Hollow', x: 3300, y: 620, r: 84, color: '#9fc4d8', ring: true, orbit: 0 },
  ];

  const stations = [
    { name: 'Haven Ring', x: 2950, y: 1780, r: 70, fuelPrice: 2, repairPrice: 3 },
    { name: 'Cinder Dock', x: 1420, y: 1330, r: 64, fuelPrice: 3, repairPrice: 2 },
  ];

  // Stranded ships: far from stations pays more, and the clock is always ticking.
  const beacons = STRANDED_NAMES.map((name, i) => {
    const angle = (i / STRANDED_NAMES.length) * Math.PI * 2 + roll(rand, -0.3, 0.3);
    const dist = roll(rand, 950, 1750);
    const x = Math.max(220, Math.min(WORLD.w - 220, sun.x + Math.cos(angle) * dist));
    const y = Math.max(220, Math.min(WORLD.h - 220, sun.y + Math.sin(angle) * dist));
    const nearest = Math.min(...stations.map((s) => Math.hypot(s.x - x, s.y - y)));
    const maxO2 = rollInt(rand, 100, 180);
    return {
      id: i, name, x, y,
      o2: maxO2, maxO2,
      crew: rollInt(rand, 1, 4),
      payout: 120 + Math.round(nearest / 12),
      revealed: false, rescued: false, lost: false,
      drift: roll(rand, 0, Math.PI * 2),
      blink: roll(rand, 0, 1),
    };
  });

  // Debris fields: clusters of tumbling rock that dent the hull.
  const asteroids = [];
  const fieldCenters = [
    { x: 900, y: 2300 }, { x: 3400, y: 1200 }, { x: 2100, y: 2900 },
  ];
  for (const c of fieldCenters) {
    const n = rollInt(rand, 9, 13);
    for (let i = 0; i < n; i++) {
      asteroids.push({
        x: c.x + roll(rand, -260, 260),
        y: c.y + roll(rand, -220, 220),
        r: roll(rand, 14, 42),
        rot: roll(rand, 0, Math.PI * 2),
        spin: roll(rand, -0.4, 0.4),
        verts: Array.from({ length: 7 }, () => roll(rand, 0.7, 1.25)),
      });
    }
  }

  // Cargo caches: small finds that keep a run alive.
  const caches = CACHE_NAMES.map((name, i) => ({
    id: i, name,
    x: roll(rand, 300, WORLD.w - 300),
    y: roll(rand, 300, WORLD.h - 300),
    kind: pick(rand, ['fuel', 'credits', 'repair']),
    taken: false,
    bob: roll(rand, 0, Math.PI * 2),
  }));

  // Anomalies: rare, rich, and worth the detour.
  const anomalies = [
    { id: 0, name: 'Whisper signal', x: 700, y: 700, found: false, payout: 220 },
    { id: 1, name: 'Dead beacon array', x: 3700, y: 2600, found: false, payout: 260 },
  ];

  // Starfield: three parallax layers, fixed for the seed.
  const stars = [];
  for (let layer = 0; layer < 3; layer++) {
    for (let i = 0; i < 90 + layer * 40; i++) {
      stars.push({
        x: roll(rand, 0, WORLD.w), y: roll(rand, 0, WORLD.h),
        layer, size: roll(rand, 0.6, 1.4 + layer * 0.5),
        tw: roll(rand, 0, Math.PI * 2),
      });
    }
  }

  return { sun, planets, stations, beacons, asteroids, caches, anomalies, stars, seed };
}

// Distance from a point to the nearest station (for payouts and hints).
export function nearestStation(stations, x, y) {
  let best = stations[0];
  let bd = Infinity;
  for (const s of stations) {
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bd) { bd = d; best = s; }
  }
  return { station: best, dist: bd };
}
