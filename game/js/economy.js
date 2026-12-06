// economy.js — credits, the shift clock, and what a rescue is worth.
// One job: keep the run's numbers honest. No drawing, no physics.
export const SHIFT_SECONDS = 360; // one six-minute shift
export const RESCUE_TARGET = 8;   // rescues that call the shift a triumph

export function createEconomy() {
  return {
    credits: 60,
    rescued: 0,
    lost: 0,
    found: 0,          // caches + anomalies found
    shiftLeft: SHIFT_SECONDS,
    over: false,
    triumph: false,
  };
}

// What a delivered rescue pays: base payout plus a crew bonus.
export function rescuePayout(beacon) {
  return beacon.payout + beacon.crew * 25;
}

// Refuel price at a station: credits per 10 fuel.
export function fuelPrice(station) {
  return station.fuelPrice * 10;
}

// Repair price at a station: credits per 10 hull.
export function repairPrice(station) {
  return station.repairPrice * 10;
}

// Tick the shift clock. Returns true the moment the shift ends.
export function stepClock(economy, dt) {
  if (economy.over) return false;
  economy.shiftLeft -= dt;
  if (economy.shiftLeft <= 0) {
    economy.shiftLeft = 0;
    economy.over = true;
    economy.triumph = economy.rescued >= RESCUE_TARGET;
    return true;
  }
  return false;
}

// Final score: rescues matter most, credits second.
export function finalScore(economy) {
  return economy.rescued * 150 + economy.credits + economy.found * 40;
}

// Format seconds as M:SS for the HUD clock.
export function clockText(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
