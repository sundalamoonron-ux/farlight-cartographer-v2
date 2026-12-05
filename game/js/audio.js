// audio.js — one job: tiny WebAudio bleeps. No audio files, nothing fetched:
// a blip for clicks, a ping for scans, a chime for discoveries, a low sweep
// for jumps. Created on the first user gesture; M toggles mute.
export function newAudio() {
  return { ctx: null, muted: false };
}

function ensure(audio) {
  if (!audio.ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      audio.ctx = new AC();
    } catch {
      audio.ctx = null;
    }
  }
  if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume();
  return audio.ctx;
}

function tone(audio, freq, dur, type, gain, when = 0) {
  if (audio.muted) return;
  const ctx = ensure(audio);
  if (!ctx) return;
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export function blip(audio) { tone(audio, 660, 0.07, 'square', 0.04); }
export function scanPing(audio) { tone(audio, 880, 0.5, 'sine', 0.06); tone(audio, 1320, 0.4, 'sine', 0.04, 0.12); }
export function discoveryChime(audio) {
  tone(audio, 523, 0.25, 'triangle', 0.07);
  tone(audio, 659, 0.25, 'triangle', 0.07, 0.12);
  tone(audio, 784, 0.4, 'triangle', 0.08, 0.24);
}
export function jumpSweep(audio) {
  if (audio.muted) return;
  const ctx = ensure(audio);
  if (!ctx) return;
  const t0 = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(160, t0);
  osc.frequency.exponentialRampToValueAtTime(520, t0 + 0.5);
  g.gain.setValueAtTime(0.05, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.55);
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + 0.6);
}
export function badBuzz(audio) { tone(audio, 140, 0.3, 'sawtooth', 0.05); }
