// Sub-level of the peripherals: one LEDC (LED Control) PWM channel, from clock to LED.
// Structure (clock source, divider, timer, comparator, high- and low-speed groups, fade): Standard (ESP32 TRM, ESP-IDF LEDC docs).
// The drawing and the register values shown are a worked example.
import * as THREE from 'three';
import { makePart } from './common.js';
import { block, tube, Swarm } from './kit.js';
import { liveBox } from './core.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const DUTIES = [0.5, 0.25, 0.75, 1, 0, 0.05];
const RES = [[13, 5000], [8, 5000], [10, 1000], [16, 1000], [20, 50]];

export function buildLedc(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.ledcUI || (state.ledcUI = { d: 0, r: 0, fade: false });
  const base = block(44, 0.2, 18, '#0f1828', '', ''); base.position.set(0, -0.1, 0); group.add(base);

  const clk = liveBox(6, 0.8, 4, '#334155', { ppu: 60 }); clk.position.set(-17, 0.4, 0);
  add(clk, { id: 'clk', info: 'lblk', extra: 'clk', name: 'APB clock 80 MHz' });
  const div = liveBox(6, 0.8, 4, '#475569', { ppu: 60 }); div.position.set(-9.5, 0.4, 0);
  add(div, { id: 'div', info: 'lblk', extra: 'div', name: 'Clock divider' });
  const cnt = liveBox(7, 0.8, 4, '#5b21b6', { ppu: 60 }); cnt.position.set(-1.5, 0.4, 0);
  add(cnt, { id: 'cnt', info: 'lblk', extra: 'cnt', name: 'Timer counter' });
  const cmp = liveBox(7, 0.8, 4, '#7c3aed', { ppu: 60 }); cmp.position.set(7, 0.4, 0);
  add(cmp, { id: 'cmp', info: 'lblk', extra: 'cmp', name: 'Comparator + duty' });
  const pad = block(3, 1.4, 3, '#a16207', 'GPIO2', 'via matrix'); pad.position.set(14.5, 0.7, 0);
  add(pad, { id: 'pad', info: 'lblk', extra: 'pad', name: 'GPIO2', label: false });
  const ledMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, emissive: 0x000000, roughness: 0.3 });
  const led = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 2.2, 24), ledMat); led.position.set(19.5, 1.1, 0);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.2, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), ledMat); dome.position.set(19.5, 2.2, 0);
  const ledG = new THREE.Group(); ledG.add(led, dome);
  add(ledG, { id: 'led', info: 'lblk', extra: 'led', name: 'LED' });
  const wire = new THREE.Group();
  wire.add(tube([V(-14, 0.9, 0), V(-12.5, 0.9, 0)], 0.15, 0x22d3ee), tube([V(-6.5, 0.9, 0), V(-5, 0.9, 0)], 0.15, 0x22d3ee), tube([V(2, 0.9, 0), V(3.5, 0.9, 0)], 0.15, 0xa78bfa), tube([V(10.5, 0.9, 0), V(13, 0.9, 0)], 0.15, 0xfacc15), tube([V(16, 0.9, 0), V(18.3, 0.9, 0)], 0.15, 0xfacc15));
  group.add(wire);
  // the counter's sawtooth and the duty threshold, painted on a panel behind the blocks
  const ramp = liveBox(20, 0.2, 6, '#0b1220', { ppu: 50 }); ramp.position.set(-1.5, 0.1, -7.2);
  add(ramp, { id: 'ramp', info: 'lblk', extra: 'ramp', name: 'Counter vs duty', label: false });
  const sw = new Swarm(group, 0xffffff, 8, 0.25); sw.start([V(-14, 1.3, 0), V(18, 1.3, 0)], 1.2, true);

  let fadeT = 0;
  function duty() { return S.fade ? 0.5 - 0.5 * Math.cos(fadeT * 1.6) : DUTIES[S.d]; }
  function draw(ui, quiet) {
    const [bits, f] = RES[S.r];
    const d = duty(), top = 2 ** bits;
    const divider = 80e6 / (f * top);
    clk.userData.text(['clock source', 'APB 80 MHz']);
    div.userData.text(['divider', divider >= 1 ? `÷ ${divider.toFixed(3)}` : 'too slow!']);
    cnt.userData.text([`${bits}-bit timer`, `0 … ${top - 1}`]);
    cmp.userData.text(['duty', `${Math.round(d * top)} / ${top}`]);
    ramp.userData.draw((x, W, H) => {
      const y0 = H * 0.85, y1 = H * 0.15, yd = y0 - (y0 - y1) * d;
      x.lineWidth = 3; x.strokeStyle = '#a78bfa'; x.beginPath();
      for (let p = 0; p < 4; p++) { const a = W * (0.05 + p * 0.225), b = a + W * 0.225; x.moveTo(a, y0); x.lineTo(b, y1); x.lineTo(b, y0); }
      x.stroke();
      x.strokeStyle = '#facc15'; x.setLineDash([10, 6]); x.beginPath(); x.moveTo(W * 0.04, yd); x.lineTo(W * 0.96, yd); x.stroke(); x.setLineDash([]);
      x.fillStyle = '#e2e8f0'; x.font = `${H * 0.11}px DejaVu Sans, sans-serif`; x.textAlign = 'left';
      x.fillText('counter (violet) · duty (yellow): output high while counter < duty', W * 0.05, H * 0.08);
      x.fillStyle = '#facc15'; for (let p = 0; p < 4; p++) { const a = W * (0.05 + p * 0.225); x.fillRect(a, H * 0.9, W * 0.225 * d, H * 0.06); }
    });
    ledMat.emissive.setRGB(d, d * 0.12, d * 0.08);
    if (quiet) return;
    const lv = []; const N = 20;
    for (let p = 0; p < 4; p++) for (let i = 0; i < N; i++) lv.push(i < Math.round(d * N) ? 1 : 0);
    ui?.scope.show({ title: `${f} Hz · ${bits} bits · duty ${(d * 100).toFixed(1)} %`, unit: `one period = ${(1000 / f).toFixed(f >= 1000 ? 2 : 1)} ms`, channels: [{ name: 'GPIO2', color: '#facc15', levels: lv, hi: '3.3 V' }], marks: [{ from: 0, to: N, label: '1 period' }] });
    ui?.watch.show([
      { name: 'LEDC_HSTIMER0_CONF', value: (bits & 0x1f) | (Math.round(divider * 256) << 5), width: 32, note: `duty resolution = ${bits} bits; divider ${divider.toFixed(3)} as an 18-bit fixed-point number (10.8)` },
      { name: 'LEDC_HSCH0_DUTY', value: Math.round(d * top) << 4, width: 32, note: `${Math.round(d * top)} shifted left by 4 (4 fractional bits for fading)` },
      { name: 'GPIO_FUNC2_OUT_SEL_CFG', addr: '0x3FF4_4538', value: 71, width: 32, note: 'signal 71: LEDC high-speed channel 0' },
    ], 'Register watch · LEDC');
  }
  const act = (id, ui) => {
    if (id === 'duty') { S.fade = false; S.d = (S.d + 1) % DUTIES.length; draw(ui); ui.caption(S.d + 1, DUTIES.length, `ledcWrite(0, ${Math.round(DUTIES[S.d] * 2 ** RES[S.r][0])}): the comparator\'s threshold moves. The output is high while the counter is below the duty value, low after. The LED\'s average brightness is the fraction of time it is on: ${Math.round(DUTIES[S.d] * 100)} %. Your eye averages anything faster than about 100 Hz.`, 'Standard'); }
    if (id === 'res') {
      S.r = (S.r + 1) % RES.length; draw(ui);
      const [b, f] = RES[S.r];
      ui.caption(S.r + 1, RES.length, `${b} bits at ${f} Hz. The counter must count 2^${b} = ${2 ** b} steps in every period, so the clock reaching it must be ${f} × ${2 ** b} = ${(f * 2 ** b / 1e6).toFixed(3)} MHz, made by dividing 80 MHz by ${(80e6 / (f * 2 ** b)).toFixed(3)}. The trade-off: highest frequency × 2^bits ≤ 80 MHz. So 13 bits allows at most 9.77 kHz, 8 bits 312.5 kHz, 20 bits 76 Hz.`, 'Standard');
    }
    if (id === 'fade') { S.fade = !S.fade; draw(ui); ui.caption(S.fade ? 1 : 0, -1, 'Hardware fade: ledc_set_fade_with_time() tells the channel to step its duty by a small amount every few periods, by itself. The core sets it going and is free; an interrupt says when the fade has finished. Your Uno would need a loop that calls analogWrite() over and over.', 'Standard'); }
  };
  let acc = 0;
  const update = (dt, viewer) => {
    let m = sw.update(dt);
    if (S.fade) { fadeT += dt; acc += dt; draw(null, true); if (acc > 0.25) { acc = 0; draw(group.userData.ui); } m = true; }
    if (m) viewer.invalidate();
    return m;
  };
  const init = (ui) => { draw(ui); };
  return { key: 'ledc', group, parts, frameScale: 0.72, viewDir: V(0, 1, 0.75), initialExplode: 0, update, act, init: (ui) => { group.userData.ui = ui; init(ui); }, stop: () => sw.stop() };
}

export const LEDCINFO = {
  levelInfo(level) {
    if (level !== 'ledc') return null;
    return {
      title: 'LEDC: hardware PWM', subtitle: '8 high-speed + 8 low-speed channels · 4 + 4 timers · up to 20 bits', badge: 'Standard', noScale: true,
      what: 'A channel compares a free-running counter with a duty value and drives its output high while the counter is below it. The counter is clocked from APB (80 MHz), the 1 MHz REF_TICK or, for low-speed channels, an 8 MHz RC oscillator, through a fractional divider.',
      why: 'The ESP32 has no analogWrite() hardware in the AVR sense; LEDC is how it dims LEDs, drives servos and makes tones, with far finer steps (13 bits = 8192 levels against the Uno\'s 256) and hardware fading.',
      deeper: [
        'Press the three acts: change the duty, change the resolution (and see the frequency limit), and start a hardware fade.',
        'In arduino-esp32 version 2: ledcSetup(0, 5000, 13); ledcAttachPin(2, 0); ledcWrite(0, 4096). Version 3 merged these into ledcAttach(2, 5000, 13) and ledcWrite(2, 4096).',
        'High-speed channels change their duty glitch-free in hardware at the end of a period; low-speed channels need a software "update" bit. Both are fast; the names are historical.',
        'Register names are Standard; the bit packing of the timer register is simplified here.',
      ],
      facts: [['Channels', '16 (8 high-speed, 8 low-speed)'], ['Timers', '4 per group, shared by channels'], ['Resolution', '1–20 bits'], ['Example', '5 kHz allows up to 13 bits'], ['Rule', 'frequency × 2^bits ≤ clock']],
      actions: [['duty', '◐ Change the duty (6 steps)'], ['res', '⇅ Resolution vs frequency (5 steps)'], ['fade', '∿ Hardware fade on/off']],
      space: 'PWM drives most actuators on a small satellite: magnetorquers (coils that push against Earth\'s magnetic field to turn the spacecraft), reaction-wheel motors and heaters. Hardware PWM keeps running if the software stalls, which is good for a heater and bad for a motor: such designs add a watchdog that cuts the PWM.',
    };
  },
  PARTS: {
    lblk: (s, id) => {
      const T = {
        clk: ['Clock source', 'APB 80 MHz · REF_TICK 1 MHz · RC_FAST 8 MHz', 'The tick that drives the counter, before division.', 'The accuracy of the PWM frequency comes from here.'],
        div: ['Clock divider', 'fractional: 10 integer + 8 fractional bits', 'Divides the source to the counting rate the chosen frequency and resolution need. Fractional division means the average rate is exact even when the ratio is not a whole number.', 'Lets any frequency be chosen, not only 80 MHz / n.'],
        cnt: ['Timer counter', 'counts 0 … 2^bits − 1, then wraps', 'One full count is one PWM period. Several channels can share one timer (same frequency, different duties).', 'The time base.'],
        cmp: ['Comparator and duty register', 'output high while counter < duty', 'A digital comparator, evaluated every count.', 'The duty value sets the pulse width; the hardware does the rest.'],
        pad: ['GPIO2 via the matrix', 'signal 71', 'The channel\'s output, routed to any pin by the GPIO matrix.', 'PWM on any output pin.'],
        ramp: ['Counter and duty', 'the comparison, drawn over time', 'The violet sawtooth is the timer counting up and wrapping; the dashed yellow line is the duty value. The bars below show when the output is high.', 'PWM is just this comparison, repeated.'],
        led: ['LED', 'brightness = average current', 'Switched fully on and off thousands of times a second.', 'Switching wastes almost no power in the transistor, unlike a resistor that would dim it by burning the difference.'],
      }[id];
      return { title: T[0], subtitle: T[1], badge: 'Standard', what: T[2], why: T[3] };
    },
  },
};
