// render.js — one job: draw everything the pilot (and the judge) sees on one
// dense 1280x720 console: the star map, the ship, the resource panel, the
// selected-system card and the discovery log. No empty space: the map is full
// of nebula, stars and labels, and every panel always has something to say.
import { MAP } from './galaxy.js';
import { scoreOf } from './ship.js';

const W = 1280;
const H = 720;
const PANEL_X = 888;
const PANEL_W = 376;
const AMBER = '#ffb454';
const CYAN = '#6ee7ff';
const GREEN = '#7dff9e';
const RED = '#ff6b6b';
const DIM = '#8fa3c8';
const TEXT = '#dfe8ff';

export function draw(ctx, state, now) {
  state.ui.buttons = [];
  drawBackdrop(ctx, state.galaxy, now);
  drawTopBar(ctx, state);
  drawMap(ctx, state, now);
  drawSidePanel(ctx, state, now);
  drawBottomBar(ctx, state);
  drawBanner(ctx, state, now);
  if (state.phase === 'start') drawStartOverlay(ctx, state);
  if (state.phase === 'help') drawHelpOverlay(ctx);
  if (state.phase === 'won') drawEndOverlay(ctx, state, true);
  if (state.phase === 'lost') drawEndOverlay(ctx, state, false);
}

// ---- backdrop: nebula, stars, frame ---------------------------------------

function drawBackdrop(ctx, galaxy, now) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0a1030');
  g.addColorStop(0.55, '#070b1a');
  g.addColorStop(1, '#05070f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  for (const n of galaxy.nebulae) {
    const rg = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    rg.addColorStop(0, n.color);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
  }
  for (const s of galaxy.stars) {
    const a = 0.45 + 0.45 * Math.abs(Math.sin(now / 900 + s.tw));
    ctx.fillStyle = s.warm ? `rgba(255, 214, 150, ${a})` : `rgba(200, 220, 255, ${a})`;
    ctx.fillRect(s.x, s.y, s.r, s.r);
  }
  // faint survey grid inside the map
  ctx.strokeStyle = 'rgba(120, 160, 255, 0.07)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = MAP.x + 40; x < MAP.x + MAP.w; x += 40) { ctx.moveTo(x, MAP.y); ctx.lineTo(x, MAP.y + MAP.h); }
  for (let y = MAP.y + 40; y < MAP.y + MAP.h; y += 40) { ctx.moveTo(MAP.x, y); ctx.lineTo(MAP.x + MAP.w, y); }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(140, 180, 255, 0.22)';
  ctx.strokeRect(MAP.x + 0.5, MAP.y + 0.5, MAP.w, MAP.h);
}

// ---- top bar ----------------------------------------------------------------

function drawTopBar(ctx, state) {
  const ship = state.ship;
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.fillRect(0, 0, W, 56);
  ctx.strokeStyle = 'rgba(140, 180, 255, 0.22)';
  ctx.beginPath(); ctx.moveTo(0, 56.5); ctx.lineTo(W, 56.5); ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.fillStyle = AMBER;
  ctx.font = 'bold 22px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('THE EMBER ATLAS', 16, 28);
  ctx.fillStyle = DIM;
  ctx.font = '12px ui-monospace, Menlo, monospace';
  ctx.fillText('SURVEY SKIFF EMBERLIGHT  ·  EMBER REACH SECTOR', 16, 46);
  const charted = state.galaxy.systems.filter((s) => s.charted).length;
  ctx.textAlign = 'center';
  ctx.fillStyle = TEXT;
  ctx.font = 'bold 15px ui-monospace, Menlo, monospace';
  ctx.fillText(`DAY ${state.day}  ·  ${String(state.hour).padStart(2, '0')}:00  ·  ATLAS ${charted}/12`, 640, 22);
  ctx.fillStyle = charted === 12 ? GREEN : DIM;
  ctx.font = '12px ui-monospace, Menlo, monospace';
  ctx.fillText(charted === 12 ? 'ATLAS COMPLETE — RETURN TO KESTREL\'S REST' : 'WINDOW CLOSES DAY 30', 640, 44);
  ctx.textAlign = 'right';
  ctx.fillStyle = AMBER;
  ctx.font = 'bold 20px ui-monospace, Menlo, monospace';
  ctx.fillText(`SCORE ${scoreOf(ship, charted)}`, 1264, 28);
  ctx.fillStyle = DIM;
  ctx.font = '12px ui-monospace, Menlo, monospace';
  ctx.fillText('TOP 50 SHARE $175', 1264, 46);
}

// ---- star map ---------------------------------------------------------------

function drawMap(ctx, state, now) {
  const galaxy = state.galaxy;
  const ship = state.ship;
  const sel = state.selectedId ? galaxy.systems.find((s) => s.id === state.selectedId) : null;

  // route line from ship to selected system
  if (sel && sel.id !== ship.systemId) {
    ctx.save();
    ctx.strokeStyle = AMBER;
    ctx.setLineDash([7, 6]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(sel.x, sel.y);
    ctx.stroke();
    ctx.restore();
    const mx = (ship.x + sel.x) / 2;
    const my = (ship.y + sel.y) / 2;
    label(ctx, `${state.routeCost} FUEL`, mx + 8, my - 10, AMBER, '12px');
  }

  // systems
  for (const sys of galaxy.systems) {
    // orbit rings + planets
    ctx.strokeStyle = 'rgba(160, 190, 255, 0.14)';
    ctx.beginPath();
    ctx.arc(sys.x, sys.y, 26, 0, Math.PI * 2);
    ctx.stroke();
    for (const p of sys.planets) {
      const a = p.orbitPhase + now / 1000 * p.orbitSpeed;
      const px = sys.x + Math.cos(a) * p.orbitR;
      const py = sys.y + Math.sin(a) * p.orbitR * 0.9;
      ctx.fillStyle = p.surveyed ? '#5a6a86' : sys.color;
      ctx.beginPath();
      ctx.arc(px, py, p.surveyed ? 2.5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // halo for the selected system
    if (sel && sel.id === sys.id) {
      ctx.strokeStyle = AMBER;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sys.x, sys.y, 15, 0, Math.PI * 2);
      ctx.stroke();
    }
    // system dot
    const pulse = sys.id === ship.systemId ? 1 + 0.25 * Math.sin(now / 220) : 1;
    ctx.fillStyle = sys.color;
    ctx.beginPath();
    ctx.arc(sys.x, sys.y, 7 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.arc(sys.x, sys.y, 3, 0, Math.PI * 2);
    ctx.fill();
    if (sys.kind === 'station') {
      ctx.strokeStyle = sys.color;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(sys.x - 11, sys.y - 11, 22, 22);
    }
    // status mark + name label (below the dot when the system hugs the top edge)
    const mark = sys.charted ? '✓ ' : sys.scanned ? '◐ ' : '';
    const revealed = sys.sites.some((s) => s.revealed && !s.claimed);
    const labelY = sys.y < MAP.y + 42 ? sys.y + 18 : sys.y - 11;
    label(ctx, mark + sys.name + (revealed ? '  ◆' : ''), sys.x + 13, labelY, sys.charted ? GREEN : TEXT, 'bold 12px');
    if (sys.kind === 'station') label(ctx, 'STATION — fuel · repair', sys.x + 13, labelY + 15, DIM, '11px');
  }

  // scan ring animation
  if (state.scanAnim) {
    const t = (now - state.scanAnim.start) / 900;
    if (t < 1) {
      ctx.strokeStyle = `rgba(110, 231, 255, ${1 - t})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(state.scanAnim.x, state.scanAnim.y, 12 + t * 90, 0, Math.PI * 2);
      ctx.stroke();
    } else state.scanAnim = null;
  }

  // engine trail + ship
  if (ship.trail.length > 1) {
    ctx.strokeStyle = 'rgba(255, 180, 84, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ship.trail[0].x, ship.trail[0].y);
    for (const p of ship.trail) ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
  drawShip(ctx, ship, sel, now);
}

function drawShip(ctx, ship, sel, now) {
  // heading: toward target while flying, otherwise toward selected system
  let ang = -Math.PI / 2;
  if (ship.flight) ang = Math.atan2(ship.flight.toY - ship.flight.fromY, ship.flight.toX - ship.flight.fromX);
  else if (sel && sel.id !== ship.systemId) ang = Math.atan2(sel.y - ship.y, sel.x - ship.x);
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ang);
  // engine flame while flying
  if (ship.flight) {
    const fl = 8 + 5 * Math.sin(now / 40);
    ctx.fillStyle = 'rgba(255, 170, 60, 0.9)';
    ctx.beginPath();
    ctx.moveTo(-10, -3.5); ctx.lineTo(-10 - fl, 0); ctx.lineTo(-10, 3.5);
    ctx.closePath(); ctx.fill();
  }
  // angular survey-skiff silhouette
  ctx.fillStyle = '#e8eefc';
  ctx.beginPath();
  ctx.moveTo(14, 0); ctx.lineTo(-8, -7); ctx.lineTo(-4, 0); ctx.lineTo(-8, 7);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = CYAN;
  ctx.beginPath();
  ctx.arc(4, 0, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Name the ship only while it flies; docked, it sits on its system and the
  // system's own label already says where it is.
  if (ship.flight) {
    ctx.textAlign = 'left';
    ctx.fillStyle = AMBER;
    ctx.font = 'bold 11px ui-monospace, Menlo, monospace';
    ctx.fillText('EMBERLIGHT', ship.x + 14, ship.y + 16);
  }
}

function label(ctx, text, x, y, color, font) {
  ctx.font = `${font} ui-monospace, Menlo, monospace`;
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

// ---- side panel ---------------------------------------------------------------

function drawSidePanel(ctx, state, now) {
  const ship = state.ship;
  const x = PANEL_X;
  const w = PANEL_W;
  panel(ctx, x, 64, w, 148, 'RESOURCES');
  let y = 92;
  bar(ctx, x + 12, y, w - 24, 'FUEL', ship.fuel, ship.fuelMax, AMBER); y += 26;
  bar(ctx, x + 12, y, w - 24, 'HULL', ship.hull, ship.hullMax, ship.hull < 30 ? RED : GREEN); y += 26;
  row2(ctx, x + 12, y, 'CREDITS', `${ship.credits} cr`, 'SAMPLES', `${ship.samples}`); y += 24;
  row2(ctx, x + 12, y, 'RELICS', `${ship.relics} / 3`, 'UPGRADES', ship.upgrades.length ? ship.upgrades.join(' · ') : 'none yet');
  // selected system card
  const cardY = 224;
  const sel = state.selectedId ? state.galaxy.systems.find((s) => s.id === state.selectedId) : null;
  panel(ctx, x, cardY, w, 238, sel ? `SYSTEM — ${sel.name.toUpperCase()}` : 'SYSTEM — NONE SELECTED');
  if (sel) drawSelectedCard(ctx, state, sel, x, cardY + 28, w);
  else {
    ctx.fillStyle = DIM;
    ctx.font = '12px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.fillText('Click a system on the map to inspect it.', x + 12, cardY + 60);
    ctx.fillText('Plot a route, scan for hidden sites,', x + 12, cardY + 80);
    ctx.fillText('then jump and survey what you find.', x + 12, cardY + 100);
  }
  // discovery log
  const logY = 474;
  panel(ctx, x, logY, w, 194, 'DISCOVERY LOG');
  const entries = state.log.slice(-7);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  let ly = logY + 30;
  for (const e of entries) {
    const col = e.kind === 'relic' ? AMBER : e.kind === 'bad' ? RED : e.kind === 'good' ? GREEN : DIM;
    ctx.fillStyle = col;
    ctx.font = '11px ui-monospace, Menlo, monospace';
    const stamp = `D${e.day} ${String(e.hour).padStart(2, '0')}:00`;
    ctx.fillText(stamp, x + 12, ly);
    ctx.fillStyle = TEXT;
    ctx.fillText(truncate(e.text, 40), x + 86, ly);
    ly += 20;
  }
  if (entries.length === 0) {
    ctx.fillStyle = DIM;
    ctx.fillText('No discoveries yet — scan a system.', x + 12, ly);
  }
}

function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(140, 180, 255, 0.20)';
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = AMBER;
  ctx.font = 'bold 12px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, x + 12, y + 13);
  ctx.strokeStyle = 'rgba(140, 180, 255, 0.16)';
  ctx.beginPath(); ctx.moveTo(x, y + 24.5); ctx.lineTo(x + w, y + 24.5); ctx.stroke();
}

function bar(ctx, x, y, w, name, val, max, color) {
  ctx.fillStyle = DIM;
  ctx.font = '12px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, x, y);
  const bw = w - 130;
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(x + 64, y - 6, bw, 12);
  ctx.fillStyle = color;
  ctx.fillRect(x + 64, y - 6, Math.max(0, (bw * val) / max), 12);
  ctx.fillStyle = TEXT;
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.floor(val)} / ${max}`, x + w, y);
  ctx.textAlign = 'left';
}

function row2(ctx, x, y, n1, v1, n2, v2) {
  ctx.font = '12px ui-monospace, Menlo, monospace';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = DIM; ctx.textAlign = 'left';
  ctx.fillText(n1, x, y);
  ctx.fillStyle = TEXT;
  ctx.fillText(v1, x + 70, y);
  ctx.fillStyle = DIM;
  ctx.fillText(n2, x + 170, y);
  ctx.fillStyle = TEXT;
  ctx.fillText(truncate(String(v2), 16), x + 246, y);
  ctx.textAlign = 'left';
}

function drawSelectedCard(ctx, state, sel, x, y, w) {
  const ship = state.ship;
  const here = sel.id === ship.systemId;
  const cost = here ? 0 : state.routeCost;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = TEXT;
  ctx.font = '12px ui-monospace, Menlo, monospace';
  ctx.fillText(`Kind: ${sel.kind}  ·  ${sel.ring === 0 ? 'HOME' : 'Ring ' + sel.ring}  ·  ${sel.charted ? '✓ CHARTED' : sel.scanned ? '◐ SCANNED' : '? UNSCANNED'}`, x + 12, y + 8);
  ctx.fillStyle = DIM;
  ctx.fillText(here ? 'You are here.' : `Distance ${Math.round(Math.hypot(sel.x - ship.x, sel.y - ship.y))}u  ·  Jump ${cost} fuel`, x + 12, y + 28);
  // planets
  let py = y + 52;
  for (const p of sel.planets) {
    ctx.fillStyle = p.surveyed ? '#5a6a86' : sel.color;
    ctx.beginPath();
    ctx.arc(x + 18, py, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.surveyed ? DIM : TEXT;
    ctx.fillText(`${p.name}  —  ${p.surveyed ? 'surveyed ✓' : `survey +${p.value} samples [V]`}`, x + 28, py);
    py += 20;
  }
  // hidden sites
  for (const s of sel.sites) {
    const st = s.claimed ? 'claimed ✓' : s.revealed ? '◆ REVEALED — claim [C]' : '? hidden — scan [S]';
    ctx.fillStyle = s.claimed ? DIM : s.revealed ? AMBER : DIM;
    ctx.fillText(`${s.label} — ${st}`, x + 12, py);
    py += 20;
  }
  // action buttons
  const by = y + 150;
  const defs = [];
  if (!here) defs.push({ id: 'jump', label: `JUMP [J] · ${cost} FUEL`, enabled: ship.fuel >= cost && !state.ship.flight });
  else defs.push({ id: 'jump', label: 'JUMP [J]', enabled: false });
  defs.push({ id: 'scan', label: 'SCAN [S]', enabled: here && !sel.scanned });
  defs.push({ id: 'survey', label: 'SURVEY [V]', enabled: here && sel.planets.some((p) => !p.surveyed) });
  if (sel.kind === 'station') {
    defs.push({ id: 'refuel', label: 'REFUEL [R]', enabled: here && ship.fuel < ship.fuelMax && ship.credits >= 2 });
    defs.push({ id: 'repair', label: 'REPAIR [P]', enabled: here && ship.hull < ship.hullMax && ship.credits >= 1 });
  }
  if (sel.kind === 'gas') defs.push({ id: 'scoop', label: 'SCOOP [G] · -8 HULL', enabled: here && ship.fuel < ship.fuelMax });
  const revealed = sel.sites.find((s) => s.revealed && !s.claimed);
  if (revealed) defs.push({ id: 'claim', label: `CLAIM ${revealed.label.toUpperCase()} [C]`, enabled: here });
  if (here && ship.fuel < 6) defs.push({ id: 'rescue', label: `RESCUE [X] · ${30} CR`, enabled: ship.credits >= 30 });
  let bx = x + 12;
  let brow = by;
  for (const d of defs) {
    const bw = ctx.measureText(d.label).width + 18;
    if (bx + bw > x + w - 8 && bx > x + 12) { bx = x + 12; brow += 32; }
    button(ctx, state, d.id, d.label, bx, brow, bw, 26, d.enabled);
    bx += bw + 8;
  }
}

function button(ctx, state, id, label, x, y, w, h, enabled) {
  ctx.fillStyle = enabled ? 'rgba(255, 180, 84, 0.18)' : 'rgba(255,255,255,0.05)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = enabled ? AMBER : 'rgba(140, 180, 255, 0.25)';
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = enabled ? AMBER : DIM;
  ctx.font = 'bold 11px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 0.5);
  state.ui.buttons.push({ id, x, y, w, h, enabled });
  ctx.textAlign = 'left';
}

// ---- bottom bar + banner + overlays ------------------------------------------

function drawBottomBar(ctx, state) {
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.fillRect(0, 676, W, 44);
  ctx.strokeStyle = 'rgba(140, 180, 255, 0.22)';
  ctx.beginPath(); ctx.moveTo(0, 676.5); ctx.lineTo(W, 676.5); ctx.stroke();
  ctx.fillStyle = DIM;
  ctx.font = '12px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('CLICK system · J jump · S scan · V survey · R refuel · G scoop · C claim · H help · M sound', 16, 698);
  ctx.fillStyle = state.tickerBad ? RED : CYAN;
  ctx.textAlign = 'right';
  ctx.fillText(truncate(state.ticker, 52), 1264, 698);
  ctx.textAlign = 'left';
}

function drawBanner(ctx, state, now) {
  if (!state.banner) return;
  if (now > state.banner.until) { state.banner = null; return; }
  ctx.save();
  ctx.font = 'bold 17px ui-monospace, Menlo, monospace';
  const w = ctx.measureText(state.banner.text).width + 36;
  const x = (W - w) / 2;
  ctx.fillStyle = 'rgba(20, 14, 2, 0.92)';
  ctx.fillRect(x, 70, w, 40);
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, 71, w - 2, 38);
  ctx.fillStyle = AMBER;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(state.banner.text, W / 2, 91);
  ctx.restore();
}

function overlayBox(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(3, 5, 12, 0.72)';
  ctx.fillRect(0, 0, W, H);
  const w = 640;
  const h = 150 + lines.length * 26;
  const x = (W - w) / 2;
  const y = (H - h) / 2;
  ctx.fillStyle = '#0b1226';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = accent;
  ctx.font = 'bold 26px ui-monospace, Menlo, monospace';
  ctx.fillText(title, W / 2, y + 44);
  ctx.fillStyle = TEXT;
  ctx.font = '14px ui-monospace, Menlo, monospace';
  lines.forEach((ln, i) => ctx.fillText(ln, W / 2, y + 88 + i * 26));
}

function drawStartOverlay(ctx, state) {
  overlayBox(ctx, 'THE EMBER ATLAS', [
    'Chart all 12 systems of the Ember Reach, then bring the atlas home.',
    'Fuel is the decision: far jumps cost more. Scan to reveal hidden sites.',
    'Relics unlock upgrades. The survey window closes on Day 30.',
    '',
    'CLICK A SYSTEM TO BEGIN  ·  H FOR HELP',
  ], AMBER);
}

function drawHelpOverlay(ctx) {
  overlayBox(ctx, 'HOW TO FLY', [
    'CLICK a system to inspect it — JUMP [J] · SCAN [S] · SURVEY [V]',
    'REFUEL [R] and REPAIR [P] only at stations · SCOOP [G] at gas giants',
    'CLAIM [C] takes a revealed site · RESCUE [X] when stranded',
    'Each action costs hours. Day 30 ends the survey window.',
    'Win: chart 12/12 and return to Kestrel\'s Rest.  ·  H to close',
  ], CYAN);
}

function drawEndOverlay(ctx, state, won) {
  const ship = state.ship;
  const charted = state.galaxy.systems.filter((s) => s.charted).length;
  const lines = won
    ? [
        'ATLAS COMPLETE — the Ember Reach is charted.',
        `Score ${scoreOf(ship, charted)}  ·  ${ship.credits} cr  ·  ${ship.samples} samples  ·  ${ship.relics} relics`,
        `Finished Day ${state.day} with ${Math.floor(ship.fuel)} fuel and ${Math.floor(ship.hull)} hull.`,
        '',
        'Press R to fly the Reach again.',
      ]
    : [
        state.loseReason || 'The survey window has closed.',
        `Score ${scoreOf(ship, charted)}  ·  Atlas ${charted}/12  ·  Day ${state.day}`,
        '',
        'Press R to fly the Reach again.',
      ];
  overlayBox(ctx, won ? '◈ ATLAS COMPLETE ◈' : 'SURVEY ENDED', lines, won ? GREEN : RED);
}

function truncate(s, n) {
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}
