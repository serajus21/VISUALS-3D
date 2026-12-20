// Side level (Peripherals > ADC): one 12-bit successive-approximation conversion on ADC1, channel 0 (PA0).
// Method and timing: Standard (RM0008 section 11, datasheet table 46). VREF+ = VDDA = 3.3 V on the Blue Pill.
import * as THREE from 'three';
import { makePart } from './common.js';
import { block, liveBox, tube, framePad } from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const VINS = [1.65, 2.9, 0.42, 3.3];
const VREF = 3.3;

export function buildAdc(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.adcUI || (state.adcUI = { v: 0, bit: 12, code: 0, run: false });
  let ui = null;
  const base = block(58, 0.2, 26, '#0f1828', '', ''); base.position.set(2, -0.1, 0); group.add(base);
  framePad(group, -27, 37, 13, 26); // keep the model clear of the register watch and the oscilloscope
  const put = (m, x, z, h, opts) => { m.position.set(x, h / 2, z); add(m, opts); return m; };

  const vin = put(liveBox(7, 0.8, 4, '#2f5d4a', { ppu: 56 }), -23, -6, 0.8, { id: 'vin', info: 'ad', extra: 'vin', name: 'PA0 (ADC1_IN0)' });
  const sh = put(liveBox(7, 0.8, 4, '#3d4f6b', { ppu: 56 }), -13, -6, 0.8, { id: 'sh', info: 'ad', extra: 'sh', name: 'Sample and hold' });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6, roughness: 0.3 });
  for (const dz of [-0.4, 0.4]) { const p = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, 0.2), capMat); p.position.set(-13, 1.6, -6 + dz); group.add(p); }
  const cmp = put(liveBox(8, 0.8, 4.4, '#5a3a6a', { ppu: 56 }), -1, -6, 0.8, { id: 'cmp', info: 'ad', extra: 'cmp', name: 'Comparator' });
  const dac = put(liveBox(8, 0.8, 4, '#4b6584', { ppu: 56 }), -1, 3, 0.8, { id: 'dac', info: 'ad', extra: 'dac', name: 'DAC (capacitor array)' });
  const sarCells = [];
  const sarG = new THREE.Group();
  for (let i = 0; i < 12; i++) { const m = liveBox(2.1, 0.6, 3, '#243247', { ppu: 60 }); m.position.set(9 + i * 2.3, 0.3, -6); sarG.add(m); sarCells.push(m); }
  add(sarG, { id: 'sar', info: 'ad', extra: 'sar', name: 'SAR register (12 bits)', labelAnchor: V(9, 0.6, -7.5) });
  const dr = put(liveBox(9, 0.8, 4, '#1d3557', { ppu: 56 }), 21.5, 3, 0.8, { id: 'dr', info: 'ad', extra: 'dr', name: 'ADC1_DR' });
  const W = (pts) => group.add(tube(pts.map(([x, z]) => V(x, 0.8, z)), 0.14, 0x475569));
  W([[-19.5, -6], [-16.5, -6]]); W([[-9.5, -6], [-5, -6]]); W([[3, -6], [7.8, -6]]); W([[21.5, -4.5], [21.5, 1]]); W([[13, -4.5], [13, 3], [3, 3]]); W([[-1, 1], [-1, -3.8]]);

  const vIn = () => VINS[S.v];
  const draw = () => {
    const trialBit = S.bit < 12 ? 11 - S.bit : -1;
    const trial = trialBit >= 0 ? S.code | (1 << trialBit) : S.code;
    const vdac = trial * VREF / 4096;
    vin.userData.text(['PA0', 'input voltage', `${vIn().toFixed(2)} V`], '#bbf7d0');
    sh.userData.text(['S/H', 'capacitor holds', S.bit === 12 && !S.done ? '—' : `${vIn().toFixed(3)} V`], '#e2e8f0');
    dac.userData.text(['DAC output', `trial code ${trial}`, `${vdac.toFixed(4)} V`], '#bfdbfe');
    const ge = vIn() >= vdac;
    cmp.userData.text(['compare', `${vIn().toFixed(3)} ≥ ${vdac.toFixed(3)} ?`, trialBit < 0 ? '—' : ge ? 'yes: keep the 1' : 'no: back to 0'], trialBit < 0 ? '#94a3b8' : ge ? '#86efac' : '#fca5a5');
    sarCells.forEach((c, i) => {
      const bit = 11 - i;
      const decided = S.bit > i || S.done;
      const isTrial = !S.done && S.bit === i;
      const v = isTrial ? 1 : (S.code >> bit) & 1;
      c.userData.text([`b${bit}`, decided || isTrial ? String(v) : '·'], isTrial ? '#fde047' : decided ? (v ? '#fde68a' : '#93c5fd') : '#475569');
    });
    dr.userData.text(['ADC1_DR', S.done ? `${S.code}  (0x${S.code.toString(16).toUpperCase().padStart(3, '0')})` : '—', S.done ? `= ${(S.code * VREF / 4096).toFixed(4)} V` : 'converting'], '#bfdbfe');
    ui?.watch.set({ ADC1_DR: S.done ? S.code : 0, ADC1_SR: S.done ? 0x2 : 0x0 });
  };
  const stepBit = () => {
    if (S.done) { S.done = false; S.bit = 0; S.code = 0; draw(); return 'Sample: for 1.5 ADC cycles (or longer, set in SMPR2) the hold capacitor charges to the input voltage, then disconnects. The rest of the conversion works on this frozen copy.'; }
    const trialBit = 11 - S.bit, trial = S.code | (1 << trialBit), vd = trial * VREF / 4096;
    const keep = vIn() >= vd;
    if (keep) S.code = trial;
    S.bit++;
    if (S.bit === 12) { S.done = true; draw(); return `Done after 12 decisions: ${S.code} of 4095. EOC = 1, the result is in ADC1_DR. Total 1.5 + 12.5 = 14 ADC cycles: 1.17 µs at 12 MHz.`; }
    draw();
    return `Bit ${trialBit}: try ${trial} (${vd.toFixed(3)} V). ${keep ? 'The input is higher or equal: keep this bit at 1.' : 'The input is lower: this bit goes back to 0.'} Each decision halves the range still possible.`;
  };
  let acc = 0;
  const update = (dt, viewer) => {
    if (!S.run) return false;
    acc += dt; if (acc < 0.7) return true; acc = 0;
    const m = stepBit(); ui?.caption(S.done ? 12 : S.bit, 12, m, 'Standard'); viewer.invalidate();
    if (S.done) S.run = false;
    return true;
  };
  const rows = () => [
    { name: 'ADC1_CR2', addr: '0x4001_2408', value: 0x00000001, width: 32, fields: [['SWSTART', 22], ['EXTTRIG', 20], ['ALIGN', 11], ['CAL', 2], ['ADON', 0]] },
    { name: 'ADC1_SR', addr: '0x4001_2400', value: 0, width: 32, fields: [['STRT', 4], ['EOC', 1]] },
    { name: 'ADC1_DR', addr: '0x4001_244C', value: 0, width: 16, note: '12 bits, right-aligned' },
  ];
  const act = (id, u) => {
    ui = u;
    if (id === 'step') { S.run = false; const m = stepBit(); u.caption(S.done ? 12 : Math.max(1, S.bit), 12, m, 'Standard'); }
    if (id === 'run') { if (S.done) { S.done = false; S.bit = 0; S.code = 0; } S.run = true; acc = 0; draw(); u.toast('Converting, one bit every 0.7 s (the real thing: 12 MHz).'); }
    if (id === 'vin') { S.v = (S.v + 1) % VINS.length; S.done = true; S.bit = 12; S.code = Math.min(4095, Math.floor(vIn() / VREF * 4096)); S.run = false; draw(); u.caption(-1, -1, `Input now ${vIn()} V. Press Step or Convert to measure it.`, 'Standard'); }
  };
  const init = (u) => { ui = u; if (S.bit === 12 && !S.done) { S.done = true; S.code = Math.min(4095, Math.floor(vIn() / VREF * 4096)); } u.watch.show(rows(), 'ADC1 registers'); draw(); };
  return { key: 'adc', group, parts, frameScale: 0.8, viewDir: V(0, 1, 0.6), initialExplode: 0, act, init, update, stop: () => { S.run = false; } };
}

const AT = {
  vin: ['PA0 as ADC1_IN0', 'analogue input (CNF = 00, MODE = 00)', 'The pin\'s digital input path is switched off; the voltage goes straight to the ADC\'s multiplexer.', 'PA0-PA7, PB0, PB1 are the ten analogue inputs on this package. They are NOT five-volt tolerant.'],
  sh: ['Sample and hold', 'a small capacitor and a switch', 'During sampling the switch connects the capacitor to the pin; then it opens and the capacitor holds the voltage still.', 'The input could change during the 12 decisions; the held copy cannot.'],
  dac: ['DAC', 'a binary-weighted capacitor array', 'Makes the trial voltage: code × 3.3 V / 4096.', 'Each bit\'s capacitor is twice the next one\'s: the same binary weighting as the number itself.'],
  cmp: ['Comparator', 'is the input above the trial voltage?', 'A one-bit decision, made 12 times per conversion.', 'The only analogue judgement in the whole converter; everything else is digital logic.'],
  sar: ['Successive-approximation register', '12 bits, decided from the top', 'Like guessing a number between 0 and 4095 with yes/no questions: first "is it at least 2048?", then 1024 or 3072, and so on.', 'Twelve questions are always enough for 4,096 possibilities: 2¹² = 4096.'],
  dr: ['Data register', 'ADC1_DR', 'The 12-bit result, right-aligned. EOC (end of conversion) in ADC1_SR becomes 1 and can raise an interrupt or a DMA request.', 'Volts = DR × 3.3 / 4096.'],
};

export const ADCINFO = {
  levelInfo(level) {
    if (level !== 'adc') return null;
    return {
      title: 'ADC: a 12-bit conversion', subtitle: 'successive approximation, 0 to 3.3 V → 0 to 4095', badge: 'Standard',
      what: 'A successive-approximation ADC samples the input onto a capacitor, then finds its value bit by bit: a DAC makes a trial voltage, a comparator says higher or lower, and the SAR keeps or drops each bit, from the most significant down.',
      why: 'The physical world is voltages: temperature sensors, light sensors, batteries. The ADC turns them into numbers the core can use. Your Uno\'s ADC gives 10 bits (1,024 steps) in about 100 µs; this one 12 bits (4,096 steps) in about 1 µs.',
      deeper: ['Press Step twelve times to watch each decision, or Convert to run it.', 'One step = 3.3 V / 4096 = 0.806 mV.', 'Run the ADC on demand with analogRead(PA0) in the Arduino STM32 core; for continuous sampling, combine it with DMA (see Peripherals).', 'Calibrate once after power-up (the CAL bit): it measures and removes the converter\'s own offset.'],
      facts: [['Resolution', '12 bits (0-4095)'], ['Conversion', '14 ADC cycles minimum'], ['ADC clock', '≤ 14 MHz (12 MHz here)'], ['Time', '1 µs at 14 MHz; 1.17 µs at 12 MHz'], ['Inputs', '10 on LQFP48 + temperature + VREFINT']],
      actions: [['step', '▸ Step one decision'], ['run', '▶ Convert'], ['vin', '⇄ Change the input voltage']],
      space: 'Satellites measure every rail voltage, current and temperature this way ("housekeeping telemetry"). Radiation slowly shifts an ADC\'s offset; flight software therefore measures a known reference (the STM32\'s internal VREFINT, about 1.2 V) and corrects every reading against it.',
      noScale: true,
    };
  },
  PARTS: { ad: (s, id) => { const T = AT[id]; return { title: T[0], subtitle: T[1], badge: 'Standard', what: T[2], why: T[3] }; } },
};
