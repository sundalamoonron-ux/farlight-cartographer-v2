// render.js — everything the player sees, drawn on one canvas.
// One job: turn game state into a picture. No rules, no physics here.
import { WORLD } from './galaxy.js';
import { clockText, RESCUE_TARGET } from './economy.js';

const VIEW_W = 1280;
const VIEW_H = 800;

// Camera: world point at the centre of the screen, plus zoom.
export function makeCamera() {
  return { x: WORLD.w / 2, y: WORLD.h / 2, zoom: 1 };
}

export function followCamera(cam, tx, ty, dt) {
  const k = 1 - Math.pow(0.0015, dt);
  cam.x += (tx - cam.x) * k;
  cam.y += (ty - cam.y) * k;
}

// World -> screen coordinates.
function toScreen(cam, x, y) {
  return {
    x: (x - cam.x) * cam.zoom + VIEW_W / 2,
    y: (y - cam.y) * cam.zoom + VIEW_H / 2,
  };
}

function circle(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function ring(ctx, x, y, r, stroke, width = 2) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.stroke();
}

// --- background -----------------------------------------------------------

function drawStars(ctx, cam, stars, time) {
  for (const s of stars) {
    const p = (s.layer + 1) / 3;
    const sx = ((s.x - cam.x * p * 0.35) % WORLD.w + WORLD.w) % WORLD.w;
    const sy = ((s.y - cam.y * p * 0.35) % WORLD.h + WORLD.h) % WORLD.h;
    const x = (sx / WORLD.w) * VIEW_W;
    const y = (sy / WORLD.h) * VIEW_H;
    const tw = 0.5 + 0.5 * Math.sin(time * 1.4 + s.tw);
    ctx.globalAlpha = 0.35 + 0.55 * tw * (0.4 + s.layer * 0.3);
    ctx.fillStyle = s.layer === 2 ? '#cfe4ff' : '#ffffff';
    ctx.fillRect(x, y, s.size, s.size);
  }
  ctx.globalAlpha = 1;
}

function drawNebula(ctx, cam) {
  const blobs = [
    { x: 900, y: 700, r: 520, c: 'rgba(80,40,120,0.20)' },
    { x: 3300, y: 2400, r: 620, c: 'rgba(20,90,110,0.18)' },
    { x: 2100, y: 1600, r: 900, c: 'rgba(150,60,30,0.10)' },
    { x: 3600, y: 500, r: 420, c: 'rgba(40,60,140,0.16)' },
  ];
  for (const b of blobs) {
    const s = toScreen(cam, b.x, b.y);
    const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, b.r * cam.zoom);
    g.addColorStop(0, b.c);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(s.x - b.r * cam.zoom, s.y - b.r * cam.zoom, b.r * 2 * cam.zoom, b.r * 2 * cam.zoom);
  }
}

// --- world objects ----------------------------------------------------------

function drawSun(ctx, cam, sun, time) {
  const s = toScreen(cam, sun.x, sun.y);
  const r = sun.r * cam.zoom;
  const g = ctx.createRadialGradient(s.x, s.y, r * 0.2, s.x, s.y, r * 2.2);
  g.addColorStop(0, 'rgba(255,190,80,0.85)');
  g.addColorStop(0.35, 'rgba(255,120,40,0.28)');
  g.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r * 2.2, 0, Math.PI * 2);
  ctx.fill();
  circle(ctx, s.x, s.y, r, '#ffb84d');
  circle(ctx, s.x, s.y, r * 0.82, '#ff8c2e');
  // Flickering corona arcs.
  ctx.strokeStyle = 'rgba(255,200,110,0.5)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const a0 = time * 0.7 + (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r * (1.08 + 0.06 * Math.sin(time * 2 + i)), a0, a0 + 0.9);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffd9a0';
  ctx.font = `bold ${Math.max(11, 13 * cam.zoom)}px monospace`;
  ctx.textAlign = 'center';
  ctx.fillText('EMBER — KEEP CLEAR', s.x, s.y + r + 20);
}

function drawPlanet(ctx, cam, p, time) {
  const s = toScreen(cam, p.x, p.y);
  const r = p.r * cam.zoom;
  if (r < 2) return;
  const g = ctx.createRadialGradient(s.x - r * 0.35, s.y - r * 0.4, r * 0.1, s.x, s.y, r);
  g.addColorStop(0, lighten(p.color));
  g.addColorStop(1, p.color);
  circle(ctx, s.x, s.y, r, '#000');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
  ctx.fill();
  // Night side.
  ctx.fillStyle = 'rgba(0,0,10,0.35)';
  ctx.beginPath();
  ctx.arc(s.x + r * 0.25, s.y + r * 0.2, r * 0.92, 0, Math.PI * 2);
  ctx.fill();
  if (p.ring) {
    ctx.strokeStyle = 'rgba(200,220,240,0.55)';
    ctx.lineWidth = Math.max(2, 5 * cam.zoom);
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, r * 1.7, r * 0.42, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#dfe9f5';
  ctx.font = `bold ${Math.max(11, 13 * cam.zoom)}px monospace`;
  ctx.textAlign = 'center';
  ctx.fillText(p.name.toUpperCase(), s.x, s.y + r + 18);
}

function lighten(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) + 70);
  const g = Math.min(255, ((n >> 8) & 255) + 70);
  const b = Math.min(255, (n & 255) + 70);
  return `rgb(${r},${g},${b})`;
}

function drawStation(ctx, cam, st, time) {
  const s = toScreen(cam, st.x, st.y);
  const r = st.r * cam.zoom;
  if (r < 3) return;
  // Docking ring.
  ctx.strokeStyle = '#8fb8d8';
  ctx.lineWidth = Math.max(2, 4 * cam.zoom);
  ctx.beginPath();
  ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#3a6a8a';
  ctx.beginPath();
  ctx.arc(s.x, s.y, r * 0.62, 0, Math.PI * 2);
  ctx.stroke();
  // Spokes.
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + time * 0.08;
    ctx.beginPath();
    ctx.moveTo(s.x + Math.cos(a) * r * 0.62, s.y + Math.sin(a) * r * 0.62);
    ctx.lineTo(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r);
    ctx.stroke();
  }
  // Blinking dock lights.
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const on = Math.sin(time * 3 + i * 1.7) > 0;
    circle(ctx, s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, 3, on ? '#ffd24d' : '#5a4a22');
  }
  circle(ctx, s.x, s.y, r * 0.3, '#c8d8e8');
  ctx.fillStyle = '#eaf2fa';
  ctx.font = `bold ${Math.max(11, 13 * cam.zoom)}px monospace`;
  ctx.textAlign = 'center';
  ctx.fillText(st.name.toUpperCase(), s.x, s.y - r - 12);
  ctx.fillStyle = '#9fc4d8';
  ctx.font = `${Math.max(10, 11 * cam.zoom)}px monospace`;
  ctx.fillText('REFUEL · REPAIR · DELIVER', s.x, s.y + r + 18);
}

function drawAsteroid(ctx, cam, a, time) {
  const s = toScreen(cam, a.x, a.y);
  const r = a.r * cam.zoom;
  if (r < 1.5) return;
  ctx.fillStyle = '#6a6258';
  ctx.beginPath();
  for (let i = 0; i < a.verts.length; i++) {
    const ang = a.rot + time * a.spin + (i / a.verts.length) * Math.PI * 2;
    const rr = r * a.verts[i];
    const px = s.x + Math.cos(ang) * rr;
    const py = s.y + Math.sin(ang) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawCache(ctx, cam, c, time) {
  if (c.taken) return;
  const s = toScreen(cam, c.x, c.y + Math.sin(time * 2 + c.bob) * 4);
  const r = 12 * cam.zoom;
  if (r < 2) return;
  ctx.fillStyle = '#e8b23a';
  ctx.fillRect(s.x - r, s.y - r * 0.6, r * 2, r * 1.2);
  ctx.fillStyle = '#7a5c10';
  ctx.fillRect(s.x - r, s.y - r * 0.6, r * 2, 3);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = `bold ${Math.max(9, 10 * cam.zoom)}px monospace`;
  ctx.textAlign = 'center';
  ctx.fillText('◆', s.x, s.y + 4);
}

function drawAnomaly(ctx, cam, a, time) {
  if (a.found) return;
  const s = toScreen(cam, a.x, a.y);
  const pulse = 0.5 + 0.5 * Math.sin(time * 2.4);
  ring(ctx, s.x, s.y, (18 + pulse * 10) * cam.zoom, `rgba(190,120,255,${0.35 + pulse * 0.4})`, 2);
  circle(ctx, s.x, s.y, 6 * cam.zoom, '#c98cff');
  ctx.fillStyle = '#e3c8ff';
  ctx.font = `bold ${Math.max(10, 12 * cam.zoom)}px monospace`;
  ctx.textAlign = 'center';
  ctx.fillText('? ' + a.name.toUpperCase(), s.x, s.y - 26);
}

function drawBeacon(ctx, cam, b, time) {
  if (b.rescued || b.lost) return;
  const s = toScreen(cam, b.x, b.y);
  const blink = Math.sin(time * 4 + b.blink * 6) > -0.2;
  // Stranded ship: a small hull, listing, with a blinking beacon.
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(b.drift + Math.sin(time * 0.5) * 0.08);
  ctx.fillStyle = '#b8c4cc';
  ctx.beginPath();
  ctx.moveTo(16, 0); ctx.lineTo(-10, -8); ctx.lineTo(-14, 0); ctx.lineTo(-10, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5a6670';
  ctx.fillRect(-6, -3, 10, 6);
  ctx.restore();
  if (blink) circle(ctx, s.x, s.y - 14, 4, '#ff5a4d');
  if (!b.revealed) {
    ctx.fillStyle = 'rgba(255,90,77,0.85)';
    ctx.font = `bold ${Math.max(11, 13 * cam.zoom)}px monospace`;
    ctx.textAlign = 'center';
    ctx.fillText('? DISTRESS ?', s.x, s.y - 26);
    return;
  }
  // O2 ring: drains visibly, red when critical.
  const frac = b.o2 / b.maxO2;
  const col = frac > 0.5 ? '#7fd8a0' : frac > 0.25 ? '#ffd24d' : '#ff5a4d';
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(s.x, s.y, 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = col;
  ctx.beginPath();
  ctx.arc(s.x, s.y, 26, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = `bold ${Math.max(10, 12 * cam.zoom)}px monospace`;
  ctx.textAlign = 'center';
  const mm = Math.floor(b.o2 / 60);
  const ss = String(Math.floor(b.o2 % 60)).padStart(2, '0');
  ctx.fillText(`${b.name} · O2 ${mm}:${ss} · ${b.crew} CREW`, s.x, s.y - 34);
}

// --- the tug ---------------------------------------------------------------

function drawTug(ctx, cam, tug, time) {
  const s = toScreen(cam, tug.x, tug.y);
  // Exhaust.
  for (const p of tug.trail) {
    const tp = toScreen(cam, p.x, p.y);
    ctx.globalAlpha = Math.max(0, p.life * 1.4);
    circle(ctx, tp.x, tp.y, 3 + (0.5 - p.life) * 6, '#ff9a3d');
  }
  ctx.globalAlpha = 1;
  // Towed ship behind.
  if (tug.towing) {
    const back = { x: tug.x - Math.cos(tug.angle) * 44, y: tug.y - Math.sin(tug.angle) * 44 };
    const bs = toScreen(cam, back.x, back.y);
    ctx.strokeStyle = '#c8d8e8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(bs.x, bs.y);
    ctx.stroke();
    ctx.save();
    ctx.translate(bs.x, bs.y);
    ctx.rotate(tug.angle);
    ctx.fillStyle = '#b8c4cc';
    ctx.beginPath();
    ctx.moveTo(14, 0); ctx.lineTo(-9, -7); ctx.lineTo(-12, 0); ctx.lineTo(-9, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // Tug body: a chunky rescue tug with a lit cab and a tow hook.
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(tug.angle + Math.PI / 2);
  ctx.fillStyle = '#e8a13a';
  ctx.beginPath();
  ctx.moveTo(0, -18); ctx.lineTo(11, 8); ctx.lineTo(7, 14); ctx.lineTo(-7, 14); ctx.lineTo(-11, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2d3a44';
  ctx.fillRect(-6, -8, 12, 8);
  ctx.fillStyle = '#9fd8ff';
  ctx.fillRect(-4, -6, 8, 4);
  ctx.fillStyle = '#c8d8e8';
  ctx.fillRect(-2, 14, 4, 6);
  if (tug.thrusting) {
    ctx.fillStyle = '#ffb84d';
    ctx.beginPath();
    ctx.moveTo(-5, 20); ctx.lineTo(0, 20 + 10 + Math.random() * 8); ctx.lineTo(5, 20);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#ffd24d';
  ctx.font = `bold ${Math.max(10, 12 * cam.zoom)}px monospace`;
  ctx.textAlign = 'center';
  ctx.fillText('LANTERN RV-7', s.x, s.y + 34);
}

// --- scan pulses -------------------------------------------------------------

function drawPulses(ctx, cam, pulses) {
  for (const p of pulses) {
    const s = toScreen(cam, p.x, p.y);
    const frac = p.r / p.maxR;
    ring(ctx, s.x, s.y, p.r * cam.zoom, `rgba(120,220,255,${0.7 * (1 - frac)})`, 3);
    ring(ctx, s.x, s.y, p.r * 0.7 * cam.zoom, `rgba(120,220,255,${0.35 * (1 - frac)})`, 1);
  }
}

// --- HUD ----------------------------------------------------------------------

function bar(ctx, x, y, w, h, frac, fill, label, text) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 2, y + 2, (w - 4) * Math.max(0, Math.min(1, frac)), h - 4);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = '#eaf2fa';
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 6, y + h / 2 + 4);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w - 6, y + h / 2 + 4);
}

function drawHUD(ctx, tug, economy, system, pulses, scanCooldown) {
  // Top bar.
  ctx.fillStyle = 'rgba(4,10,18,0.82)';
  ctx.fillRect(0, 0, VIEW_W, 54);
  ctx.fillStyle = '#ffd24d';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('EMBERLINE', 14, 26);
  ctx.fillStyle = '#9fc4d8';
  ctx.font = '12px monospace';
  ctx.fillText('RESCUE TUG · EMBER REACH', 14, 44);
  bar(ctx, 300, 10, 190, 16, tug.fuel / 100, tug.fuel < 25 ? '#ff5a4d' : '#ffb84d', 'FUEL', `${Math.round(tug.fuel)}`);
  bar(ctx, 300, 30, 190, 16, tug.hull / 100, tug.hull < 30 ? '#ff5a4d' : '#7fd8a0', 'HULL', `${Math.round(tug.hull)}`);
  ctx.fillStyle = '#eaf2fa';
  ctx.font = 'bold 15px monospace';
  ctx.textAlign = 'left';
  const rescued = economy.rescued;
  const left = system.beacons.filter((b) => !b.rescued && !b.lost).length;
  ctx.fillText(`◈ ${economy.credits} CR`, 520, 24);
  ctx.fillText(`⚑ ${rescued}/${RESCUE_TARGET} RESCUED`, 640, 24);
  ctx.fillText(`✚ ${left} BEACONS`, 830, 24);
  ctx.fillStyle = economy.shiftLeft < 60 ? '#ff5a4d' : '#eaf2fa';
  ctx.font = 'bold 17px monospace';
  ctx.fillText(`SHIFT ${clockText(economy.shiftLeft)}`, 1000, 25);
  ctx.fillStyle = '#9fc4d8';
  ctx.font = '12px monospace';
  ctx.fillText(scanCooldown > 0 ? `SCAN ${scanCooldown.toFixed(1)}s` : 'SCAN READY [S]', 1000, 44);
  if (tug.towing) {
    ctx.fillStyle = '#ffd24d';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(`TOWING ${tug.towing.name} → DELIVER TO A STATION [E]`, 520, 44);
  }
  // Flare warning strip.
  if (pulses.flareWarn > 0) {
    ctx.fillStyle = 'rgba(255,90,40,0.85)';
    ctx.fillRect(0, 54, VIEW_W, 26);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`⚠ SOLAR FLARE IN ${Math.ceil(pulses.flareWarn)}s — SHELTER NEAR A STATION OR RIDE IT OUT`, VIEW_W / 2, 72);
  }
}

function drawLog(ctx, log) {
  const x = VIEW_W - 322;
  const y = 90;
  const w = 308;
  const h = 24 + log.length * 18 + 8;
  ctx.fillStyle = 'rgba(4,10,18,0.78)';
  ctx.fillRect(x, y, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = '#ffd24d';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('— SHIP LOG —', x + 10, y + 16);
  ctx.font = '11px monospace';
  log.slice(-8).forEach((entry, i) => {
    ctx.fillStyle = entry.tone === 'bad' ? '#ff8a7a' : entry.tone === 'good' ? '#8fe3ae' : '#c8d8e8';
    ctx.fillText(entry.text, x + 10, y + 38 + i * 18);
  });
  ctx.restore();
}

function drawMinimap(ctx, system, tug) {
  const mw = 190;
  const mh = Math.round((190 * WORLD.h) / WORLD.w);
  const x = 14;
  const y = VIEW_H - mh - 14;
  ctx.fillStyle = 'rgba(4,10,18,0.75)';
  ctx.fillRect(x - 6, y - 20, mw + 12, mh + 26);
  ctx.fillStyle = '#9fc4d8';
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('REACH MAP', x, y - 8);
  const sx = (wx) => x + (wx / WORLD.w) * mw;
  const sy = (wy) => y + (wy / WORLD.h) * mh;
  circle(ctx, sx(system.sun.x), sy(system.sun.y), 5, '#ffb84d');
  for (const p of system.planets) circle(ctx, sx(p.x), sy(p.y), 4, '#7fa8c8');
  for (const st of system.stations) {
    ctx.strokeStyle = '#8fb8d8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sx(st.x), sy(st.y), 5, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const b of system.beacons) {
    if (b.rescued || b.lost) continue;
    circle(ctx, sx(b.x), sy(b.y), b.revealed ? 3.5 : 2.5, b.revealed ? '#ff5a4d' : '#ff8a7a');
  }
  circle(ctx, sx(tug.x), sy(tug.y), 4, '#ffd24d');
  ring(ctx, sx(tug.x), sy(tug.y), 7, '#ffd24d', 1);
}

function drawHints(ctx, state) {
  ctx.fillStyle = 'rgba(4,10,18,0.7)';
  ctx.fillRect(0, VIEW_H - 26, VIEW_W, 26);
  ctx.fillStyle = '#9fc4d8';
  ctx.font = '12px monospace';
  ctx.textAlign = 'center';
  const towing = state.tug.towing ? 'E release tow · ' : 'E dock when close & slow · ';
  ctx.fillText(
    `WASD / ARROWS thrust · S scan · ${towing}CLICK scan at cursor · R refuel / P repair at stations · M mute`,
    VIEW_W / 2, VIEW_H - 9,
  );
}

// --- screens ------------------------------------------------------------------

function drawTitle(ctx, time) {
  ctx.fillStyle = 'rgba(2,6,12,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd24d';
  ctx.font = 'bold 64px monospace';
  ctx.fillText('EMBERLINE', VIEW_W / 2, 250);
  ctx.fillStyle = '#eaf2fa';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('RESCUE TUG OF THE EMBER REACH', VIEW_W / 2, 292);
  ctx.fillStyle = '#9fc4d8';
  ctx.font = '16px monospace';
  ctx.fillText('Ten ships are drifting with dead engines and draining air.', VIEW_W / 2, 350);
  ctx.fillText('You are the only tug on shift. Fly out, dock, tow them home.', VIEW_W / 2, 376);
  ctx.fillText('Fuel is the decision. Oxygen is the clock. Every rescue pays.', VIEW_W / 2, 402);
  ctx.fillStyle = '#ffd24d';
  ctx.font = 'bold 18px monospace';
  const blink = Math.sin(time * 3) > -0.3;
  if (blink) ctx.fillText('— PRESS ENTER OR CLICK TO START YOUR SHIFT —', VIEW_W / 2, 470);
  ctx.fillStyle = '#9fc4d8';
  ctx.font = '14px monospace';
  ctx.fillText('WASD thrust · S scan · E dock / deliver · R refuel · P repair · M mute', VIEW_W / 2, 520);
  ctx.fillText(`Rescue ${RESCUE_TARGET} ships before the 6:00 shift ends to be named Hero of the Reach.`, VIEW_W / 2, 548);
}

function drawOver(ctx, economy) {
  ctx.fillStyle = 'rgba(2,6,12,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = economy.triumph ? '#ffd24d' : '#eaf2fa';
  ctx.font = 'bold 52px monospace';
  ctx.fillText(economy.triumph ? 'HERO OF THE REACH' : 'SHIFT COMPLETE', VIEW_W / 2, 260);
  ctx.fillStyle = '#eaf2fa';
  ctx.font = '20px monospace';
  ctx.fillText(
    `${economy.rescued} ships rescued · ${economy.lost} lost · ${economy.found} finds · ${economy.credits} credits banked`,
    VIEW_W / 2, 320,
  );
  ctx.fillStyle = '#ffd24d';
  ctx.font = 'bold 24px monospace';
  ctx.fillText(`SCORE ${economy.rescued * 150 + economy.credits + economy.found * 40}`, VIEW_W / 2, 370);
  ctx.fillStyle = '#9fc4d8';
  ctx.font = '16px monospace';
  ctx.fillText('Press R to run another shift.', VIEW_W / 2, 430);
}

// --- main entry -----------------------------------------------------------------

export function render(ctx, state, time) {
  const { system, tug, economy, cam, pulses, log, scene } = state;
  ctx.fillStyle = '#04070d';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawStars(ctx, cam, system.stars, time);
  drawNebula(ctx, cam);
  drawSun(ctx, cam, system.sun, time);
  for (const p of system.planets) drawPlanet(ctx, cam, p, time);
  for (const st of system.stations) drawStation(ctx, cam, st, time);
  for (const a of system.asteroids) drawAsteroid(ctx, cam, a, time);
  for (const c of system.caches) drawCache(ctx, cam, c, time);
  for (const a of system.anomalies) drawAnomaly(ctx, cam, a, time);
  for (const b of system.beacons) drawBeacon(ctx, cam, b, time);
  drawPulses(ctx, cam, pulses.list);
  drawTug(ctx, cam, tug, time);
  // Nav marker (mouse click target).
  if (state.nav) {
    const s = toScreen(cam, state.nav.x, state.nav.y);
    ring(ctx, s.x, s.y, 10 + 3 * Math.sin(time * 4), '#7fd8ff', 2);
    ctx.fillStyle = '#7fd8ff';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('NAV', s.x, s.y - 16);
  }
  drawHUD(ctx, tug, economy, system, { flareWarn: state.flareWarn }, state.scanCooldown);
  drawLog(ctx, log);
  drawMinimap(ctx, system, tug);
  drawHints(ctx, state);
  if (state.phase === 'title') drawTitle(ctx, time);
  if (state.phase === 'over') drawOver(ctx, economy);
  if (scene) {
    ctx.fillStyle = 'rgba(4,10,18,0.55)';
    ctx.fillRect(VIEW_W - 150, VIEW_H - 26, 150, 26);
    ctx.fillStyle = '#9fc4d8';
    ctx.font = '11px monospace';
    ctx.textAlign = 'right';
    ctx.fillText('EMBERLINE · ' + scene.toUpperCase(), VIEW_W - 10, VIEW_H - 9);
  }
}
