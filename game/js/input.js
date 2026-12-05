// input.js — one job: turn mouse clicks and key presses into game actions.
// Hit-testing reuses the button rects render.js records each frame, and the
// system positions the galaxy defines.
import { jumpCost } from './galaxy.js';

export function attachInput(canvas, state, actions) {
  canvas.addEventListener('click', (ev) => {
    const rect = canvas.getBoundingClientRect();
    const x = (ev.clientX - rect.left) * (canvas.width / rect.width);
    const y = (ev.clientY - rect.top) * (canvas.height / rect.height);
    handleClick(state, actions, x, y);
  });
  window.addEventListener('keydown', (ev) => {
    if (ev.repeat) return;
    handleKey(state, actions, ev.key.toLowerCase());
  });
}

export function handleClick(state, actions, x, y) {
  // buttons first (they sit on top of the map)
  for (const b of state.ui.buttons) {
    if (b.enabled && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      doAction(state, actions, b.id);
      return;
    }
  }
  // then systems on the map
  let best = null;
  let bestD = 22;
  for (const sys of state.galaxy.systems) {
    const d = Math.hypot(sys.x - x, sys.y - y);
    if (d < bestD) { best = sys; bestD = d; }
  }
  if (best) {
    state.selectedId = best.id;
    state.routeCost = jumpCost(state.ship, best);
    actions.blip();
    if (state.phase === 'start') state.phase = 'play';
  }
}

export function handleKey(state, actions, key) {
  if (state.phase === 'won' || state.phase === 'lost') {
    if (key === 'r') actions.restart();
    return;
  }
  if (key === 'h') {
    state.phase = state.phase === 'help' ? 'play' : 'help';
    return;
  }
  if (key === 'm') { actions.toggleMute(); return; }
  if (state.phase === 'start') {
    if (key === 'enter' || key === ' ') state.phase = 'play';
    return;
  }
  if (state.phase === 'help') return;
  if (key === 'j') return doAction(state, actions, 'jump');
  if (key === 's') return doAction(state, actions, 'scan');
  if (key === 'v') return doAction(state, actions, 'survey');
  if (key === 'r') return doAction(state, actions, 'refuel');
  if (key === 'p') return doAction(state, actions, 'repair');
  if (key === 'g') return doAction(state, actions, 'scoop');
  if (key === 'c') return doAction(state, actions, 'claim');
  if (key === 'x') return doAction(state, actions, 'rescue');
  if (key === 'arrowright' || key === 'arrowdown' || key === 'arrowleft' || key === 'arrowup') {
    cycleSelection(state, key);
  }
}

function cycleSelection(state, key) {
  const systems = state.galaxy.systems;
  const cur = systems.findIndex((s) => s.id === state.selectedId);
  const next = (cur + (key === 'arrowright' || key === 'arrowdown' ? 1 : -1) + systems.length) % systems.length;
  state.selectedId = systems[next].id;
  state.routeCost = jumpCost(state.ship, systems[next]);
}

function doAction(state, actions, id) {
  if (state.ship.flight) return; // busy flying
  if (id === 'jump') actions.jump();
  if (id === 'scan') actions.scan();
  if (id === 'survey') actions.survey();
  if (id === 'refuel') actions.refuel();
  if (id === 'repair') actions.repair();
  if (id === 'scoop') actions.scoop();
  if (id === 'claim') actions.claim();
  if (id === 'rescue') actions.rescue();
}
