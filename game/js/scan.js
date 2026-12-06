// scan.js — the tug's scan pulse: a ping that answers.
// One job: expand a ring, reveal what it touches, then fade.
export function createPulse(x, y, radius, speed = 420) {
  return { x, y, r: 24, maxR: radius, speed, alive: true };
}

// Step one pulse. Returns the beacons it newly revealed this frame.
export function stepPulse(pulse, beacons, dt) {
  const found = [];
  if (!pulse.alive) return found;
  pulse.r += pulse.speed * dt;
  if (pulse.r >= pulse.maxR) {
    pulse.r = pulse.maxR;
    pulse.alive = false;
  }
  for (const b of beacons) {
    if (!b.revealed && !b.rescued && !b.lost) {
      const d = Math.hypot(b.x - pulse.x, b.y - pulse.y);
      if (d <= pulse.r) {
        b.revealed = true;
        found.push(b);
      }
    }
  }
  return found;
}

// How long until the next scan is allowed (seconds).
export const SCAN_COOLDOWN = 6;
export const SCAN_FUEL_COST = 2;
export const SCAN_RADIUS = 900;
