// Side level (Peripherals > Timer): TIM2 making PWM on PA0 (TIM2_CH1). Register meanings and values:
// Standard (RM0008 section 15). The count is slowed down about 2,000 times so it can be watched.
import * as THREE from 'three';
import { makePart } from './common.js';
import { block, liveBox, tube, framePad } from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const DUTIES = [250, 500, 750, 100];
const MODES = [
  { name: '1 kHz PWM', psc: 71, arr: 999, unit: 'µs', tick: 1 },
  { name: '50 Hz servo', psc: 71, arr: 19999, unit: 'µs', tick: 1 },
];

export function buildTimer(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.tmUI || (state.tmUI = { d: 1, run: true, mode: 0, cnt: 0 });
  let ui = null;
  const base = block(56, 0.2, 26, '#0f1828', '', ''); base.position.set(2, -0.1, 0); group.add(base);
  framePad(group, -26, 36, 13, 26); // keep the model clear of the register watch and the oscilloscope
  const put = (m, x, z, h, opts) => { m.position.set(x, h / 2, z); add(m, opts); return m; };

  const clk = put(liveBox(7, 0.8, 4, '#7a5a2a', { ppu: 56 }), -21, -5, 0.8, { id: 'clk', info: 'tm', extra: 'clk', name: 'Timer clock 72 MHz', drill: 'clock' });
  const psc = put(liveBox(7, 0.8, 4, '#4b6584', { ppu: 56 }), -11, -5, 0.8, { id: 'psc', info: 'tm', extra: 'psc', name: 'Prescaler (PSC)' });
  // the counter as a bar
  const BAR = 24, X0 = -3;
  const track = put(block(BAR, 0.5, 3, '#1e293b', '', ''), X0 + BAR / 2, -5, 0.5, { id: 'cnt', info: 'tm', extra: 'cnt', name: 'Counter (CNT)' });
  const fillMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0b3a5a, roughness: 0.4 });
  const fill = new THREE.Mesh(new THREE.BoxGeometry(1, 0.6, 2.6), fillMat); fill.position.set(X0, 0.35, -5); group.add(fill);
  const ccrMark = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.4, 3.6), new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x5a3500 })); ccrMark.position.set(0, 1.2, -5); group.add(ccrMark);
  const arrMark = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.4, 3.6), new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x5a0000 })); arrMark.position.set(X0 + BAR, 1.2, -5); group.add(arrMark);
  const cntLbl = liveBox(10, 0.2, 2.4, '#0f1828', { ppu: 56 }); cntLbl.position.set(X0 + BAR / 2, 0.1, -9); group.add(cntLbl);
  const cmp = put(liveBox(8, 0.8, 4.4, '#5a3a6a', { ppu: 56 }), 9, 4, 0.8, { id: 'cmp', info: 'tm', extra: 'cmp', name: 'Compare: CNT < CCR1?' });
  const ccr = put(liveBox(8, 0.8, 4, '#8a5a1a', { ppu: 56 }), -4, 4, 0.8, { id: 'ccr', info: 'tm', extra: 'ccr', name: 'CCR1 (duty)' });
  const pin = put(liveBox(5, 1.2, 4, '#9ca3af', { ppu: 60 }), 21, 4, 1.2, { id: 'pin', info: 'tm', extra: 'pin', name: 'PA0 (TIM2_CH1)' });
  const ledMat = new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0, transparent: true, opacity: 0.9 });
  const led = new THREE.Mesh(new THREE.SphereGeometry(1.4, 24, 16), ledMat); led.position.set(27, 1.5, 4); group.add(led);
  const W = (pts) => group.add(tube(pts.map(([x, z]) => V(x, 0.9, z)), 0.14, 0x475569));
  W([[-17.5, -5], [-14.5, -5]]); W([[-7.5, -5], [X0, -5]]); W([[0, 4], [5, 4]]); W([[13, 4], [18.5, 4]]); W([[9, -3.5], [9, 1.8]]); W([[23.5, 4], [25.6, 4]]);

  const mode = () => MODES[S.mode];
  const duty = () => (S.mode ? [1000, 1500, 2000, 1250][S.d] : Math.round(DUTIES[S.d] * (mode().arr + 1) / 1000));
  const draw = () => {
    const m = mode(), f = 72e6 / (m.psc + 1) / (m.arr + 1), c = duty();
    clk.userData.text(['TIM2 clock', 'PCLK1 × 2', '72 MHz'], '#fde68a');
    psc.userData.text(['PSC', `÷ (${m.psc} + 1)`, '→ 1 MHz: 1 tick = 1 µs'], '#e2e8f0');
    ccr.userData.text(['CCR1', `${c}`, `duty ${(c / (m.arr + 1) * 100).toFixed(1)} %`], '#fde68a');
    ccrMark.position.x = X0 + BAR * c / (m.arr + 1);
    ui?.watch.set({ TIM2_PSC: m.psc, TIM2_ARR: m.arr, TIM2_CCR1: c });
    const per = 1e6 / f, hi = c;
    const lev = []; const N = 40; for (let k = 0; k < 3; k++) for (let i = 0; i < N; i++) lev.push(i / N < c / (m.arr + 1) ? 1 : 0);
    ui?.scope.show({ title: `${m.name}: f = 72 MHz ÷ ${m.psc + 1} ÷ ${m.arr + 1} = ${f >= 1000 ? f / 1000 + ' kHz' : f + ' Hz'} · high ${hi} µs of ${per} µs`, unit: `${per / 4} µs/div`, grid: 10, channels: [{ name: 'PA0', color: '#fbbf24', levels: lev, hi: '3.3 V' }], marks: [] });
  };
  const tick = () => {
    const m = mode(), c = duty(), hi = S.cnt < c;
    fill.scale.x = Math.max(0.001, BAR * S.cnt / (m.arr + 1)); fill.position.x = X0 + fill.scale.x / 2;
    cntLbl.userData.text([`CNT = ${Math.round(S.cnt)}`], '#7dd3fc');
    cmp.userData.text(['compare', `${Math.round(S.cnt)} < ${c} ?`, hi ? 'yes → OC1REF = 1' : 'no → OC1REF = 0'], hi ? '#86efac' : '#94a3b8');
    pin.userData.text(['PA0', hi ? '3.3 V' : '0 V'], '#0f172a');
    ledMat.emissive.setHex(hi ? 0xffaa00 : 0); ledMat.emissiveIntensity = 1.4;
    ui?.watch.set({ TIM2_CNT: Math.round(S.cnt) });
  };
  let acc = 0;
  const update = (dt, viewer) => {
    if (!S.run) return false;
    acc += dt; if (acc < 1 / 30) return true; acc = 0;
    S.cnt += (mode().arr + 1) / 60; // one period in about two seconds
    if (S.cnt > mode().arr) S.cnt = 0;   // update event: CNT reaches ARR and wraps to 0
    tick(); viewer.invalidate(); return true;
  };
  const rows = () => [
    { name: 'TIM2_CR1', addr: '0x4000_0000', value: 0x81, width: 32, fields: [['ARPE', 7], ['DIR', 4], ['CEN', 0]] },
    { name: 'TIM2_CCMR1', addr: '0x4000_0018', value: 0x68, width: 32, fields: [['OC1M2', 6], ['OC1M1', 5], ['OC1M0', 4], ['OC1PE', 3]], note: 'OC1M = 110: PWM mode 1' },
    { name: 'TIM2_PSC', addr: '0x4000_0028', value: mode().psc, width: 16 },
    { name: 'TIM2_ARR', addr: '0x4000_002C', value: mode().arr, width: 16 },
    { name: 'TIM2_CCR1', addr: '0x4000_0034', value: duty(), width: 16 },
    { name: 'TIM2_CNT', addr: '0x4000_0024', value: 0, width: 16 },
  ];
  const act = (id, u) => {
    ui = u;
    if (id === 'run') { S.run = !S.run; u.toast(S.run ? 'Counting (slowed about 2,000 times).' : 'Stopped: CNT holds its value.'); }
    if (id === 'duty') { S.d = (S.d + 1) % DUTIES.length; draw(); u.caption(-1, -1, `CCR1 = ${duty()}: the output is high while CNT < CCR1, so the duty cycle is ${duty()} / ${mode().arr + 1}. Change one register; the hardware does the rest, with no work for the core.`, 'Standard'); }
    if (id === 'servo') {
      S.mode = 1 - S.mode; S.cnt = 0; u.watch.show(rows(), 'TIM2 registers'); draw();
      u.caption(-1, -1, S.mode ? 'Servo signal: ARR = 19,999 gives a 20 ms period (50 Hz); CCR1 sets the pulse width in microseconds. A hobby servo reads 1,000 to 2,000 µs as its full range of angles.' : 'Back to 1 kHz: ARR = 999.', 'Standard');
    }
  };
  const init = (u) => { ui = u; u.watch.show(rows(), 'TIM2 registers'); draw(); tick(); };
  return { key: 'timer', group, parts, frameScale: 0.8, viewDir: V(0, 1, 0.6), initialExplode: 0, act, init, update, stop: () => { } };
}

const TT = {
  clk: ['Timer clock', '72 MHz (PCLK1 36 MHz × 2)', 'TIM2-4 sit on APB1, but their clock is doubled when the APB1 prescaler divides.', 'Full time resolution even on the slow bus.'],
  psc: ['Prescaler, TIMx_PSC', 'divides by PSC + 1 (1 to 65,536)', 'With PSC = 71 the counter advances once per microsecond.', 'Choose the size of one tick; the 16-bit counter then counts ticks.'],
  cnt: ['Counter, TIMx_CNT', '16 bits, counts up from 0 to ARR', 'On reaching ARR (auto-reload register) it returns to 0: an "update event", which can raise an interrupt or start a DMA transfer.', 'Period = (PSC + 1) × (ARR + 1) clock cycles.'],
  ccr: ['Capture/compare register 1', 'TIMx_CCR1', 'Holds the switching point of channel 1. In PWM mode 1, the output is high while CNT < CCR1.', 'Each timer has four channels: four PWM outputs with one period.'],
  cmp: ['Comparator', 'CNT against CCR1, every tick', 'Pure hardware: a digital comparator and a flip-flop per channel.', 'The core sets the duty once; the timer produces the waveform forever.'],
  pin: ['PA0 as TIM2_CH1', 'alternate-function push-pull output', 'The pin is configured with CNF = 10 (alternate function, push-pull), so the timer drives it, not ODR.', 'Wire an LED with a resistor (or a servo\'s signal lead) to PA0 to see it.'],
};

export const TIMERINFO = {
  levelInfo(level) {
    if (level !== 'timer') return null;
    return {
      title: 'Timer: PWM on TIM2', subtitle: 'prescaler → 16-bit counter → compare → pin', badge: 'Standard',
      what: 'A general-purpose timer: a prescaler, a 16-bit counter that runs up to ARR and wraps, and four compare channels. In PWM mode each channel turns its pin on at 0 and off when the count passes CCR.',
      why: 'Hardware timing frees the core. Dimming an LED, driving a motor, positioning a servo, or measuring a pulse: set a few registers, and the timer does it with exact, jitter-free timing.',
      deeper: ['Press "Duty cycle" and watch the orange marker and the oscilloscope.', '"Servo" switches to a 50 Hz, 20 ms period, the signal hobby servos expect.', 'Arduino on the STM32: analogWrite(PA0, 128) sets up exactly these registers.', 'Your Uno\'s Timer0 is 8 bits (256 steps); these timers are 16 bits (65,536 steps).'],
      facts: [['Timers', 'TIM1 (advanced), TIM2-4, SysTick'], ['Width', '16 bits, prescaler 16 bits'], ['Channels', '4 per timer'], ['Here', 'PSC 71, ARR 999 → 1 kHz']],
      actions: [['duty', '◐ Duty cycle'], ['servo', '⟲ Servo (50 Hz)'], ['run', '▶ Run / stop']],
      space: 'Reaction wheels, magnetorquers and thrusters on small satellites are all driven by PWM from timers like these. TIM1\'s "break" input can switch every output off in hardware within nanoseconds of a fault signal, without waiting for software.',
      noScale: true,
    };
  },
  PARTS: { tm: (s, id) => { const T = TT[id]; return { title: T[0], subtitle: T[1], badge: 'Standard', what: T[2], why: T[3] }; } },
};
