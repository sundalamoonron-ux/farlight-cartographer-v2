// audio.js — tiny WebAudio bleeps, made from nothing but oscillators.
// One job: give the tug a voice. Silent until the first key or click.
let ctx = null;
let muted = false;

function ensure() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    return null;
  }
  return ctx;
}

// Unlock audio on the first gesture (browsers demand one).
export function unlockAudio() {
  const c = ensure();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

// One short tone: frequency, seconds, wave shape, volume.
export function blip(freq, dur = 0.12, type = 'sine', vol = 0.08) {
  if (muted) return;
  const c = ensure();
  if (!c) return;
  try {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    o.connect(g).connect(c.destination);
    o.start();
    o.stop(c.currentTime + dur);
  } catch {
    // Audio is garnish; a silent tug still flies.
  }
}

// Named sounds the game uses.
export const sfx = {
  scan() { blip(660, 0.18, 'sine', 0.07); setTimeout(() => blip(880, 0.14, 'sine', 0.05), 90); },
  dock() { blip(392, 0.1, 'triangle', 0.09); setTimeout(() => blip(523, 0.16, 'triangle', 0.09), 100); },
  rescue() { [523, 659, 784].forEach((f, i) => setTimeout(() => blip(f, 0.22, 'triangle', 0.09), i * 110)); },
  lost() { blip(220, 0.4, 'sawtooth', 0.05); setTimeout(() => blip(165, 0.5, 'sawtooth', 0.05), 160); },
  pickup() { blip(988, 0.1, 'square', 0.04); },
  alarm() { blip(440, 0.12, 'square', 0.05); setTimeout(() => blip(440, 0.12, 'square', 0.05), 180); },
  flare() { blip(110, 0.5, 'sawtooth', 0.06); },
  click() { blip(740, 0.05, 'sine', 0.04); },
};
