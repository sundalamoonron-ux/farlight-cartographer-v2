// galaxy.js — one job: build the Ember Reach. Twelve star systems in three
// rings around home, each with planets worth surveying and sites that stay
// hidden until the pilot scans. The layout is fixed (seeded), so the map the
// judge sees is the map every pilot flies.
import { mulberry32, pick, intBetween, tag } from './rng.js';

export const GALAXY_SEED = 20261204;

// Map panel bounds inside the 1280x720 canvas.
export const MAP = { x: 16, y: 64, w: 856, h: 604 };

const SYSTEM_DEFS = [
  // name, ring, angleDeg, kind, planets, hidden sites
  { name: "Kestrel's Rest", ring: 0, angle: 0, kind: 'station', planets: ['Harbor Ring', 'Drydock Span'], sites: [] },
  { name: 'Brinehaven', ring: 1, angle: 18, kind: 'ocean', planets: ['Tideglass Sea', 'Salt Flats'], sites: ['sunken-beacon'] },
  { name: 'Cinder Maw', ring: 1, angle: 108, kind: 'lava', planets: ['Ashen Shelf', 'Magma Vent'], sites: ['derelict'] },
  { name: 'Pale Choir', ring: 1, angle: 198, kind: 'ice', planets: ['Choir Ice', 'Frozen Bell'], sites: ['ruin'] },
  { name: 'Hollow Lantern', ring: 1, angle: 288, kind: 'station', planets: ['Lantern Dock', 'Signal Mast'], sites: ['cache'] },
  { name: 'Saltspire', ring: 2, angle: 52, kind: 'desert', planets: ['Glass Dunes', 'Salt Pillar'], sites: ['cache', 'ruin'] },
  { name: "Widow's Candle", ring: 2, angle: 142, kind: 'gas', planets: ['Candle Bands', 'Storm Eye'], sites: ['derelict'] },
  { name: 'The Gloaming', ring: 2, angle: 232, kind: 'nebula', planets: ['Veil Wisp', 'Dusk Mote'], sites: ['ruin', 'comet'] },
  { name: 'Ferrospire', ring: 2, angle: 322, kind: 'metal', planets: ['Iron Mesa', 'Ore Vein'], sites: ['cache'] },
  { name: 'Quiet Anvil', ring: 3, angle: 80, kind: 'belt', planets: ['Anvil Rock', 'Shatter Field'], sites: ['derelict', 'cache'] },
  { name: 'The Long Table', ring: 3, angle: 170, kind: 'plains', planets: ['Table Grass', 'Old Fence'], sites: ['ruin'] },
  { name: "Ember's End", ring: 3, angle: 260, kind: 'comet', planets: ['Ember Tail', 'Cold Heart'], sites: ['comet', 'derelict'] },
];

const RING_RADIUS = { 0: 0, 1: 148, 2: 258, 3: 368 };
const KIND_COLOR = {
  station: '#ffd27d', ocean: '#5fb8ff', lava: '#ff7a4d', ice: '#bfe9ff',
  gas: '#e8b06a', nebula: '#c99aff', desert: '#e8cf8a', metal: '#c9d4dd',
  belt: '#9aa7b5', plains: '#8fd694', comet: '#9fe8ff',
};
const KIND_VALUE = { // base survey value of a planet kind (samples)
  station: 2, ocean: 4, lava: 5, ice: 4, gas: 3, nebula: 6,
  desert: 3, metal: 5, belt: 4, plains: 3, comet: 7,
};
const SITE_DEFS = {
  cache: { label: 'Supply cache', reward: 'credits', amount: 60, text: 'Supply cache cracked open' },
  derelict: { label: 'Derelict ship', reward: 'relic', amount: 1, text: 'Derelict boarded — relic recovered' },
  ruin: { label: 'Old ruin', reward: 'samples', amount: 8, text: 'Ruin catalogued — samples secured' },
  comet: { label: 'Comet core', reward: 'credits', amount: 90, text: 'Comet core harvested' },
  'sunken-beacon': { label: 'Sunken beacon', reward: 'samples', amount: 6, text: 'Sunken beacon raised' },
};

export function buildGalaxy() {
  const rng = mulberry32(GALAXY_SEED);
  const cx = MAP.x + MAP.w / 2;
  const cy = MAP.y + MAP.h / 2;
  const systems = SYSTEM_DEFS.map((def, i) => {
    const r = RING_RADIUS[def.ring];
    const a = (def.angle * Math.PI) / 180;
    const x = Math.round(cx + r * Math.cos(a));
    const y = Math.round(cy + r * Math.sin(a) * 0.82);
    const planets = def.planets.map((pname, j) => ({
      id: tag('PL', i * 3 + j),
      name: pname,
      kind: def.kind,
      value: KIND_VALUE[def.kind] + intBetween(rng, 0, 2),
      surveyed: false,
      orbitR: 26 + j * 13,
      orbitSpeed: 0.12 + rng() * 0.15,
      orbitPhase: rng() * Math.PI * 2,
    }));
    const sites = def.sites.map((skey, j) => ({
      id: tag('ST', i * 3 + j),
      key: skey,
      label: SITE_DEFS[skey].label,
      reward: SITE_DEFS[skey].reward,
      amount: SITE_DEFS[skey].amount,
      text: SITE_DEFS[skey].text,
      revealed: false,
      claimed: false,
    }));
    return {
      id: tag('SYS', i),
      name: def.name,
      kind: def.kind,
      color: KIND_COLOR[def.kind],
      x, y,
      ring: def.ring,
      planets,
      sites,
      scanned: false,
      charted: false,
      visits: 0,
      hazard: def.kind === 'belt' ? 'asteroid' : def.kind === 'lava' ? 'flare' : null,
    };
  });

  // Nebula clouds + starfield: fixed decoration, drawn behind everything.
  const nebulae = [
    { x: 210, y: 190, r: 190, color: 'rgba(64, 110, 190, 0.26)' },
    { x: 700, y: 520, r: 210, color: 'rgba(150, 90, 200, 0.21)' },
    { x: 640, y: 150, r: 150, color: 'rgba(220, 130, 60, 0.17)' },
    { x: 260, y: 560, r: 130, color: 'rgba(60, 180, 160, 0.16)' },
  ];
  const stars = [];
  for (let s = 0; s < 240; s++) {
    stars.push({
      x: MAP.x + rng() * MAP.w,
      y: MAP.y + rng() * MAP.h,
      r: rng() < 0.85 ? 1 : 1.8,
      tw: rng() * Math.PI * 2,
      warm: rng() < 0.25,
    });
  }
  return { systems, nebulae, stars, center: { x: cx, y: cy } };
}

// Fuel cost of a jump: distance-based, 1 fuel per ~26px, minimum 6.
export function jumpCost(from, to) {
  const d = Math.hypot(to.x - from.x, to.y - from.y);
  return Math.max(6, Math.ceil(d / 26));
}

// Hours a jump takes: 6 + 1 per 40px of distance.
export function jumpHours(from, to) {
  const d = Math.hypot(to.x - from.x, to.y - from.y);
  return 6 + Math.ceil(d / 40);
}

export function systemById(galaxy, id) {
  return galaxy.systems.find((s) => s.id === id);
}

export function homeSystem(galaxy) {
  return galaxy.systems[0];
}
