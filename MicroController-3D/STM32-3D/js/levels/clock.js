// Side level (from Peripherals > RCC): the clock tree (Standard: datasheet figure 2, RM0008 section 7).
// From four oscillators to every clock on the chip, and the classic start-up sequence from 8 MHz HSI
// to 72 MHz (as in ST's SystemInit / SetSysClockTo72), with the real register values at each step.
import * as THREE from 'three';
import { makePart } from './common.js';
import { block, liveBox, tube, Swarm, framePad } from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// node id, title, x, z, w, d, colour
const NODES = [
  ['hsi', 'HSI · internal RC', -26, -10, 8, 3.6, '#7a5a2a'],
  ['hse', 'HSE · 8 MHz crystal', -26, -2, 8, 3.6, '#a3862f'],
  ['lse', 'LSE · 32.768 kHz', -26, 7, 8, 3.6, '#6a5a8a'],
  ['lsi', 'LSI · 40 kHz RC', -26, 12.5, 8, 3.6, '#5a4a7a'],
  ['pllsrc', 'PLLSRC', -15, -4, 5, 3, '#3d4f6b'],
  ['pll', 'PLL × 9', -7, -4, 6, 3.6, '#9a5b2a'],
  ['sw', 'SW · clock switch', 2, -8, 6, 3.6, '#3d4f6b'],
  ['ahb', 'AHB ÷ 1', 11, -8, 6, 3.6, '#4b6584'],
  ['hclk', 'HCLK · core, DMA', 21, -13, 9, 3.4, '#b7793a'],
  ['apb2', 'APB2 ÷ 1', 19, -6.5, 6, 3, '#566c8c'],
  ['pclk2', 'PCLK2 · GPIO, USART1', 28.5, -6.5, 9, 3.4, '#6b7f99'],
  ['adcpre', 'ADC ÷ 6', 28.5, -2, 9, 3, '#5c8f5a'],
  ['apb1', 'APB1 ÷ 2', 19, 1.5, 6, 3, '#4c5f7c'],
  ['pclk1', 'PCLK1 · USART2/3, I²C', 28.5, 1.5, 9, 3.4, '#5d6f88'],
  ['tim', 'TIM2-4 · × 2', 28.5, 6, 9, 3, '#7a5a2a'],
  ['usb', 'USB ÷ 1.5', 2, 2, 6, 3, '#3f6f9a'],
  ['rtc', 'RTC', -13, 9, 6, 3, '#6a5a8a'],
  ['iwdg', 'IWDG', -13, 13.5, 6, 3, '#8a3a3a'],
];
const STEPS = [
  { t: 'Reset: the chip always starts on HSI, its own 8 MHz RC oscillator, so it runs even with no crystal. SYSCLK = 8 MHz; the PLL and HSE are off.', sys: 8, pll: 0, hse: 0, CR: 0x00000083, CFGR: 0x00000000, ACR: 0x30 },
  { t: 'RCC_CR |= HSEON (bit 16). The crystal\'s amplifier starts; the quartz needs a few milliseconds to build up a steady oscillation. The program waits until HSERDY (bit 17) reads 1.', sys: 8, pll: 0, hse: 1, CR: 0x00030083, CFGR: 0x00000000, ACR: 0x30 },
  { t: 'FLASH_ACR: LATENCY = 2 wait states (and the prefetch buffer stays on). This MUST come before the speed-up: at 72 MHz the flash cannot answer in one cycle. Get the order wrong and the core reads garbage and crashes.', sys: 8, pll: 0, hse: 1, CR: 0x00030083, CFGR: 0x00000000, ACR: 0x32 },
  { t: 'RCC_CFGR: PLLSRC = HSE, PLLMUL = ×9, APB1 = ÷2 (it may not exceed 36 MHz), ADC = ÷6 (it may not exceed 14 MHz). Only settings so far: the PLL is still off.', sys: 8, pll: 0, hse: 1, CR: 0x00030083, CFGR: 0x001D8400, ACR: 0x32 },
  { t: 'RCC_CR |= PLLON (bit 24); wait for PLLRDY (bit 25). The PLL locks its internal oscillator to exactly 9 × 8 = 72 MHz.', sys: 8, pll: 1, hse: 1, CR: 0x03030083, CFGR: 0x001D8400, ACR: 0x32 },
  { t: 'RCC_CFGR: SW = PLL. The switch changes over cleanly; SWS (bits 3:2) confirms it. SYSCLK = 72 MHz, APB1 36, APB2 72, timers 72, ADC 12, USB 48. Nine times faster than at reset.', sys: 72, pll: 1, hse: 1, CR: 0x03030083, CFGR: 0x001D840A, ACR: 0x32 },
];

export function buildClock(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.clkUI || (state.clkUI = { k: 0 });
  let ui = null;
  const base = block(68, 0.2, 34, '#0f1828', '', ''); base.position.set(2, -0.1, 0); group.add(base);
  framePad(group, 36, 50, 17, 26); // keep the model clear of the register watch and the oscilloscope
  const nodes = {};
  for (const [id, title, x, z, w, d, c] of NODES) {
    const m = liveBox(w, 0.8, d, c, { ppu: 54 }); m.position.set(x, 0.4, z); nodes[id] = { m, title };
    add(m, { id, info: 'cnode', extra: id, name: title.split(' · ')[0], label: false, drill: id === 'hclk' ? 'core' : id === 'pclk2' ? 'gpio' : id === 'tim' ? 'timer' : id === 'adcpre' ? 'adc' : undefined });
  }
  const pos = (id, side) => { const n = NODES.find((q) => q[0] === id); return V(n[2] + (side === 'r' ? n[4] / 2 : side === 'l' ? -n[4] / 2 : 0), 0.9, n[3]); };
  const wires = {};
  const W = (k, pts, c = 0x475569) => { const m = tube(pts, 0.14, c); m.material.emissive = new THREE.Color(0); group.add(m); wires[k] = { m, pts }; };
  W('hsi2', [pos('hsi', 'r'), V(-18, 0.9, -10), V(-18, 0.9, -4.6), pos('pllsrc', 'l').setZ(-4.6)]);
  W('hse2', [pos('hse', 'r'), V(-18, 0.9, -2), V(-18, 0.9, -3.4), pos('pllsrc', 'l').setZ(-3.4)]);
  W('src2pll', [pos('pllsrc', 'r'), pos('pll', 'l')]);
  W('hsiSw', [pos('hsi', 'r').setZ(-11), V(-2, 0.9, -11), V(-2, 0.9, -9), pos('sw', 'l').setZ(-9)]);
  W('pllSw', [pos('pll', 'r'), V(-2, 0.9, -4), V(-2, 0.9, -7.4), pos('sw', 'l').setZ(-7.4)]);
  W('sw2ahb', [pos('sw', 'r'), pos('ahb', 'l')]);
  W('ahb2hclk', [pos('ahb', 'r'), V(15, 0.9, -8), V(15, 0.9, -13), pos('hclk', 'l')]);
  W('ahb2apb2', [V(15, 0.9, -8), V(15, 0.9, -6.5), pos('apb2', 'l')]);
  W('apb2out', [pos('apb2', 'r'), pos('pclk2', 'l')]);
  W('adc', [V(23, 0.9, -6.5), V(23, 0.9, -2), pos('adcpre', 'l')]);
  W('ahb2apb1', [V(15, 0.9, -6.5), V(15, 0.9, 1.5), pos('apb1', 'l')]);
  W('apb1out', [pos('apb1', 'r'), pos('pclk1', 'l')]);
  W('tim', [V(23, 0.9, 1.5), V(23, 0.9, 6), pos('tim', 'l')]);
  W('usb', [V(-2, 0.9, -4), V(-2, 0.9, 2), pos('usb', 'l')]);
  W('rtc', [pos('lse', 'r'), V(-19, 0.9, 7), V(-19, 0.9, 9), pos('rtc', 'l')]);
  W('iwdg', [pos('lsi', 'r'), pos('iwdg', 'l')]);
  const dots = [0, 1, 2].map(() => new Swarm(group, 0xffffff, 7, 0.32));

  const fmt = (mhz) => (mhz >= 1 ? `${+mhz.toFixed(2)} MHz` : `${+(mhz * 1000).toFixed(3)} kHz`);
  const draw = () => {
    const st = STEPS[S.k], sys = st.sys;
    const f = { hsi: 8, hse: st.hse ? 8 : 0, lse: 0.032768, lsi: 0.04, pllsrc: st.CFGR & 0x10000 ? 8 : 4, pll: st.pll ? 72 : 0, sw: sys, ahb: sys, hclk: sys, apb2: sys, pclk2: sys, adcpre: sys / (st.CFGR & 0x8000 ? 6 : 2), apb1: sys / (st.CFGR & 0x400 ? 2 : 1), pclk1: sys / (st.CFGR & 0x400 ? 2 : 1), tim: sys, usb: st.pll ? 48 : 0, rtc: 0.032768, iwdg: 0.04 };
    const sub = { hsi: 'factory-trimmed ±1 %', hse: st.hse ? 'running' : 'not started', pll: st.pll ? 'locked' : 'stopped', sw: sys === 72 ? 'source: PLL' : 'source: HSI', pllsrc: st.CFGR & 0x10000 ? 'HSE' : 'HSI ÷ 2', usb: st.pll ? '72 ÷ 1.5' : 'needs the PLL', adcpre: '≤ 14 MHz', apb1: '≤ 36 MHz', tim: 'PCLK1 × 2' };
    for (const [id, n] of Object.entries(nodes)) {
      const v = f[id];
      n.m.userData.text([n.title, sub[id] || '', v ? fmt(v) : 'off'].filter((x, i) => x || i === 2), v ? '#fde68a' : '#64748b');
    }
    const on = { hsi2: !(st.CFGR & 0x10000), hse2: !!(st.CFGR & 0x10000), src2pll: !!st.pll, hsiSw: sys === 8, pllSw: sys === 72, sw2ahb: true, ahb2hclk: true, ahb2apb2: true, apb2out: true, adc: true, ahb2apb1: true, apb1out: true, tim: true, usb: !!st.pll, rtc: true, iwdg: true };
    for (const [k, w] of Object.entries(wires)) { w.m.material.color.setHex(on[k] ? 0xf59e0b : 0x334155); w.m.material.emissive.setHex(on[k] ? 0x4a2a00 : 0); }
    dots.forEach((d) => d.stop());
    const path = sys === 72 ? [...wires.hse2.pts, ...wires.src2pll.pts, ...wires.pllSw.pts, ...wires.sw2ahb.pts, ...wires.ahb2hclk.pts] : [...wires.hsiSw.pts, ...wires.sw2ahb.pts, ...wires.ahb2hclk.pts];
    dots[0].start(path, sys === 72 ? 2.2 : 3.2, true, 0xfde047);
    dots[1].start([...wires.ahb2apb1.pts, ...wires.apb1out.pts], 2.0, true, 0xfde047);
    ui?.watch.set({ RCC_CR: st.CR, RCC_CFGR: st.CFGR, FLASH_ACR: st.ACR });
  };
  const rows = () => [
    { name: 'RCC_CR', addr: '0x4002_1000', value: STEPS[S.k].CR, width: 32, fields: [['PLLRDY', 25], ['PLLON', 24], ['HSERDY', 17], ['HSEON', 16], ['HSIRDY', 1], ['HSION', 0]], note: 'bits 15:8 also hold HSICAL, the factory calibration (shown as 0)' },
    { name: 'RCC_CFGR', addr: '0x4002_1004', value: STEPS[S.k].CFGR, width: 32, fields: [['MUL3', 21], ['MUL2', 20], ['MUL1', 19], ['MUL0', 18], ['PLLSRC', 16], ['ADCP1', 15], ['PPRE1₂', 10], ['SWS1', 3], ['SW1', 1]] },
    { name: 'FLASH_ACR', addr: '0x4002_2000', value: STEPS[S.k].ACR, width: 32, fields: [['PRFTBS', 5], ['PRFTBE', 4], ['LAT1', 1], ['LAT0', 0]] },
  ];
  const act = (id, u) => {
    ui = u;
    if (id === 'start') { S.k = (S.k + 1) % STEPS.length; draw(); u.caption(S.k + 1, STEPS.length, STEPS[S.k].t, 'Standard'); }
    if (id === 'reset') { S.k = 0; draw(); u.caption(1, STEPS.length, STEPS[0].t, 'Standard'); }
  };
  const update = (dt, viewer) => { let m = false; for (const d of dots) m = d.update(dt) || m; if (m) viewer.invalidate(); return m; };
  const init = (u) => { ui = u; u.watch.show(rows(), 'RCC registers'); draw(); if (S.k) u.caption(S.k + 1, STEPS.length, STEPS[S.k].t, 'Standard'); };
  return { key: 'clock', group, parts, frameScale: 0.74, viewDir: V(0, 1, 0.45), initialExplode: 0, act, init, update, stop: () => dots.forEach((d) => d.stop()) };
}

const NT = {
  hsi: ['HSI', 'high-speed internal RC oscillator, 8 MHz', 'A resistor-capacitor oscillator on the die, trimmed in the factory to 1 % at 25 °C. Always the clock after reset.', 'The chip can always start, crystal or not. Its drift with temperature makes it unfit for USB.'],
  hse: ['HSE', 'high-speed external oscillator, 4-16 MHz; 8 MHz on the Blue Pill', 'An amplifier on the chip and the quartz crystal on the board form an oscillator, accurate to tens of ppm.', 'USB needs ±0.25 % accuracy at full speed; a crystal gives it easily.'],
  lse: ['LSE', '32.768 kHz watch crystal', 'Feeds the RTC; runs from VBAT when the rest of the chip is off.', '2¹⁵ Hz: a 15-bit divider gives exactly one tick per second.'],
  lsi: ['LSI', 'low-speed internal RC, about 40 kHz', 'A small RC oscillator for the independent watchdog (and the RTC, roughly).', 'A watchdog must keep running even if the main clocks fail.'],
  pllsrc: ['PLL source', 'HSI ÷ 2 or HSE (optionally ÷ 2)', 'Chooses the PLL\'s reference.', 'From HSI the PLL can reach only 64 MHz (4 MHz × 16).'],
  pll: ['PLL', 'phase-locked loop, × 2 to × 16', 'An internal oscillator whose frequency is divided by PLLMUL and compared with the reference; a feedback loop corrects it until the two match exactly. Result: 9 × 8 MHz = 72 MHz, as stable as the crystal.', 'Crystals above a few tens of MHz are impractical; the PLL multiplies a convenient one.'],
  sw: ['System clock switch', 'HSI, HSE or PLL', 'Selects SYSCLK. The switch waits for the new source to be ready, so it never glitches.', 'Programs start slowly and safely, then switch up.'],
  ahb: ['AHB prescaler', '÷ 1 to ÷ 512', 'Divides SYSCLK into HCLK, the clock of the core, memories and DMA.', 'Slow the whole chip to save power without touching the PLL.'],
  hclk: ['HCLK', 'core, buses, memory, DMA, SysTick', 'The clock of the processor.', '72 MHz maximum.'],
  apb2: ['APB2 prescaler', '÷ 1 here', 'Divides HCLK for the fast peripheral bus.', 'APB2 may run at the full 72 MHz.'],
  pclk2: ['PCLK2', 'APB2 peripherals', 'GPIO, AFIO, ADC registers, TIM1, SPI1, USART1.', 'USART1\'s baud rate is computed from this clock.'],
  adcpre: ['ADC prescaler', '÷ 2, 4, 6 or 8', '72 ÷ 6 = 12 MHz; the ADC may not exceed 14 MHz.', 'A conversion takes 14 ADC cycles at least: 1.17 µs at 12 MHz (exactly 1 µs needs 14 MHz, from a 56 MHz system clock).'],
  apb1: ['APB1 prescaler', '÷ 2 here', 'APB1 may not exceed 36 MHz.', 'Lower speed, lower power for slower peripherals.'],
  pclk1: ['PCLK1', 'APB1 peripherals', 'USART2/3, I²C, SPI2, USB and CAN registers.', '36 MHz.'],
  tim: ['Timer clock', '× 2 when the APB1 prescaler is not 1', 'TIM2-4 receive twice PCLK1: 72 MHz again.', 'Timers keep their full resolution even on the slow bus.'],
  usb: ['USB prescaler', 'PLL ÷ 1.5 = 48 MHz', 'USB full speed needs exactly 48 MHz.', 'This is why the classic STM32F103 setting is 72 MHz: 72 ÷ 1.5 = 48.'],
  rtc: ['RTC clock', 'from LSE (or LSI, or HSE ÷ 128)', 'Counts seconds.', ''],
  iwdg: ['IWDG clock', 'always LSI', 'Independent of everything else.', ''],
};

export const CLOCKINFO = {
  levelInfo(level) {
    if (level !== 'clock') return null;
    return {
      title: 'Clock tree', subtitle: 'RCC: four oscillators, a PLL, and a clock for every part of the chip', badge: 'Standard',
      what: 'Every flip-flop on the chip needs a clock. The RCC (reset and clock control) makes them: from four oscillators, through a PLL and a set of dividers, to the core, the buses, the timers, the ADC and USB.',
      why: 'Different parts have different limits (APB1 36 MHz, ADC 14 MHz, USB exactly 48 MHz) and different needs (the watchdog must run if all else fails). Your Uno has one clock, 16 MHz, for everything; here you design the clocks yourself.',
      deeper: ['Press "Start-up sequence" six times to follow the chip from 8 MHz to 72 MHz, with the real register values in the watch.', 'In the Arduino STM32 core or ST\'s HAL this sequence runs before main(), in SystemInit or SystemClock_Config.'],
      facts: [['SYSCLK', '72 MHz max'], ['HSI', '8 MHz RC'], ['HSE', '8 MHz crystal (Blue Pill)'], ['PLL', '× 9'], ['APB1 / APB2', '36 / 72 MHz'], ['ADC / USB', '12 / 48 MHz']],
      actions: [['start', '▸ Start-up sequence'], ['reset', '↺ Back to reset']],
      space: 'A crystal can crack under launch vibration, and an oscillator can stop. Flight designs use the Clock Security System (CSS): if HSE fails, the STM32 automatically switches back to HSI and raises an interrupt, so the software keeps running, slower but alive.',
      noScale: true,
    };
  },
  PARTS: { cnode: (s, id) => { const T = NT[id]; return { title: T[0], subtitle: T[1], badge: 'Standard', what: T[2], why: T[3] || 'Part of the clock tree.' }; } },
};
