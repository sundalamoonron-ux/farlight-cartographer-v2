// economy.js — one job: money, fuel and repairs. Stations sell fuel and fix
// hulls; gas giants let a brave pilot scoop free fuel at a cost in hull.
export const FUEL_PRICE = 2; // credits per unit of fuel
export const REPAIR_PRICE = 1; // credits per point of hull
export const RESCUE_COST = 30; // credits to call a rescue tug
export const RESCUE_FUEL = 40;
export const RESCUE_HOURS = 12;

// Fill the tank as far as credits allow. Returns units bought.
export function refuel(ship) {
  const need = ship.fuelMax - ship.fuel;
  if (need <= 0) return 0;
  const afford = Math.floor(ship.credits / FUEL_PRICE);
  const bought = Math.min(need, afford);
  ship.fuel += bought;
  ship.credits -= bought * FUEL_PRICE;
  return bought;
}

// Repair hull as far as credits allow. Returns points repaired.
export function repair(ship) {
  const need = ship.hullMax - ship.hull;
  if (need <= 0) return 0;
  const afford = Math.floor(ship.credits / REPAIR_PRICE);
  const fixed = Math.min(need, afford);
  ship.hull += fixed;
  ship.credits -= fixed * REPAIR_PRICE;
  return fixed;
}

// Scoop fuel from a gas giant: free, but the storm costs hull and time.
export function scoop(ship) {
  const gained = Math.min(30, ship.fuelMax - ship.fuel);
  ship.fuel += gained;
  ship.hull = Math.max(1, ship.hull - 8);
  return gained;
}

// Call a rescue tug when stranded with no fuel. Returns false if unaffordable.
export function rescue(ship) {
  if (ship.credits < RESCUE_COST) return false;
  ship.credits -= RESCUE_COST;
  ship.fuel = RESCUE_FUEL;
  return true;
}
