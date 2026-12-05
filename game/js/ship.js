// ship.js — one job: the survey skiff Emberlight itself. Where it is, how much
// fuel and hull it has left, and how it flies from one system to the next.
export function newShip(home) {
  return {
    systemId: home.id,
    x: home.x,
    y: home.y,
    // flight animation: null when docked, otherwise {fromX, fromY, toX, toY, t, dur}
    flight: null,
    trail: [], // recent {x, y} points for the engine trail
    fuel: 100,
    fuelMax: 100,
    hull: 100,
    hullMax: 100,
    credits: 50,
    samples: 0,
    relics: 0,
    upgrades: [], // applied upgrade ids, in order
  };
}

// Start a jump animation. Caller already paid fuel and advanced the clock.
export function beginFlight(ship, from, to) {
  ship.flight = { fromX: from.x, fromY: from.y, toX: to.x, toY: to.y, t: 0, dur: 0.9 };
  ship.trail = [];
}

// Advance the flight by dt seconds. Returns true when the flight just ended.
export function stepFlight(ship, dt) {
  const f = ship.flight;
  if (!f) return false;
  f.t += dt / f.dur;
  if (f.t >= 1) {
    ship.x = f.toX;
    ship.y = f.toY;
    ship.flight = null;
    return true;
  }
  const e = easeInOut(f.t);
  ship.x = f.fromX + (f.toX - f.fromX) * e;
  ship.y = f.fromY + (f.toY - f.fromY) * e;
  ship.trail.push({ x: ship.x, y: ship.y });
  if (ship.trail.length > 26) ship.trail.shift();
  return false;
}

export function isFlying(ship) {
  return ship.flight !== null;
}

function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

// Score: credits on hand, samples, relics and charted systems all count.
export function scoreOf(ship, chartedCount) {
  return ship.credits + 25 * ship.samples + 100 * ship.relics + 150 * chartedCount;
}
