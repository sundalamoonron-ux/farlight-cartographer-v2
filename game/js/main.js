// main.js — EMBERLINE: rescue tug of the Ember Reach.
// One job: own the loop and the rules. Rendering lives in render.js,
// physics in ship.js, the map in galaxy.js, the money in economy.js.
import { buildSystem, nearestStation, WORLD } from './galaxy.js';
import { createTug, stepTug, canDock, canDeliver } from './ship.js';
import { createPulse, stepPulse, SCAN_COOLDOWN, SCAN_FUEL_COST, SCAN_RADIUS } from './scan.js';
import { createEconomy, rescuePayout, fuelPrice, repairPrice, stepClock, finalScore } from './economy.js';
import { createInput, attachInput, wasPressed, endFrame } from './input.js';
import { makeCamera, followCamera, render } from './render.js';
import { sfx, unlockAudio, toggleMute } from './audio.js';

const SEED = 20261204;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const system = buildSystem(SEED);
const input = createInput();
attachInput(input, canvas);
const cam = makeCamera();
const tug = createTug(2950, 1980);
const economy = createEconomy();

const state = {
  system, tug, economy, cam,
  phase: 'title', // title | play | over
  log: [],
  pulses: { list: [] },
  scanCooldown: 0,
  flareWarn: 0,
  flareTimer: 42, // seconds until the next solar flare
  flareActive: 0,
  nav: null,
  scene: null,
  time: 0,
  paused: false,
  lowO2Warned: new Set(),
};

function addLog(text, tone = 'info') {
  state.log.push({ text, tone });
  if (state.log.length > 12) state.log.shift();
}

addLog('00:00 — Shift start. 10 distress calls.', 'info');
addLog('Haven Ring: fuel 20cr · repair 30cr.', 'info');
addLog('Scan [S] finds beacons. Dock [E] close.', 'info');

// --- scene staging (for the maker's screenshots: real renders, staged states)
function stageScene(name) {
  state.scene = name;
  state.phase = 'play';
  const sys = system;
  if (name === 'cover') {
    // Mid-tow past Haven Ring: a rescue in progress, log full, beacons ahead.
    tug.x = 2800; tug.y = 1500; tug.vx = 55; tug.vy = -12; tug.angle = -0.4;
    tug.fuel = 68; tug.hull = 92;
    const b = sys.beacons[0];
    b.revealed = true; tug.towing = b;
    sys.beacons[1].x = 3250; sys.beacons[1].y = 1750; sys.beacons[1].revealed = true;
    sys.beacons[3].x = 2700; sys.beacons[3].y = 1700; sys.beacons[3].revealed = true;
    for (const i of [5, 7, 9]) sys.beacons[i].rescued = true;
    economy.credits = 340; economy.rescued = 3; economy.shiftLeft = 278;
    state.log = [
      { text: '00:00 — Shift start. 10 distress calls.', tone: 'info' },
      { text: '00:41 — Rescued SS Vireo Queen +190cr.', tone: 'good' },
      { text: '01:03 — Found fuel drum near Cinder.', tone: 'good' },
      { text: '01:19 — Towing SS Meridian, O2 02:10.', tone: 'info' },
      { text: '01:22 — Flare passed. Hull holding.', tone: 'info' },
    ];
    state.time = 480;
  } else if (name === 'scan') {
    // A scan pulse mid-flight, three beacons lit up at once.
    tug.x = 1500; tug.y = 2300; tug.vx = 0; tug.vy = 0; tug.angle = 0.6;
    tug.fuel = 81; tug.hull = 100;
    const pulse = createPulse(tug.x, tug.y, SCAN_RADIUS);
    pulse.r = 520;
    state.pulses.list.push(pulse);
    for (const i of [2, 4, 6]) sys.beacons[i].revealed = true;
    sys.beacons[2].x = 1650; sys.beacons[2].y = 2100;
    sys.beacons[4].x = 1200; sys.beacons[4].y = 2500;
    sys.beacons[6].x = 1900; sys.beacons[6].y = 2550;
    sys.beacons[8].rescued = true;
    economy.credits = 120; economy.rescued = 1; economy.shiftLeft = 347;
    state.log = [
      { text: '00:00 — Shift start. 10 distress calls.', tone: 'info' },
      { text: '00:12 — Scan: three beacons in range.', tone: 'info' },
      { text: '00:13 — FV Dustline near the debris field.', tone: 'bad' },
    ];
    state.time = 120;
  } else if (name === 'rescue') {
    // Docked to a stranded ship, crew transfer under way, O2 critical.
    const b = sys.beacons[1];
    b.revealed = true;
    b.x = 1900; b.y = 2200;
    tug.x = b.x - 46; tug.y = b.y + 10; tug.vx = 0; tug.vy = 0; tug.angle = 0;
    tug.towing = b;
    b.o2 = 41;
    tug.fuel = 54; tug.hull = 88;
    for (const i of [5, 9]) sys.beacons[i].rescued = true;
    economy.credits = 210; economy.rescued = 2; economy.shiftLeft = 328;
    state.log = [
      { text: '00:00 — Shift start. 10 distress calls.', tone: 'info' },
      { text: '00:31 — Docked FV Lowtide. Transfer 70%.', tone: 'good' },
      { text: '00:32 — O2 00:41 — hurry, Lantern.', tone: 'bad' },
    ];
    state.time = 300;
  } else if (name === 'atlas') {
    // Zoomed-out Reach map: the whole route, beacons and stations at once.
    cam.x = WORLD.w / 2; cam.y = WORLD.h / 2; cam.zoom = 0.24;
    tug.x = 2950; tug.y = 1980; tug.vx = 0; tug.vy = 0; tug.angle = -1.2;
    tug.fuel = 73; tug.hull = 95;
    for (const b of sys.beacons) b.revealed = true;
    for (const i of [5, 7, 8, 9]) sys.beacons[i].rescued = true;
    state.nav = { x: sys.beacons[0].x, y: sys.beacons[0].y };
    economy.credits = 410; economy.rescued = 4; economy.shiftLeft = 259;
    state.log = [
      { text: '00:00 — Shift start. 10 distress calls.', tone: 'info' },
      { text: '01:40 — Four rescues banked. Six remain.', tone: 'good' },
      { text: '01:41 — SS Northlight is the far one.', tone: 'info' },
    ];
    state.time = 600;
  }
  followCamera(cam, tug.x, tug.y, 1);
  if (name !== 'atlas') cam.zoom = 1;
  else { cam.x = WORLD.w / 2; cam.y = WORLD.h / 2; cam.zoom = 0.24; }
  state.paused = true;
}

// Read ?scene= from the URL before the first frame.
const sceneParam = new URLSearchParams(window.location.search).get('scene');
if (sceneParam) stageScene(sceneParam);

// --- rules -------------------------------------------------------------------

function nearestBeacon(range) {
  let best = null;
  let bd = Infinity;
  for (const b of system.beacons) {
    if (b.rescued || b.lost) continue;
    const d = Math.hypot(tug.x - b.x, tug.y - b.y);
    if (d < bd) { bd = d; best = b; }
  }
  return bd < range ? { beacon: best, dist: bd } : null;
}

function doScan(cx, cy, radius) {
  if (state.scanCooldown > 0 || tug.fuel < SCAN_FUEL_COST) return;
  tug.fuel -= SCAN_FUEL_COST;
  state.scanCooldown = SCAN_COOLDOWN;
  state.pulses.list.push(createPulse(cx, cy, radius));
  sfx.scan();
}

function tryDock() {
  if (tug.towing) {
    // Release the tow (abandon the rescue, the ship keeps drifting).
    addLog(`Released tow: ${tug.towing.name} still adrift.`, 'bad');
    tug.towing = null;
    return;
  }
  const near = nearestBeacon(78);
  if (near && canDock(tug, near.beacon)) {
    tug.towing = near.beacon;
    addLog(`Docked ${near.beacon.name}. Tow it to a station.`, 'good');
    sfx.dock();
  }
}

function tryDeliver() {
  if (!tug.towing) return;
  for (const st of system.stations) {
    if (canDeliver(tug, st)) {
      const b = tug.towing;
      b.rescued = true;
      const pay = rescuePayout(b);
      economy.credits += pay;
      economy.rescued += 1;
      tug.fuel = Math.min(100, tug.fuel + 25);
      tug.towing = null;
      addLog(`Rescued ${b.name} +${pay}cr, ${b.crew} crew.`, 'good');
      sfx.rescue();
      return;
    }
  }
}

function tryRefuelRepair() {
  for (const st of system.stations) {
    if (!canDeliver(tug, st)) continue;
    if (wasPressed(input, 'KeyR') && tug.fuel < 100 && economy.credits >= fuelPrice(st)) {
      economy.credits -= fuelPrice(st);
      tug.fuel = Math.min(100, tug.fuel + 10);
      addLog(`Refuel +10 at ${st.name} -${fuelPrice(st)}cr.`, 'info');
      sfx.pickup();
    }
    if (wasPressed(input, 'KeyP') && tug.hull < 100 && economy.credits >= repairPrice(st)) {
      economy.credits -= repairPrice(st);
      tug.hull = Math.min(100, tug.hull + 10);
      addLog(`Repair +10 hull at ${st.name} -${repairPrice(st)}cr.`, 'info');
      sfx.pickup();
    }
  }
}

function stepBeacons(dt) {
  for (const b of system.beacons) {
    if (b.rescued || b.lost) continue;
    if (tug.towing === b) continue; // towed ships are safe: crew is aboard
    b.o2 -= dt;
    if (b.o2 <= 60 && b.o2 > 0 && !state.lowO2Warned.has(b.id)) {
      state.lowO2Warned.add(b.id);
      addLog(`${b.name} O2 under a minute — hurry.`, 'bad');
      sfx.alarm();
    }
    if (b.o2 <= 0) {
      b.o2 = 0;
      b.lost = true;
      economy.lost += 1;
      addLog(`${b.name} went dark. Crew lost.`, 'bad');
      sfx.lost();
    }
  }
}

function stepHazards(dt) {
  // Sun heat: inside 420 of Ember, hull cooks and fuel boils off.
  const dSun = Math.hypot(tug.x - system.sun.x, tug.y - system.sun.y);
  if (dSun < system.sun.r + 190) {
    tug.hull -= 6 * dt;
    tug.fuel = Math.max(0, tug.fuel - 2 * dt);
  }
  // Debris: a bump dents the hull and kills speed.
  for (const a of system.asteroids) {
    const d = Math.hypot(tug.x - a.x, tug.y - a.y);
    if (d < a.r + 14) {
      const nx = (tug.x - a.x) / (d || 1);
      const ny = (tug.y - a.y) / (d || 1);
      tug.x = a.x + nx * (a.r + 15);
      tug.y = a.y + ny * (a.r + 15);
      tug.vx = nx * 60;
      tug.vy = ny * 60;
      tug.hull -= 8;
      addLog('Debris strike — hull -8.', 'bad');
      sfx.alarm();
      break;
    }
  }
  // Solar flares: warning, then a wave that shoves the tug and drains fuel.
  state.flareTimer -= dt;
  if (state.flareTimer <= 5 && state.flareTimer > 0) state.flareWarn = state.flareTimer;
  else state.flareWarn = 0;
  if (state.flareTimer <= 0) {
    state.flareTimer = 42;
    state.flareActive = 2.5;
    sfx.flare();
    addLog('Solar flare! Riding it out — hold on.', 'bad');
  }
  if (state.flareActive > 0) {
    state.flareActive -= dt;
    const d = Math.hypot(tug.x - system.sun.x, tug.y - system.sun.y);
    if (d > system.sun.r + 300) {
      tug.vx += ((tug.x - system.sun.x) / d) * 60 * dt;
      tug.vy += ((tug.y - system.sun.y) / d) * 60 * dt;
      tug.fuel = Math.max(0, tug.fuel - 1.5 * dt);
    }
  }
  if (tug.hull <= 0) {
    tug.hull = 0;
    economy.over = true;
    economy.triumph = false;
    state.phase = 'over';
    addLog('Lantern broke apart. Shift lost.', 'bad');
  }
}

function stepPickups() {
  for (const c of system.caches) {
    if (c.taken) continue;
    if (Math.hypot(tug.x - c.x, tug.y - c.y) < 34) {
      c.taken = true;
      economy.found += 1;
      if (c.kind === 'fuel') {
        tug.fuel = Math.min(100, tug.fuel + 15);
        addLog(`Found ${c.name} (+15 fuel).`, 'good');
      } else if (c.kind === 'credits') {
        economy.credits += 40;
        addLog(`Found ${c.name} (+40cr).`, 'good');
      } else {
        tug.hull = Math.min(100, tug.hull + 12);
        addLog(`Found ${c.name} (+12 hull).`, 'good');
      }
      sfx.pickup();
    }
  }
  for (const a of system.anomalies) {
    if (a.found) continue;
    if (Math.hypot(tug.x - a.x, tug.y - a.y) < 60) {
      a.found = true;
      economy.found += 1;
      economy.credits += a.payout;
      addLog(`Anomaly: ${a.name} +${a.payout}cr.`, 'good');
      sfx.rescue();
    }
  }
}

// --- loop ----------------------------------------------------------------------

let last = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time += dt;

  if (state.phase === 'title') {
    if (wasPressed(input, 'Enter') || input.mouse.clicked) {
      state.phase = 'play';
      unlockAudio();
      sfx.click();
      addLog('Lantern away. Good hunting.', 'info');
    }
    // Idle drift behind the title screen.
    cam.x = WORLD.w / 2 + Math.sin(state.time * 0.05) * 300;
    cam.y = WORLD.h / 2 + Math.cos(state.time * 0.04) * 200;
  } else if (state.phase === 'play' && !state.paused) {
    stepTug(tug, input.keys, dt);
    if (tug.towing) {
      // The towed ship trails behind the tug.
      tug.towing.x = tug.x - Math.cos(tug.angle) * 44;
      tug.towing.y = tug.y - Math.sin(tug.angle) * 44;
    }
    state.scanCooldown = Math.max(0, state.scanCooldown - dt);
    if (wasPressed(input, 'KeyS')) doScan(tug.x, tug.y, SCAN_RADIUS);
    if (wasPressed(input, 'KeyE')) { tryDock(); tryDeliver(); }
    if (input.mouse.clicked) {
      const wx = cam.x + (input.mouse.cx - 640) / cam.zoom;
      const wy = cam.y + (input.mouse.cy - 400) / cam.zoom;
      state.nav = { x: wx, y: wy };
      doScan(wx, wy, 520);
    }
    tryRefuelRepair();
    stepBeacons(dt);
    stepHazards(dt);
    stepPickups();
    for (const p of state.pulses.list) {
      const found = stepPulse(p, system.beacons, dt);
      for (const b of found) addLog(`Scan: ${b.name} ${Math.round(Math.hypot(b.x - tug.x, b.y - tug.y))}u, O2 ${Math.floor(b.o2 / 60)}:${String(Math.floor(b.o2 % 60)).padStart(2, '0')}.`, 'info');
    }
    state.pulses.list = state.pulses.list.filter((p) => p.alive);
    if (stepClock(economy, dt)) {
      state.phase = 'over';
      addLog(`Shift over: ${economy.rescued} rescued, ${finalScore(economy)} pts.`, economy.triumph ? 'good' : 'info');
    }
    // Out of fuel: drift only, and the shift still ticks.
    if (tug.fuel <= 0 && !state.fuelWarned) {
      state.fuelWarned = true;
      addLog('Fuel empty — drifting. Find a station.', 'bad');
      sfx.alarm();
    }
    if (tug.fuel > 5) state.fuelWarned = false;
    followCamera(cam, tug.x, tug.y, dt);
    if (wasPressed(input, 'KeyM')) toggleMute();
  } else if (state.phase === 'over') {
    if (wasPressed(input, 'KeyR')) window.location.reload();
  }

  // Keep the nearest beacon's distance handy for the HUD hint.
  const near = nearestBeacon(500);
  state.nearest = near;
  render(ctx, state, state.time);
  endFrame(input);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
