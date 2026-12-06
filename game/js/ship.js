// ship.js — the rescue tug Lantern: thrust, drift, fuel and hull.
// One job: move a ship with inertia. No rendering, no game rules here.
export function createTug(x, y) {
  return {
    x, y, vx: 0, vy: 0, angle: -Math.PI / 2,
    hull: 100, fuel: 100,
    towing: null, // the beacon being towed, or null
    thrusting: false, trail: [],
  };
}

const THRUST = 150;      // units per second squared
const MAX_SPEED = 270;   // units per second, untowed
const TOW_SPEED = 185;   // units per second while towing
const DRAG = 0.55;       // per second of velocity kept
const FUEL_BURN = 1.35;  // fuel per second of thrust

// Step the tug one frame. `keys` is a set of held key codes.
// Returns the fuel burned this frame.
export function stepTug(tug, keys, dt) {
  const towing = tug.towing !== null;
  const accel = towing ? THRUST * 0.55 : THRUST;
  const maxSpeed = towing ? TOW_SPEED : MAX_SPEED;
  let burned = 0;
  let ax = 0;
  let ay = 0;
  if (keys.has('ArrowUp') || keys.has('KeyW')) ay -= 1;
  if (keys.has('ArrowDown') || keys.has('KeyS')) ay += 1;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) ax -= 1;
  if (keys.has('ArrowRight') || keys.has('KeyD')) ax += 1;
  const len = Math.hypot(ax, ay);
  tug.thrusting = len > 0 && tug.fuel > 0;
  if (tug.thrusting) {
    ax /= len; ay /= len;
    tug.vx += ax * accel * dt;
    tug.vy += ay * accel * dt;
    tug.angle = Math.atan2(ay, ax);
    burned = FUEL_BURN * dt;
    tug.fuel = Math.max(0, tug.fuel - burned);
  }
  // Drift: velocity decays slowly, so the ship keeps sliding.
  const keep = Math.pow(DRAG, dt);
  tug.vx *= keep;
  tug.vy *= keep;
  const speed = Math.hypot(tug.vx, tug.vy);
  if (speed > maxSpeed) {
    tug.vx = (tug.vx / speed) * maxSpeed;
    tug.vy = (tug.vy / speed) * maxSpeed;
  }
  tug.x += tug.vx * dt;
  tug.y += tug.vy * dt;
  // World edge: soft bounce, never leave the Reach.
  if (tug.x < 40) { tug.x = 40; tug.vx = Math.abs(tug.vx) * 0.5; }
  if (tug.x > 4160) { tug.x = 4160; tug.vx = -Math.abs(tug.vx) * 0.5; }
  if (tug.y < 40) { tug.y = 40; tug.vy = Math.abs(tug.vy) * 0.5; }
  if (tug.y > 3160) { tug.y = 3160; tug.vy = -Math.abs(tug.vy) * 0.5; }
  // Exhaust trail for the renderer (positions, newest last).
  if (tug.thrusting) {
    tug.trail.push({ x: tug.x - Math.cos(tug.angle) * 16, y: tug.y - Math.sin(tug.angle) * 16, life: 0.5 });
  }
  for (const p of tug.trail) p.life -= dt;
  tug.trail = tug.trail.filter((p) => p.life > 0);
  if (tug.trail.length > 40) tug.trail.splice(0, tug.trail.length - 40);
  return burned;
}

// Docking distance: close and slow enough to grab a stranded ship.
export function canDock(tug, target, range = 78) {
  const d = Math.hypot(tug.x - target.x, tug.y - target.y);
  const speed = Math.hypot(tug.vx, tug.vy);
  return d < range && speed < 90;
}

// Delivering distance: close enough to a station to hand a rescue over.
export function canDeliver(tug, station, range = 110) {
  return Math.hypot(tug.x - station.x, tug.y - station.y) < range;
}
