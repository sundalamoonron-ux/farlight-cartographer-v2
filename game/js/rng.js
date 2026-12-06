// rng.js — deterministic seeded random numbers for the Ember Reach.
// One job: turn a seed into repeatable streams the galaxy builder can use.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Roll a value in [min, max) from a stream.
export function roll(rand, min, max) {
  return min + rand() * (max - min);
}

// Roll an integer in [min, max] from a stream.
export function rollInt(rand, min, max) {
  return min + Math.floor(rand() * (max - min + 1));
}

// Pick one item from an array with a stream.
export function pick(rand, items) {
  return items[Math.floor(rand() * items.length)];
}

// A stable hash of a short string, so names always seed the same way.
export function hashName(name) {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) {
    h ^= name.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
