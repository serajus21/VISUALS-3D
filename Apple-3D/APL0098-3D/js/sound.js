// Sound effects, made on the spot with the Web Audio API: no sound files, so it works offline.
// Every sound is built from two ingredients:
//   tone  - an oscillator (a pure electrical-style wave) whose pitch can glide, shaped by a volume envelope
//   noise - random samples (like radio hiss) passed through a band-pass filter; sweeping the filter's
//           centre frequency up or down gives the "whoosh" of air.
// Browsers allow sound only after the first click or key press, so nothing plays before that.

// Copied from RAM-3D (self-contained, to be merged later into one file shared by every explorer).
const KEY = 'apl0098-3d.sound';
let ctx = null, master = null, noiseBuf = null;
let enabled = localStorage.getItem(KEY) !== 'off';
const VOLUME = 0.35;

function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = enabled ? VOLUME : 0; master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
}
['pointerdown', 'keydown'].forEach((e) => window.addEventListener(e, unlock, { capture: true }));
const ready = () => enabled && ctx && ctx.state === 'running';

// Volume envelope: quick rise (attack), then an exponential fade (decay), as a struck object does.
function env(g, t, peak, attack, dur) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}
function tone(f0, f1, dur, { type = 'sine', gain = 0.3, attack = 0.005, delay = 0 } = {}) {
  if (!ready()) return;
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  env(g, t, gain, attack, dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(f0, f1, dur, { gain = 0.3, q = 1.2, attack = 0.08, delay = 0 } = {}) {
  if (!ready()) return;
  const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; f.type = 'bandpass'; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  env(g, t, gain, attack, dur);
  s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + dur + 0.02);
}

// A very quiet, low-pass filtered breath (only the low, soft part of the noise is kept).
function breath(f0, f1, dur, gain) {
  if (!ready()) return;
  const t = ctx.currentTime, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = noiseBuf; f.type = 'lowpass'; f.Q.value = 0.5;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  env(g, t, gain, dur * 0.4, dur);
  src.connect(f).connect(g).connect(master); src.start(t); src.stop(t + dur + 0.02);
}

// While a part is being moved or turned: a continuous, quiet "gliding" sound whose loudness and
// brightness follow how fast you move. It fades to silence when you hold still.
let drag = null;
function dragStart() {
  if (!ready() || drag) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 250; f.Q.value = 0.6;
  const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = 110;
  const og = ctx.createGain(); og.gain.value = 0.35;
  const g = ctx.createGain(); g.gain.value = 0.0001;
  src.connect(f).connect(g); o.connect(og).connect(g); g.connect(master);
  src.start(t); o.start(t);
  drag = { src, f, o, g };
}
function dragMove(speed) {                     // speed in screen pixels per millisecond
  if (!drag) return;
  const v = Math.min(1, speed / 1.2), t = ctx.currentTime;
  drag.g.gain.cancelScheduledValues(t);
  drag.g.gain.setTargetAtTime(0.0001 + 0.05 * v, t, 0.04);
  drag.g.gain.setTargetAtTime(0.0001, t + 0.09, 0.08);            // fades if no further movement arrives
  drag.f.frequency.setTargetAtTime(250 + 650 * v, t, 0.06);
  drag.o.frequency.setTargetAtTime(110 + 50 * v, t, 0.06);
}
function dragEnd() {
  if (!drag) return;
  const d = drag, t = ctx.currentTime; drag = null;
  d.g.gain.cancelScheduledValues(t); d.g.gain.setTargetAtTime(0.0001, t, 0.05);
  d.src.stop(t + 0.3); d.o.stop(t + 0.3);
}

function chord(root) {
  for (const [m, g] of [[1, 0.035], [1.5, 0.018], [2, 0.012]]) {
    tone(root * m, root * m, 1.3, { gain: g, attack: 0.02 });
    tone(root * m + 0.8, root * m + 0.8, 1.3, { gain: g * 0.7, attack: 0.02 });
  }
}

export const sfx = {
  dragStart, dragMove, dragEnd,
  get on() { return enabled; },
  setOn(on) {
    enabled = on; localStorage.setItem(KEY, on ? 'on' : 'off');
    if (master) master.gain.setTargetAtTime(on ? VOLUME : 0, ctx.currentTime, 0.02);
    if (on) { unlock(); setTimeout(() => sfx.toggle(true), 30); }
  },
  click()   { tone(2200, 1800, 0.035, { gain: 0.08 }); },                     // any plain button
  toggle(on) {                                                                 // a switch: rising = on, falling = off
    const [a, b] = on ? [660, 990] : [880, 590];
    tone(a, a, 0.07, { type: 'triangle', gain: 0.14 }); tone(b, b, 0.09, { type: 'triangle', gain: 0.14, delay: 0.06 });
  },
  // Explode / assemble: one warm, low pure note that swells in slowly and glides a little,
  // with a faint octave above for body. No noise at all, so nothing in it can sound harsh.
  explode() {
    tone(196, 233, 1.0, { gain: 0.06, attack: 0.3 }); tone(392, 466, 0.8, { gain: 0.012, attack: 0.35 });
  },
  assemble() {
    tone(233, 196, 0.9, { gain: 0.06, attack: 0.25 }); tone(466, 392, 0.7, { gain: 0.012, attack: 0.3 });
    tone(147, 147, 0.5, { gain: 0.05, attack: 0.06, delay: 0.55 });          // settles on a quiet low D
  },
  tick()    { tone(2600, 2600, 0.014, { type: 'square', gain: 0.025, attack: 0.001 }); },   // slider detent
  select()  { tone(1320, 1320, 0.09, { gain: 0.10 }); tone(1980, 1980, 0.07, { gain: 0.04, delay: 0.01 }); },
  grab()    { tone(260, 200, 0.05, { type: 'triangle', gain: 0.18, attack: 0.002 }); },
  drop()    { tone(170, 90, 0.10, { gain: 0.28, attack: 0.002 }); noise(1200, 600, 0.04, { gain: 0.08, attack: 0.002 }); },
  flip()    { noise(500, 1800, 0.25, { gain: 0.22 }); noise(1800, 500, 0.3, { gain: 0.22, delay: 0.22 }); },
  deeper()  {},                                                                // changing level: silent (by request)
  upward()  {},
  reset()   { [784, 659, 523].forEach((f, i) => tone(f, f, 0.16, { type: 'triangle', gain: 0.11, delay: i * 0.08 })); },
  page(back = false) {                                                         // tour / journey card: a crisp, short double tick
    const [a, b] = back ? [1100, 1600] : [1600, 1100];
    tone(a, a * 0.9, 0.03, { gain: 0.07, attack: 0.002 }); tone(b, b * 0.9, 0.035, { gain: 0.05, attack: 0.002, delay: 0.045 });
  },
  whoosh()  { noise(400, 1600, 0.3, { gain: 0.18 }); },
  ticking() {                                                                  // the journey sets off: a short run of clock ticks
    for (let i = 0; i < 5; i++) tone(2400, 2200, 0.018, { type: 'square', gain: 0.03, attack: 0.001, delay: i * 0.11 });
  },
};
