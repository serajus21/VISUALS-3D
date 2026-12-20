// Peripheral level: Timer/Counter0 as Arduino's init() sets it up: fast PWM, prescaler 64, so TCNT0 counts
// 0..255 every 1.024 ms (976.56 Hz). Output compare A drives pin 6 (PD6, OC0A) for analogWrite(6, x);
// the overflow interrupt runs millis(). Settings Standard (ArduinoCore-avr wiring.c, wiring_analog.c; datasheet).
// The counting is slowed down about 4000 times so that the eye can follow it.
import * as THREE from 'three';
import { makePart } from './common.js';
import { block, tube, Swarm } from './kit.js';
import { liveBox } from './core.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const DUTIES = [64, 128, 191, 0, 255];

export function buildTimer(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.tmUI || (state.tmUI = { tcnt: 0, ocr: 128, run: true, ovf: 0, millis: 0, step: 0 });
  S.step = 0; S.run = true;
  let ui = null;
  const base = block(44, 0.2, 24, '#0f1828', '', ''); base.position.set(0, -0.1, 0); group.add(base);

  const B = (id, x, z, w, d, c, t, sub, name) => { const m = block(w, 1, d, c, t, sub); m.position.set(x, 0.5, z); add(m, { id, info: 'tpart', extra: id, name: name || t, label: false }); return m; };
  B('clk', -18, -6, 5, 3.5, '#475569', '16 MHz', 'system clock');
  B('pre', -11.5, -6, 5, 3.5, '#6d28d9', '÷ 64', 'prescaler (CS0 = 011)');
  // TCNT0 as a bar of 32 segments (8 counts each), the counter itself
  const segs = [];
  const segMat = (on) => new THREE.MeshStandardMaterial({ color: on ? 0x8b5cf6 : 0x1e1b4b, emissive: on ? 0x2e1065 : 0 });
  const bar = new THREE.Group();
  for (let i = 0; i < 32; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.6, 3), segMat(false)); m.position.set(-6 + i * 0.5, 0.3, -6); bar.add(m); segs.push(m); }
  add(bar, { id: 'tcnt', info: 'tpart', extra: 'tcnt', name: 'TCNT0: the counter (0–255)', labelAnchor: V(-6, 0.6, -7.5) });
  const tcntBox = liveBox(5, 0.6, 2.4, '#4c1d95', { ppu: 60 }); tcntBox.position.set(13.5, 0.3, -6); group.add(tcntBox);
  // compare register and comparator
  const ocrBox = liveBox(6, 0.8, 3, '#7c3aed', { ppu: 60 }); ocrBox.position.set(-6, 0.4, 0.5);
  add(ocrBox, { id: 'ocr', info: 'tpart', extra: 'ocr', name: 'OCR0A: compare value', labelAnchor: V(-3, 0.4, 1.5) });
  const cmp = B('cmp', 3, 0.5, 6, 3, '#a21caf', '=', 'comparator: TCNT0 = OCR0A ?', 'Comparator');
  const marker = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.4, 3.6), new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x7a5a00 })); group.add(marker);
  // waveform generator and the pin
  B('wgm', 11, 0.5, 6, 3, '#be185d', 'Waveform', 'set at 0 · clear at match');
  const pinBox = liveBox(4, 0.9, 3, '#9ca3af', { ppu: 60 }); pinBox.position.set(18, 0.45, 0.5);
  add(pinBox, { id: 'pin', info: 'tpart', extra: 'pin', name: 'Pin 6 (PD6, OC0A)', labelAnchor: V(2, 0.45, 1.5) });
  const ledMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0, transparent: true, opacity: 0.9 });
  const led = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.4, 20), ledMat); led.position.set(18, 0.7, 5.5);
  const ledG = new THREE.Group(); ledG.add(led); add(ledG, { id: 'led', info: 'tpart', extra: 'led', name: 'An LED on pin 6 (example)', labelAnchor: V(18.9, 1.4, 5.5) });
  // overflow flag and interrupt
  const ovfBox = liveBox(7, 0.8, 3, '#be123c', { ppu: 60 }); ovfBox.position.set(-6, 0.4, 7);
  add(ovfBox, { id: 'ovf', info: 'tpart', extra: 'ovf', name: 'Overflow: TOV0 → millis()', labelAnchor: V(-3.5, 0.4, 1.5) });
  const msBox = liveBox(8, 0.8, 3, '#334155', { ppu: 60 }); msBox.position.set(4, 0.4, 7);
  add(msBox, { id: 'millis', info: 'tpart', extra: 'millis', name: 'millis() counter', labelAnchor: V(4, 0.4, 1.5) });
  const g = new THREE.Group();
  for (const p of [[[-15.5, -6], [-14, -6]], [[-9, -6], [-6.3, -6]], [[10, -6], [11, -6]], [[3, -4.3], [3, -1]], [[-3, 0.5], [0, 0.5]], [[6, 0.5], [8, 0.5]], [[14, 0.5], [16, 0.5]], [[18, 2], [18, 4.8]], [[-6, -4.3], [-8.5, 5.5]], [[-2.5, 7], [0, 7]]]) g.add(tube(p.map(([x, z]) => V(x, 1.1, z)), 0.13, 0xa78bfa, 0x2e1065));
  group.add(g);
  const sw = new Swarm(group, 0xffffff, 6, 0.3);

  let ovfFlash = 0;
  function paint() {
    const n = Math.round(S.tcnt / 8);
    segs.forEach((m, i) => { const on = i < n; m.material.color.setHex(on ? 0x8b5cf6 : 0x1e1b4b); m.material.emissive.setHex(on ? 0x2e1065 : 0); });
    marker.position.set(-6 + (S.ocr / 8) * 0.5 - 0.25, 0.7, -6);
    marker.visible = S.ocr > 0 && S.ocr < 255;
    tcntBox.userData.text(['TCNT0 (0x46)', String(S.tcnt).padStart(3, ' ')]);
    ocrBox.userData.text(['OCR0A (0x47) = analogWrite value', `${S.ocr}  (${Math.round(S.ocr / 255 * 100)} %)`]);
    const high = S.ocr === 255 || (S.ocr > 0 && S.tcnt <= S.ocr);
    pinBox.userData.text(['PIN 6', high ? '5 V' : '0 V'], high ? '#facc15' : '#fff');
    ledMat.emissive.setRGB(S.ocr / 255 * 0.98, S.ocr / 255 * 0.8, 0);
    ovfBox.userData.text(['TOV0 → interrupt', ovfFlash > 0 ? 'OVERFLOW!' : `${S.ovf} overflows`], ovfFlash > 0 ? '#fecaca' : '#fff');
    msBox.userData.text(['millis()', String(Math.floor(S.ovf * 1.024))]);
  }
  function watch() {
    ui?.watch.show([
      { name: 'TCNT0', addr: '0x46', value: S.tcnt }, { name: 'OCR0A', addr: '0x47', value: S.ocr },
      { name: 'TCCR0A', addr: '0x44', value: S.ocr === 0 || S.ocr === 255 ? 0x03 : 0x83, bits: ['COM0A1', 'COM0A0', 'COM0B1', 'COM0B0', '–', '–', 'WGM01', 'WGM00'], note: 'WGM = fast PWM; COM0A1 connects OC0A to pin 6' },
      { name: 'TCCR0B', addr: '0x45', value: 0x03, bits: ['FOC0A', 'FOC0B', '–', '–', 'WGM02', 'CS02', 'CS01', 'CS00'], note: 'CS0 = 011: clock ÷ 64 (one count every 4 µs)' },
    ], 'Register watch · Timer0');
  }
  function scope() {
    const ramp = [], out = [];
    for (let p = 0; p < 3; p++) for (let t = 0; t < 256; t += 4) { ramp.push(t / 255); out.push(S.ocr === 255 || (S.ocr > 0 && t <= S.ocr) ? 1 : 0); }
    const k = Math.round(S.tcnt / 4); // where "now" is, in the first period
    ui?.scope.show({ title: `analogWrite(6, ${S.ocr}) → ${Math.round(S.ocr / 255 * 100)} % on`, unit: '1.024 ms per period (976.56 Hz)', grid: 64, channels: [{ name: 'TCNT0', color: '#a78bfa', levels: ramp, hi: '255', lo: '0' }, { name: 'Pin 6', color: '#facc15', levels: out, hi: '5 V' }], marks: [{ from: k, to: k + 1, label: '', color: 'rgba(250,204,21,.6)' }] });
  }
  let acc = 0, scAcc = 0;
  const update = (dt, viewer) => {
    let moved = sw.update(dt);
    if (S.run) {
      acc += dt * 64; // about 64 counts a second on screen
      const n = Math.floor(acc); acc -= n;
      if (n) {
        S.tcnt += n;
        if (S.tcnt > 255) { S.tcnt -= 256; S.ovf++; ovfFlash = 0.5; sw.start([V(-6, 1.4, -4.5), V(-6, 1.4, 6)], 0.4); }
        ovfFlash -= dt; paint(); moved = true;
        scAcc += dt; if (scAcc > 0.12) { scAcc = 0; scope(); watch(); }
      }
    }
    if (moved) viewer.invalidate();
    return moved;
  };
  const STEPS = [null,
    ['The clock and the prescaler', 'The 16 MHz clock is divided by 64 (Arduino\'s init() sets CS01 and CS00 in TCCR0B). So TCNT0 goes up by one every 4 µs: 0, 1, 2 … 255, then wraps to 0. One trip takes 256 × 4 µs = 1.024 ms.'],
    ['Compare match', 'Every count, a comparator checks TCNT0 against OCR0A. analogWrite(6, 128) simply stores 128 in OCR0A and sets COM0A1, which hands pin 6 over to the timer.'],
    ['Fast PWM', 'In fast PWM mode the pin is set high when the counter wraps to 0 and cleared when TCNT0 passes OCR0A. With 128 it is high for about half of each 1.024 ms: the LED, too quick for the eye to see blinking, looks half as bright. No instruction runs for any of this.'],
    ['Overflow and millis()', 'Each wrap also sets TOV0; with TOIE0 enabled the core runs the TIMER0_OVF interrupt, which adds 1.024 ms to the millis() count (with a correction every 41 or 42 overflows, so millis() stays right). That is why analogWrite on pins 5 and 6 shares a timer with millis() and delay(): change Timer0\'s settings and your delays change too.'],
  ];
  const act = (id, u) => {
    ui = u;
    if (id === 'run') { S.run = !S.run; u.toast(S.run ? 'Counting (slowed down about 4,000 times).' : 'Paused.'); }
    else if (id === 'duty') { S.ocr = DUTIES[(DUTIES.indexOf(S.ocr) + 1) % DUTIES.length]; paint(); watch(); scope(); u.caption(1, -1, `analogWrite(6, ${S.ocr}): OCR0A = ${S.ocr}. ${S.ocr === 0 ? 'Value 0 is a special case: the core library disconnects the timer and writes LOW (digitalWrite), because the PWM hardware would still give a one-count spike.' : S.ocr === 255 ? 'Value 255 is also special: the library writes HIGH instead, a steady 5 V.' : `The pin is high for ${S.ocr + 1} counts of every 256.`}`, 'Standard'); }
    else if (id === 'explain') { S.step = (S.step + 1) % STEPS.length; if (!S.step) { u.caption(0); return; } u.caption(S.step, STEPS.length - 1, `${STEPS[S.step][0]}. ${STEPS[S.step][1]}`, 'Standard'); }
  };
  const init = (u) => { ui = u; paint(); watch(); scope(); };
  return { key: 'timer', group, parts, frameScale: 0.78, viewDir: V(0, 1, 0.8), initialExplode: 0, update, act, init, stop: () => { S.run = false; sw.stop(); } };
}

export const TIMERINFO = {
  levelInfo(level) {
    if (level !== 'timer') return null;
    return {
      title: 'Timer/Counter0 and PWM', subtitle: 'as Arduino sets it up · slowed about 4,000 × · layout Illustrative', badge: 'Standard', noScale: true,
      what: 'An 8-bit counter, TCNT0, driven by the clock through a prescaler. A comparator watches it against OCR0A; a waveform generator turns the comparison into a pulse train on pin 6. Every time it wraps round, it raises an overflow flag that runs millis().',
      why: 'Pulse-width modulation fakes an analogue level with a fast on-off signal whose average is the wanted voltage: dimming LEDs, driving motors. Timers do it with no work at all from the core.',
      deeper: ['"Change analogWrite value" cycles OCR0A through 64, 128, 191, 0 and 255; watch the waveform on the oscilloscope.', '"How it works" explains the four stages, including why millis() lives on this timer.', 'Timer1 (16-bit) and Timer2 are set by Arduino to phase-correct PWM at about 490 Hz (pins 9, 10 and 3, 11); Timer0 uses fast PWM at 976.56 Hz (pins 5, 6).', 'Timer1\'s 16 bits are used by the Servo library, which needs fine pulse widths.'],
      facts: [['Counter', '8 bit, 0–255'], ['Prescaler (Arduino)', '64 → 250 kHz count rate'], ['PWM frequency', '16 MHz / 64 / 256 = 976.56 Hz'], ['Overflow period', '1.024 ms'], ['Pins', 'OC0A = 6 (PD6), OC0B = 5 (PD5)']],
      html: '<div class="try"><b>Try it on your board</b><br>Put an LED with a 220 Ω resistor on pin 6 and run <code>analogWrite(6, 20)</code>; then pin 9. Both are dim, but pin 9 flickers at 490 Hz and pin 6 at 977 Hz: wave your hand or a camera across them to see the difference.</div>',
      actions: [['duty', '◐ Change analogWrite value'], ['explain', '? How it works (4 steps)'], ['run', '⏯ Pause / run the counter']],
      space: 'Timers give spacecraft software its sense of time: control loops, telemetry slots, and the watchdog all depend on them. A radiation upset in a timer register can silently change a period, so critical timer settings are re-written regularly rather than set once at start-up.',
    };
  },
  PARTS: {
    tpart: (s, id) => {
      const T = {
        clk: ['System clock', '16 MHz from the ceramic resonator', 'The heartbeat of the whole chip.', 'Every timer counts some fraction of it.'],
        pre: ['Prescaler', '÷ 1, 8, 64, 256 or 1024', 'A small counter that lets only every 64th clock through (Arduino\'s choice for Timer0).', 'Slower counting gives longer periods from an 8-bit counter.'],
        tcnt: ['TCNT0', 'the counter, data address 0x46', 'Goes up by one per prescaled clock; in fast PWM it wraps from 255 to 0.', 'The timer\'s "now".'],
        ocr: ['OCR0A', 'output compare register A, 0x47', 'The number analogWrite(6, x) stores. The comparator checks TCNT0 against it every count.', 'Sets the duty cycle: the fraction of each period the pin is high.'],
        cmp: ['Comparator', 'TCNT0 = OCR0A ?', 'An 8-bit equality comparator: a row of XNOR gates and one AND.', 'Its "match" signal switches the pin off part-way through each period.'],
        wgm: ['Waveform generator', 'mode set by WGM0 bits', 'Decides what match and overflow do to the pin: set, clear or toggle.', 'Lets one timer make several kinds of signal.'],
        pin: ['Pin 6: PD6, OC0A', 'taken over from PORTD by COM0A1', 'While COM0A1 is set, the timer, not PORTD, drives this leg.', 'Hardware PWM is free of software jitter.'],
        led: ['LED on pin 6', 'an example', 'Its average brightness follows the duty cycle.', 'The eye averages pulses faster than about 100 Hz.'],
        ovf: ['Overflow flag TOV0', 'TIFR0 bit 0 → TIMER0_OVF interrupt', 'Set at every wrap; with TOIE0 = 1 it calls the interrupt handler, which clears it.', 'This is the tick of millis().'],
        millis: ['millis()', 'counted by the interrupt handler', 'Adds 1 per overflow (1.024 ms) plus a fractional correction. Shown here at the slowed rate.', 'Arduino\'s clock for delays and timeouts.'],
      }[id];
      return { title: T[0], subtitle: T[1], badge: id === 'led' ? 'Illustrative' : 'Standard', what: T[2], why: T[3] };
    },
  },
};
