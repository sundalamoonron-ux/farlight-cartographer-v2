// main.js — one job: run the game. Holds the state, the loop, every action
// the pilot can take (jump, scan, survey, refuel, repair, scoop, claim,
// rescue), the clock, and the win/lose rules. Rendering lives in render.js,
// input in input.js.
import { buildGalaxy, jumpCost, jumpHours, homeSystem, systemById } from './galaxy.js';
import { newShip, beginFlight, stepFlight, isFlying } from './ship.js';
import { scanSystem, claimSite, surveyPlanet, SCAN_HOURS } from './scan.js';
import { refuel, repair, scoop, rescue, RESCUE_COST, RESCUE_HOURS } from './economy.js';
import { draw } from './render.js';
import { attachInput } from './input.js';
import { newAudio, blip, scanPing, discoveryChime, jumpSweep, badBuzz } from './audio.js';

const DAY_HOURS = 24;
const WINDOW_DAYS = 30;
const SURVEY_HOURS = 4;
const REFUEL_HOURS = 2;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function freshState() {
  const galaxy = buildGalaxy();
  const home = homeSystem(galaxy);
  home.charted = true;
  const ship = newShip(home);
  return {
    galaxy,
    ship,
    phase: 'start', // start | play | help | won | lost
    day: 1,
    hour: 8,
    selectedId: home.id,
    routeCost: 0,
    log: [{ day: 1, hour: 8, kind: 'good', text: 'Emberlight docked at Kestrel\'s Rest. Window: 30 days.' }],
    ticker: 'Chart 12 systems, then bring the atlas home.',
    tickerBad: false,
    banner: null,
    scanAnim: null,
    loseReason: '',
    ui: { buttons: [] },
    audio: newAudio(),
    now: 0,
  };
}

const state = freshState();

function log(kind, text) {
  state.log.push({ day: state.day, hour: state.hour, kind, text });
  if (state.log.length > 40) state.log.shift();
}

function setTicker(text, bad = false) {
  state.ticker = text;
  state.tickerBad = bad;
}

// Advance the mission clock by h hours; returns false when the window closes.
function advanceClock(h) {
  state.hour += h;
  while (state.hour >= DAY_HOURS) {
    state.hour -= DAY_HOURS;
    state.day += 1;
  }
  if (state.day > WINDOW_DAYS) {
    endGame(false, 'The survey window has closed — Day 30 is over.');
    return false;
  }
  return true;
}

function endGame(won, reason = '') {
  state.phase = won ? 'won' : 'lost';
  state.loseReason = reason;
  if (won) log('relic', 'ATLAS COMPLETE — the Ember Reach is charted.');
  else log('bad', reason);
}

function chartedCount() {
  return state.galaxy.systems.filter((s) => s.charted).length;
}

function selectedSystem() {
  return systemById(state.galaxy, state.selectedId);
}

function checkWin() {
  const home = homeSystem(state.galaxy);
  if (chartedCount() === 12 && state.ship.systemId === home.id && !isFlying(state.ship)) {
    endGame(true);
    return true;
  }
  return false;
}

function checkHull() {
  if (state.ship.hull <= 0) {
    state.ship.hull = 0;
    endGame(false, 'Hull failure — the Emberlight is lost.');
    return false;
  }
  return true;
}

function maybeRepair() {
  // Hull plating slowly repairs the ship, one point per jump.
  if (state.ship.upgrades.includes('plating') && state.ship.hull < state.ship.hullMax) {
    state.ship.hull = Math.min(state.ship.hull + 1, state.ship.hullMax);
  }
}

const actions = {
  blip() { blip(state.audio); },
  toggleMute() {
    state.audio.muted = !state.audio.muted;
    setTicker(state.audio.muted ? 'Sound off.' : 'Sound on.');
  },
  restart() {
    const next = freshState();
    Object.keys(next).forEach((k) => { state[k] = next[k]; });
    state.phase = 'play';
  },
  jump() {
    const ship = state.ship;
    const target = selectedSystem();
    if (!target || target.id === ship.systemId || isFlying(ship)) return;
    const cost = jumpCost(ship, target);
    if (ship.fuel < cost) {
      setTicker(`Not enough fuel — need ${cost}, have ${Math.floor(ship.fuel)}.`, true);
      badBuzz(state.audio);
      return;
    }
    ship.fuel -= cost;
    const hours = jumpHours(ship, target);
    beginFlight(ship, { x: ship.x, y: ship.y }, target);
    jumpSweep(state.audio);
    state.pendingArrival = target.id;
    state.pendingHours = hours;
    setTicker(`Jumping to ${target.name} — ${hours}h, ${cost} fuel.`);
  },
  scan() {
    const ship = state.ship;
    const sys = selectedSystem();
    if (!sys || sys.id !== ship.systemId || isFlying(ship)) return;
    if (sys.scanned) { setTicker(`${sys.name} is already scanned.`, true); return; }
    const newly = scanSystem(state, sys);
    state.scanAnim = { x: sys.x, y: sys.y, start: state.now };
    scanPing(state.audio);
    if (!advanceClock(SCAN_HOURS)) return;
    if (newly.length === 0) {
      log('info', `Scanned ${sys.name} — nothing hidden here.`);
      setTicker(`Scan of ${sys.name}: nothing hidden.`);
    } else {
      for (const s of newly) log('good', `Scan found: ${s.label} at ${sys.name}.`);
      setTicker(`Scan found ${newly.length} hidden site${newly.length > 1 ? 's' : ''} at ${sys.name}.`);
    }
  },
  survey() {
    const ship = state.ship;
    const sys = selectedSystem();
    if (!sys || sys.id !== ship.systemId || isFlying(ship)) return;
    const planet = sys.planets.find((p) => !p.surveyed);
    if (!planet) { setTicker('Every planet here is surveyed.', true); return; }
    const line = surveyPlanet(state, sys, planet);
    blip(state.audio);
    if (!advanceClock(SURVEY_HOURS)) return;
    log('good', line + '.');
    setTicker(line + '.');
  },
  refuel() {
    const ship = state.ship;
    const sys = selectedSystem();
    if (!sys || sys.id !== ship.systemId || sys.kind !== 'station' || isFlying(ship)) return;
    const bought = refuel(ship);
    if (bought <= 0) { setTicker(ship.fuel >= ship.fuelMax ? 'Tank is full.' : 'Not enough credits for fuel.', true); return; }
    blip(state.audio);
    if (!advanceClock(REFUEL_HOURS)) return;
    log('good', `Refuelled +${bought} fuel at ${sys.name} (−${bought * 2} cr).`);
    setTicker(`Refuelled +${bought} fuel.`);
  },
  repair() {
    const ship = state.ship;
    const sys = selectedSystem();
    if (!sys || sys.id !== ship.systemId || sys.kind !== 'station' || isFlying(ship)) return;
    const fixed = repair(ship);
    if (fixed <= 0) { setTicker(ship.hull >= ship.hullMax ? 'Hull is sound.' : 'Not enough credits for repairs.', true); return; }
    blip(state.audio);
    if (!advanceClock(REFUEL_HOURS)) return;
    log('good', `Hull repaired +${fixed} at ${sys.name} (−${fixed} cr).`);
    setTicker(`Hull repaired +${fixed}.`);
  },
  scoop() {
    const ship = state.ship;
    const sys = selectedSystem();
    if (!sys || sys.id !== ship.systemId || sys.kind !== 'gas' || isFlying(ship)) return;
    const gained = scoop(ship);
    if (gained <= 0) { setTicker('Tank is full.', true); return; }
    blip(state.audio);
    if (!advanceClock(SURVEY_HOURS)) return;
    log('info', `Scooped +${gained} fuel from ${sys.name} — storm cost 8 hull.`);
    setTicker(`Scooped +${gained} fuel (−8 hull).`);
    checkHull();
  },
  claim() {
    const ship = state.ship;
    const sys = selectedSystem();
    if (!sys || sys.id !== ship.systemId || isFlying(ship)) return;
    const site = sys.sites.find((s) => s.revealed && !s.claimed);
    if (!site) { setTicker('No revealed site to claim here.', true); return; }
    const line = claimSite(state, sys, site);
    discoveryChime(state.audio);
    if (line) {
      log(site.reward === 'relic' ? 'relic' : 'good', line + '.');
      setTicker(line + '.');
      if (site.reward === 'relic') {
        state.banner = state.banner || { text: '◈ RELIC RECOVERED', until: state.now + 3200 };
      }
    }
  },
  rescue() {
    const ship = state.ship;
    if (ship.fuel >= 6 || isFlying(ship)) return;
    if (!rescue(ship)) {
      setTicker(`Rescue costs ${RESCUE_COST} cr — you cannot afford it.`, true);
      badBuzz(state.audio);
      return;
    }
    if (!advanceClock(RESCUE_HOURS)) return;
    log('bad', `Rescue tug refuelled +${40} fuel (−${RESCUE_COST} cr, 12h lost).`);
    setTicker('Rescue tug refuelled you. 12 hours lost.');
  },
};

attachInput(canvas, state, actions);

// The loop: step the flight, handle arrival, draw every frame.
let last = performance.now();
function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000);
  last = t;
  state.now = t;
  if (state.ship.flight && stepFlight(state.ship, dt)) {
    const arrived = systemById(state.galaxy, state.pendingArrival);
    state.ship.systemId = arrived.id;
    state.ship.trail = [];
    arrived.visits += 1;
    const hours = state.pendingHours || 6;
    if (advanceClock(hours)) {
      if (!arrived.charted) {
        arrived.charted = true;
        log('good', `Arrived at ${arrived.name} — system charted (${chartedCount()}/12).`);
        setTicker(`${arrived.name} charted. ${chartedCount()}/12 systems.`);
      } else {
        log('info', `Arrived at ${arrived.name}.`);
      }
      // hazards on arrival
      if (arrived.hazard === 'asteroid' && !state.ship.upgrades.includes('plating')) {
        state.ship.hull = Math.max(1, state.ship.hull - 6);
        log('bad', 'Asteroid belt — hull −6.');
        setTicker('Asteroid belt — hull −6.', true);
      }
      if (arrived.hazard === 'flare' && arrived.visits === 1) {
        state.ship.hull = Math.max(1, state.ship.hull - 5);
        log('bad', 'Solar flare — hull −5.');
        setTicker('Solar flare — hull −5.', true);
      }
      maybeRepair();
      if (!checkHull()) { draw(ctx, state, t); requestAnimationFrame(frame); return; }
      checkWin();
    }
  }
  draw(ctx, state, t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A small, clearly-named handle for playtesting and screenshots: the shot
// driver calls the same actions a pilot's clicks call, then reads the state.
window.EMBER_ATLAS = {
  state,
  actions: {
    select(id) {
      const sys = systemById(state.galaxy, id);
      if (!sys) return false;
      state.selectedId = id;
      state.routeCost = jumpCost(state.ship, sys);
      if (state.phase === 'start') state.phase = 'play';
      return true;
    },
    jump: () => actions.jump(),
    scan: () => actions.scan(),
    survey: () => actions.survey(),
    refuel: () => actions.refuel(),
    repair: () => actions.repair(),
    scoop: () => actions.scoop(),
    claim: () => actions.claim(),
    rescue: () => actions.rescue(),
  },
};
