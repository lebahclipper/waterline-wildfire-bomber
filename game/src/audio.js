// Tiny WebAudio synth: engine hum that follows the throttle, a drop siren
// blip, scoop splashes and win/lose stingers. No audio files, no network.

let ctx = null;
let engine = null;
let muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 72;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const gain = ctx.createGain();
    gain.gain.value = 0.0;
    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start();
    engine = { osc, gain, filter };
  } catch { ctx = null; }
}

export function setEngine(throttle, flying) {
  if (!ctx || !engine) return;
  const t = ctx.currentTime;
  engine.osc.frequency.setTargetAtTime(58 + throttle * 64, t, 0.1);
  engine.filter.frequency.setTargetAtTime(240 + throttle * 420, t, 0.1);
  engine.gain.gain.setTargetAtTime(muted || !flying ? 0 : 0.028 + throttle * 0.03, t, 0.15);
}

function blip(freqA, freqB, dur, type = 'sine', vol = 0.12) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqA, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqB), t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

export const sfx = {
  drop() { blip(880, 440, 0.35, 'triangle', 0.14); },
  hit() { blip(520, 1040, 0.3, 'sine', 0.14); setTimeout(() => blip(780, 1560, 0.35, 'sine', 0.1), 120); },
  miss() { blip(300, 160, 0.4, 'sine', 0.1); },
  scoop() { blip(240, 520, 0.25, 'sine', 0.07); },
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, f, 0.4, 'triangle', 0.13), i * 150)); },
  lose() { blip(320, 70, 0.9, 'sawtooth', 0.1); },
};

export function toggleMute() { muted = !muted; return muted; }
