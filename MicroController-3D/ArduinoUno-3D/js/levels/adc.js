// Peripheral level: the 10-bit successive-approximation ADC. Multiplexer, sample-and-hold capacitor, a
// 10-bit DAC, the comparator and the SAR logic, with the binary search shown bit by bit for 3.30 V.
// Behaviour and timing Standard (datasheet "Analog-to-Digital Converter"; Arduino sets prescaler 128,
// REFS0 = AVCC). The same input gives 675 in the Bench (avr8js). Layout Illustrative.
import * as THREE from 'three';
import { makePart } from './common.js';
import { block, tube, Swarm } from './kit.js';
import { liveBox } from './core.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const VREF = 5.0;

export function buildAdc(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.adcUI || (state.adcUI = { vin: 3.3, step: 0 });
  S.step = 0;
  const base = block(46, 0.2, 24, '#0f1828', '', ''); base.position.set(0, -0.1, 0); group.add(base);
  const tops = {};
  const B = (id, x, z, w, d, c, t, sub) => { const m = block(w, 1, d, c, t, sub); m.position.set(x, 0.5, z); tops[id] = m.userData.topMat; add(m, { id, info: 'apart', extra: id, name: t, label: false }); return m; };
  const vin = liveBox(5, 1, 3, '#16a34a', { ppu: 60 }); vin.position.set(-19, 0.5, -5);
  add(vin, { id: 'vin', info: 'apart', extra: 'vin', name: 'A0: input voltage', labelAnchor: V(-2.5, 0.5, -1.5) });
  B('mux', -12, -5, 5, 6, '#15803d', 'MUX', 'ADC0–7 · 1.1 V · GND');
  B('sh', -5, -5, 5, 4, '#166534', 'Sample & hold', '14 pF capacitor');
  B('cmp', 3, -2, 5, 4, '#a21caf', 'Comparator', 'held V > DAC ?');
  const dac = liveBox(6, 1, 4, '#7c3aed', { ppu: 60 }); dac.position.set(3, 0.5, 5.5);
  add(dac, { id: 'dac', info: 'apart', extra: 'dac', name: '10-bit DAC', labelAnchor: V(3, 0.5, -2) });
  const sar = liveBox(12, 1, 4, '#334155', { ppu: 70 }); sar.position.set(14, 0.5, -2);
  add(sar, { id: 'sar', info: 'apart', extra: 'sar', name: 'SAR logic: the result, bit by bit', labelAnchor: V(-6, 0.5, -2) });
  B('ref', -12, 6, 6, 3, '#b91c1c', 'AVCC = 5 V', 'reference (REFS0)');
  B('pre', 14, 7, 8, 3, '#475569', '16 MHz ÷ 128', '125 kHz ADC clock');
  const g = new THREE.Group();
  for (const p of [[[-16.5, -5], [-14.5, -5]], [[-9.5, -5], [-7.5, -5]], [[-2.5, -5], [0.5, -3]], [[5.5, -2], [8, -2]], [[14, 0], [14, 5.5], [6, 5.5]], [[3, 3.5], [3, 0]], [[-9, 6], [0, 6]]]) g.add(tube(p.map(([x, z]) => V(x, 1.1, z)), 0.14, 0x4ade80, 0x0a3a14));
  group.add(g);
  const sw = new Swarm(group, 0xffffff, 6, 0.3);

  // The successive-approximation search (Standard algorithm): try each bit from MSB to LSB.
  function search(v) {
    const target = Math.min(1023, Math.floor(v / VREF * 1024));
    let r = 0; const trail = [];
    for (let b = 9; b >= 0; b--) { const t = r | (1 << b); const dv = t * VREF / 1024; const keep = v >= dv; if (keep) r = t; trail.push({ b, t, dv, keep, r }); }
    return { target, trail };
  }
  const bits10 = (v) => v.toString(2).padStart(10, '0');
  function paint() {
    const { trail } = search(S.vin);
    const k = S.step - 2; // trail index shown
    const cur = k >= 0 && k < 10 ? trail[k] : null;
    const r = k >= 10 ? trail[9].r : cur ? cur.r : 0;
    vin.userData.text(['A0', `${S.vin.toFixed(2)} V`]);
    dac.userData.text(['DAC output', cur ? `${cur.dv.toFixed(3)} V` : '—']);
    sar.userData.text(['ADC result (bit 9 … 0)', `${bits10(r)} = ${r}`], k >= 10 ? '#86efac' : '#fff');
    return { trail, cur, r };
  }
  function scope(trail, upto) {
    const N = 10, inp = [], dacL = [];
    for (let i = 0; i < N; i++) { const t = trail[i]; const show = i <= upto; for (let j = 0; j < 4; j++) { inp.push(S.vin / VREF); dacL.push(show ? t.dv / VREF : 0); } }
    return { title: `binary search for ${S.vin.toFixed(2)} V`, unit: 'one ADC clock (8 µs) per bit', grid: 4, channels: [{ name: 'held V', color: '#4ade80', levels: inp, hi: '5 V' }, { name: 'DAC', color: '#a78bfa', levels: dacL, hi: '5 V' }], marks: upto >= 0 ? [{ from: upto * 4, to: upto * 4 + 4, label: `bit ${trail[upto].b}` }] : [] };
  }
  const update = (dt, viewer) => { const m = sw.update(dt); if (m) viewer.invalidate(); return m; };
  const act = (id, ui) => {
    if (id === 'vin') { S.vin = [3.3, 1.1, 4.9, 0.02, 2.5][([3.3, 1.1, 4.9, 0.02, 2.5].indexOf(S.vin) + 1) % 5]; S.step = 0; paint(); ui.caption(1, -1, `A0 now carries ${S.vin.toFixed(2)} V. Press "Convert" to measure it.`, 'Illustrative'); ui.scope.hide(); ui.watch.hide(); return; }
    if (id !== 'convert') return;
    S.step = (S.step + 1) % 13;
    Object.values(tops).forEach((t) => t.emissive.setHex(0));
    if (!S.step) { paint(); ui.caption(0); ui.scope.hide(); ui.watch.hide(); return; }
    const { trail, cur, r } = paint();
    let text;
    if (S.step === 1) { text = `analogRead(A0) writes ADMUX = 0x40 (reference AVCC, channel 0) and sets ADSC to start. For 1.5 ADC clocks the 14 pF capacitor is connected to A0 and charges to ${S.vin.toFixed(2)} V; then it is disconnected and holds that voltage still while it is measured.`; tops.mux.emissive.setHex(0x14301a); tops.sh.emissive.setHex(0x14301a); sw.start([V(-19, 1.6, -5), V(-5, 1.6, -5)], 0.7); }
    else if (S.step <= 11) {
      const t = cur;
      text = `Bit ${t.b}: try ${bits10(t.t)} (${t.t}). The DAC makes ${t.t} × 5 V / 1024 = ${t.dv.toFixed(3)} V. The held ${S.vin.toFixed(2)} V is ${t.keep ? 'higher or equal: keep the bit (1)' : 'lower: clear it (0)'}. Result so far ${bits10(r)}.${t.b === 9 ? ' Each bit halves the range that is left: a binary search, as in the number-guessing game.' : ''}`;
      tops.cmp.emissive.setHex(0x2a0a2a); sw.start([V(14, 1.6, 0), V(14, 1.6, 5.5), V(6, 1.6, 5.5), V(3, 1.6, 0)], 0.6);
    } else text = `Done after 13 ADC clocks (104 µs at 125 kHz): ADC = ${r}. ADSC clears and ADIF is set; analogRead() returns ${r}. Check: ${S.vin.toFixed(2)} / 5 × 1024 = ${(S.vin / VREF * 1024).toFixed(1)}, rounded down. One step of the result is 5 V / 1024 = 4.9 mV.`;
    ui.caption(S.step, 12, text, 'Standard');
    if (S.step >= 2) ui.scope.show(scope(trail, Math.min(9, S.step - 2)));
    ui.watch.show([
      { name: 'ADMUX', addr: '0x7C', value: 0x40, bits: ['REFS1', 'REFS0', 'ADLAR', '–', 'MUX3', 'MUX2', 'MUX1', 'MUX0'], note: 'REFS0: AVCC reference · MUX = 0000: A0' },
      { name: 'ADCSRA', addr: '0x7A', value: S.step >= 12 ? 0x97 : 0xc7, bits: ['ADEN', 'ADSC', 'ADATE', 'ADIF', 'ADIE', 'ADPS2', 'ADPS1', 'ADPS0'], note: 'ADPS = 111: ÷ 128' },
      { name: 'ADC', addr: '0x79:78', width: 16, value: r, note: S.step >= 12 ? 'the result' : 'SAR so far' },
    ], 'Register watch · ADC');
  };
  const init = () => paint();
  return { key: 'adc', group, parts, frameScale: 0.8, viewDir: V(0, 1, 0.8), initialExplode: 0, update, act, init, stop: () => sw.stop() };
}

export const ADCINFO = {
  levelInfo(level) {
    if (level !== 'adc') return null;
    return {
      title: 'ADC: analogue to digital', subtitle: '10-bit successive approximation · layout Illustrative', badge: 'Standard', noScale: true,
      what: 'The ADC measures a voltage on one of the analogue pins as a number from 0 to 1023. A multiplexer picks the pin; a small capacitor samples the voltage and holds it; then the SAR logic searches for the number, one bit at a time, comparing the held voltage with the output of a 10-bit digital-to-analogue converter.',
      why: 'The world is analogue: light, temperature, a potentiometer\'s position arrive as voltages. A binary search needs only one comparator and 10 steps for 10 bits, so the converter is small and cheap enough to live inside a microcontroller.',
      deeper: ['Press "Convert" repeatedly: 12 steps, one per bit, with the DAC voltage stepping towards the input on the oscilloscope.', '"Change the input" tries other voltages. 3.30 V gives 675, exactly what the Bench\'s simulator (avr8js) returns for the AnalogRead sketch.', 'The source driving the pin should be under about 10 kΩ, or the 14 pF capacitor cannot charge fully during sampling.', 'The reference is the 5 V supply (AVCC) by default, so a noisy USB supply makes noisy readings; analogReference(INTERNAL) uses the 1.1 V bandgap instead.'],
      facts: [['Resolution', '10 bit: 0–1023'], ['Step (5 V ref.)', '4.88 mV'], ['ADC clock (Arduino)', '16 MHz / 128 = 125 kHz'], ['Conversion', '13 ADC clocks = 104 µs (first one 25)'], ['Inputs', 'A0–A5 on DIP; A6, A7 on TQFP'], ['Hold capacitor', '14 pF']],
      html: '<div class="try"><b>Try it on your board</b><br>Connect A0 to the 3.3V pin and print <code>analogRead(A0)</code>: you should read about 675. Connect it to GND (0) and to 5V (1023). The 3.3 V regulator is more stable than the USB 5 V, so 675 will wander by a count or two as the USB supply moves.</div>',
      actions: [['convert', '▸ Convert: one step (12 steps)'], ['vin', '⇅ Change the input voltage']],
      space: 'Spacecraft measure everything as voltages (temperatures, currents, sun-sensor outputs) and the ADC\'s reference must be trusted. Radiation slowly shifts reference voltages and comparator offsets, so flight systems measure a known calibration voltage alongside real signals.',
    };
  },
  PARTS: {
    apart: (s, id) => {
      const T = {
        vin: ['A0 input', 'PC0 · ADC0', 'The voltage to be measured (an example value).', 'Anything from 0 V to the reference.', 'Illustrative'],
        mux: ['Multiplexer', 'MUX3:0 in ADMUX', 'Analogue switches connecting one of the inputs (or the internal 1.1 V, or GND) to the converter.', 'One converter serves many pins, one at a time.', 'Standard'],
        sh: ['Sample-and-hold', '14 pF', 'A capacitor briefly connected to the input, then disconnected so the voltage stays still during the 10-step search.', 'A changing input would confuse the search.', 'Standard'],
        cmp: ['Comparator', 'one decision per ADC clock', 'Answers one question: is the held voltage above the DAC\'s voltage?', 'The only analogue decision in the whole conversion.', 'Standard'],
        dac: ['10-bit DAC', 'trial voltage', 'Turns the trial number into a voltage: number × reference / 1024 (a capacitor array in the real chip).', 'Lets a number be compared with a voltage.', 'Standard'],
        sar: ['SAR logic and ADC register', 'ADCH:ADCL', 'Holds the trial number; sets each bit in turn, keeps or clears it after the comparison.', 'Successive approximation: 10 bits in 10 decisions.', 'Standard'],
        ref: ['Reference: AVCC', 'leg 20 on the DIP', 'The full-scale voltage: 1023 means just under this.', 'Separate supply leg so digital noise stays out.', 'Standard'],
        pre: ['ADC prescaler', '÷ 128 on the Uno', 'The ADC needs 50–200 kHz for full 10-bit accuracy; 16 MHz / 128 = 125 kHz.', 'Faster clocks lose accuracy.', 'Standard'],
      }[id];
      return { title: T[0], subtitle: T[1], badge: T[4], what: T[2], why: T[3] };
    },
  },
};
