// input.js — keyboard and mouse, nothing else.
// One job: remember what the player is holding and where they clicked.
export function createInput() {
  return {
    keys: new Set(),
    pressed: new Set(), // keys pressed since last frame (edge-triggered)
    mouse: { x: 0, y: 0, clicked: false, cx: 0, cy: 0 },
  };
}

export function attachInput(input, canvas) {
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) input.pressed.add(e.code);
    input.keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.code);
  });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = e.clientX - r.left;
    input.mouse.y = e.clientY - r.top;
  });
  canvas.addEventListener('click', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.cx = e.clientX - r.left;
    input.mouse.cy = e.clientY - r.top;
    input.mouse.clicked = true;
  });
  window.addEventListener('blur', () => input.keys.clear());
}

// Was this key pressed since the last frame? Consumes the press.
export function wasPressed(input, code) {
  if (input.pressed.has(code)) {
    input.pressed.delete(code);
    return true;
  }
  return false;
}

// Clear the edge-triggered presses at the end of a frame.
export function endFrame(input) {
  input.pressed.clear();
  input.mouse.clicked = false;
}
