// sound.js — the Bench's sounds (Phase 3b), every one synthesised live with the Web Audio API: filtered noise and simple
// oscillators, no audio files. Taken from Serajus's ESP32 test bench (Test_FEATURE/ESP32-3D/source/src/sound.js) and
// extended with the meter's beep, the plug and the IC extractor.
let ac = null, master = null, noiseBuf = null, on = true;
try { on = localStorage.getItem('uno-bench-sound') !== 'off'; } catch (e) { /* storage may be blocked */ }

export function unlock() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = on ? 0.55 : 0;
    master.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
export const isOn = () => on;
export function setOn(v) {
  on = v;
  try { localStorage.setItem('uno-bench-sound', v ? 'on' : 'off'); } catch (e) { /* ignore */ }
  if (master) master.gain.setTargetAtTime(v ? 0.55 : 0, ac.currentTime, 0.05);
}

function noise(loop = true) { const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = loop; s.loopStart = Math.random(); return s; }
function filt(type, freq, q = 1) { const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; return f; }
function gain(v = 0) { const g = ac.createGain(); g.gain.value = v; return g; }
function chain(...n) { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[n.length - 1]; }

// A short burst of filtered noise (clicks, crackles, thuds)
function burst(type, freq, q, vol, dur, at = 0) {
  if (!ac || !on) return;
  const t = ac.currentTime + at, s = noise(false), g = gain(0);
  chain(s, filt(type, freq, q), g, master);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.start(t, Math.random()); s.stop(t + dur + 0.02);
}
// A short pitched tone with an optional pitch sweep
function tone(f0, f1, vol, dur, type = 'sine', at = 0) {
  if (!ac || !on) return;
  const t = ac.currentTime + at, o = ac.createOscillator(), g = gain(0);
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  chain(o, g, master);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.start(t); o.stop(t + dur + 0.02);
}

// Continuous sound while a tool is working. Returns { tick(dt, contact), stop() }.
export function toolLoop(kind) {
  if (!ac) return { tick() {}, stop() {} };
  const out = gain(0), nodes = [];
  out.connect(master);
  let level = 0.3;
  if (kind === 'iron') {            // soft hiss of flux boiling
    const s = noise(); chain(s, filt('bandpass', 3800, 0.9), out); s.start(); nodes.push(s);
    level = 0.22;
  } else if (kind === 'air') {      // rushing air and a small fan motor
    const s = noise(); chain(s, filt('lowpass', 1100, 0.7), out); s.start(); nodes.push(s);
    const o = ac.createOscillator(), og = gain(0.05); o.type = 'triangle'; o.frequency.value = 165;
    const lfo = ac.createOscillator(), lg = gain(6); lfo.frequency.value = 7; chain(lfo, lg); lg.connect(o.frequency);
    chain(o, og, out); o.start(); lfo.start(); nodes.push(o, lfo);
    level = 0.42;
  } else {                          // acid: a fine fizz
    const s = noise(); chain(s, filt('bandpass', 2400, 1.4), out); s.start(); nodes.push(s);
    level = 0.12;
  }
  out.gain.setTargetAtTime(level, ac.currentTime, 0.06);
  return {
    tick(dt, contact) {
      out.gain.setTargetAtTime(contact ? level : level * 0.35, ac.currentTime, 0.05);
      if (!contact || !on) return;
      if (kind === 'iron' && Math.random() < dt * 22) burst('highpass', 5000 + Math.random() * 3000, 0.7, 0.18 + Math.random() * 0.2, 0.012 + Math.random() * 0.02);
      if (kind === 'acid' && Math.random() < dt * 14) { const f = 380 + Math.random() * 500; tone(f, f * 2.2, 0.09, 0.06 + Math.random() * 0.05); }
      if (kind === 'air' && Math.random() < dt * 3) burst('highpass', 4000, 0.5, 0.05, 0.05);
    },
    stop() {
      const t = ac.currentTime;
      out.gain.cancelScheduledValues(t);
      out.gain.setTargetAtTime(0, t, 0.06);
      for (const n of nodes) n.stop(t + 0.4);
    },
  };
}

export const sfx = {
  pick() { burst('highpass', 2500, 0.8, 0.22, 0.03); tone(900, 700, 0.05, 0.05); },
  drop() { tone(150, 55, 0.35, 0.16); burst('lowpass', 700, 0.7, 0.25, 0.06); },
  melt() { tone(1900, 1700, 0.12, 0.22, 'sine'); tone(2850, 2600, 0.05, 0.18, 'sine', 0.01); burst('highpass', 6000, 0.6, 0.15, 0.02); },
  dissolve() { for (let i = 0; i < 9; i++) { const f = 300 + Math.random() * 700; tone(f, f * 2, 0.08, 0.07, 'sine', i * 0.05); } burst('bandpass', 2000, 1, 0.2, 0.5); },
  nope() { tone(240, 200, 0.09, 0.12, 'triangle'); tone(190, 160, 0.09, 0.16, 'triangle', 0.12); },
  swish() { if (!ac || !on) return; const t = ac.currentTime, s = noise(false), f = filt('bandpass', 600, 1.2), g = gain(0);
    chain(s, f, g, master); f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(2500, t + 0.25);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    s.start(t); s.stop(t + 0.35); },
  seat() { burst('highpass', 3000, 0.9, 0.25, 0.02); burst('highpass', 3600, 0.9, 0.2, 0.02, 0.06); tone(520, 480, 0.06, 0.08, 'triangle', 0.02); },
  select() { tone(700, 900, 0.05, 0.06, 'sine'); },
  plug(inOut) { burst('highpass', 1800, 0.9, 0.3, 0.025); tone(inOut ? 380 : 300, inOut ? 300 : 380, 0.08, 0.07, 'triangle', 0.015); burst('lowpass', 900, 0.7, 0.18, 0.05, 0.03); },
  probe() { burst('highpass', 5200, 0.8, 0.16, 0.015); tone(2400, 2200, 0.03, 0.04); },
  dial() { burst('highpass', 3500, 1.2, 0.22, 0.012); burst('highpass', 3000, 1.2, 0.12, 0.01, 0.03); },
  pull() { burst('lowpass', 1200, 0.8, 0.28, 0.05); tone(260, 420, 0.06, 0.12, 'triangle'); },
  press(down) { burst('highpass', down ? 4200 : 3600, 1, 0.22, 0.012); },
};

// The continuity beeper: a steady 2.7 kHz tone while the probes see a short (like a meter's piezo)
let beeper = null;
export function beep(onNow) {
  if (!ac || !on) { if (beeper) { beeper.o.stop(); beeper = null; } return; }
  if (onNow && !beeper) {
    const o = ac.createOscillator(), g = gain(0); o.type = 'square'; o.frequency.value = 2700;
    chain(o, filt('lowpass', 5000, 0.7), g, master); g.gain.setTargetAtTime(0.06, ac.currentTime, 0.01); o.start();
    beeper = { o, g };
  } else if (!onNow && beeper) {
    beeper.g.gain.setTargetAtTime(0, ac.currentTime, 0.01); beeper.o.stop(ac.currentTime + 0.05); beeper = null;
  }
}

// ---- Phase 5a: the Circuit Lab's buzzers and relays -----------------------------------------------------------
// A buzzer's voice: a square wave at the frequency the lab reports (an active buzzer's own 2400 Hz, or the passive
// one's drive), its level from the data sheet's sound pressure: 92 dB plays at the reference gain, every 20 dB lower
// a tenth of it. The page cannot reproduce a sound pressure; it keeps the sheet's proportions between parts.
const voices = new Map();
export function buzzers(list) {
  if (!ac) return;
  const seen = new Set();
  for (const { id, freq, db } of list) {
    if (!on || !(freq > 20) || !(db > 30)) continue;
    seen.add(id);
    let v = voices.get(id);
    if (!v) {
      const o = ac.createOscillator(), g = gain(0); o.type = 'square';
      chain(o, filt('lowpass', 7000, 0.7), g, master); o.start();
      v = { o, g }; voices.set(id, v);
    }
    v.o.frequency.setTargetAtTime(Math.min(freq, 12000), ac.currentTime, 0.005);
    v.g.gain.setTargetAtTime(0.10 * 10 ** ((db - 92) / 20), ac.currentTime, 0.015);
  }
  for (const [id, v] of voices) if (!seen.has(id)) { v.g.gain.setTargetAtTime(0, ac.currentTime, 0.01); v.o.stop(ac.currentTime + 0.08); voices.delete(id); }
}
export function relayClick(pulledIn) {
  burst('highpass', pulledIn ? 2600 : 2200, 1.1, 0.35, 0.018);
  burst('bandpass', pulledIn ? 900 : 700, 1.4, 0.22, 0.03, 0.004);
}
