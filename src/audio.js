// Sound, synthesised with Web Audio: no files to download, nothing to load.
//
// Browsers keep audio asleep until the player touches the screen, so unlock()
// is called on the first pointerdown and every sound checks that the context
// exists before it fires.

let ctx = null;
let master = null;
let noise = null;

export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.32;
    master.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
}

function burst({ dur, freq, q = 1, gain = 0.6, type = 'lowpass', sweep = 0 }) {
  if (!ctx) return;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  filter.Q.value = q;
  if (sweep) filter.frequency.exponentialRampToValueAtTime(Math.max(60, freq * sweep), ctx.currentTime + dur);
  const env = ctx.createGain();
  env.gain.setValueAtTime(gain, ctx.currentTime);
  env.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  src.connect(filter).connect(env).connect(master);
  src.start();
  src.stop(ctx.currentTime + dur);
}

function tone({ freq, dur, gain = 0.3, type = 'sine', to = null }) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(30, to), ctx.currentTime + dur);
  env.gain.setValueAtTime(gain, ctx.currentTime);
  env.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  osc.connect(env).connect(master);
  osc.start();
  osc.stop(ctx.currentTime + dur);
}

export function shot(weaponId) {
  if (!ctx) return;
  if (weaponId === 'shotgun') {
    burst({ dur: 0.28, freq: 1400, gain: 0.9, sweep: 0.15 });
    tone({ freq: 90, to: 40, dur: 0.22, gain: 0.4, type: 'square' });
  } else if (weaponId === 'rifle') {
    burst({ dur: 0.09, freq: 2600, gain: 0.5, sweep: 0.4 });
    tone({ freq: 240, to: 120, dur: 0.07, gain: 0.18, type: 'square' });
  } else {
    burst({ dur: 0.12, freq: 1800, gain: 0.55, sweep: 0.3 });
    tone({ freq: 180, to: 90, dur: 0.09, gain: 0.2, type: 'square' });
  }
}

export function explosion() {
  if (!ctx) return;
  burst({ dur: 0.6, freq: 900, gain: 1, sweep: 0.06 });
  tone({ freq: 120, to: 30, dur: 0.5, gain: 0.5, type: 'sine' });
}

export function hit() {
  if (!ctx) return;
  tone({ freq: 900, to: 1400, dur: 0.06, gain: 0.18, type: 'triangle' });
}

export function hurt() {
  if (!ctx) return;
  tone({ freq: 220, to: 90, dur: 0.18, gain: 0.25, type: 'sawtooth' });
}

export function pickup() {
  if (!ctx) return;
  tone({ freq: 620, to: 980, dur: 0.12, gain: 0.18, type: 'triangle' });
}

export function jetpack() {
  if (!ctx) return;
  burst({ dur: 0.05, freq: 700, gain: 0.06, sweep: 0.8 });
}
