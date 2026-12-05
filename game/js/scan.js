// scan.js — one job: the scanner. A scan reveals what a system hides, and a
// revealed site can be claimed once. Discoveries are the game's turning
// points: each relic unlocks the next upgrade.
export const SCAN_HOURS = 4;

export const UPGRADES = [
  { id: 'tank', name: 'Auxiliary tanks', text: 'Auxiliary tanks fitted — fuel capacity +40' },
  { id: 'scanner', name: 'Deep scanner', text: 'Deep scanner fitted — scans reveal every site at once' },
  { id: 'plating', name: 'Hull plating', text: 'Hull plating fitted — max hull +50, hull slowly repairs' },
];

// Scan the selected system. Returns the list of newly revealed sites.
export function scanSystem(state, system) {
  if (system.scanned) return [];
  system.scanned = true;
  const deep = state.ship.upgrades.includes('scanner');
  const newly = [];
  for (const site of system.sites) {
    if (site.revealed) continue;
    // Without the deep scanner only the first hidden site shows per scan.
    if (!deep && newly.length >= 1) break;
    site.revealed = true;
    newly.push(site);
  }
  return newly;
}

// Claim a revealed site. Returns a log line describing the haul.
export function claimSite(state, system, site) {
  if (site.claimed || !site.revealed) return null;
  site.claimed = true;
  const ship = state.ship;
  if (site.reward === 'credits') ship.credits += site.amount;
  if (site.reward === 'samples') ship.samples += site.amount;
  if (site.reward === 'relic') {
    ship.relics += 1;
    applyNextUpgrade(state);
  }
  return site.text + (site.reward === 'credits' ? ` (+${site.amount} cr)` : site.reward === 'samples' ? ` (+${site.amount} samples)` : '');
}

// Each relic unlocks the next upgrade in the list, in order.
export function applyNextUpgrade(state) {
  const ship = state.ship;
  const next = UPGRADES[ship.upgrades.length];
  if (!next) return;
  ship.upgrades.push(next.id);
  if (next.id === 'tank') {
    ship.fuelMax += 40;
    ship.fuel = Math.min(ship.fuel + 40, ship.fuelMax);
  }
  if (next.id === 'plating') {
    ship.hullMax += 50;
    ship.hull = Math.min(ship.hull + 50, ship.hullMax);
  }
  state.banner = { text: '◈ ' + next.text, until: state.now + 3200 };
  state.log.push({ day: state.day, hour: state.hour, kind: 'relic', text: next.text });
}

// Survey one planet: samples (and sometimes credits). Once per planet.
export function surveyPlanet(state, system, planet) {
  if (planet.surveyed) return null;
  planet.surveyed = true;
  const ship = state.ship;
  ship.samples += planet.value;
  const bonus = planet.value >= 6 ? 15 : 0;
  ship.credits += bonus;
  return `Surveyed ${planet.name} — +${planet.value} samples` + (bonus ? `, +${bonus} cr` : '');
}
