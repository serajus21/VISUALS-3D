// Level 5: the peripherals and the buses that reach them (Standard: datasheet figure 1, RM0008 figure 1).
// The core and DMA are masters on the bus matrix; the AHB bus leads to two bridges, APB2 (72 MHz max)
// and APB1 (36 MHz max). Acts: clock gating (RCC enable bits), DMA, an interrupt from a pin.
import * as THREE from 'three';
import { makePart } from './common.js';
import { block, tube, Swarm } from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// id, name, sub, x, z, w, d, colour, drill, enable bit
const BLOCKS = [
  ['core', 'Cortex-M3', 'master 1', -24, -6, 8, 5, '#b7793a', 'core'],
  ['dma', 'DMA1', '7 channels · master 2', -24, 3, 8, 4, '#2f7a4f'],
  ['matrix', 'Bus matrix', 'arbiter', -13, -1.5, 5, 13, '#4b6584'],
  ['flashif', 'Flash i/f', 'I-Code · D-Code', -3, -13, 7, 3, '#33557a', 'memories'],
  ['sram', 'SRAM', '20 KB', 5.5, -13, 7, 3, '#3b9a8f', 'memories'],
  ['rcc', 'RCC', 'clocks · reset · enables', 14, -13, 8, 3, '#a3862f', 'clock'],
  ['crc', 'CRC', '', 21.5, -13, 4, 3, '#555f73'],
  ['apb2br', 'APB2 bridge', '≤ 72 MHz', -3, -5.5, 7, 3, '#566c8c'],
  ['apb1br', 'APB1 bridge', '≤ 36 MHz', -3, 5, 7, 3, '#4c5f7c'],
  // APB2 row
  ['gpio', 'GPIOA-D', 'ports', 6, -5.5, 5, 3.2, '#3f7f5f', 'gpio', 'IOPxEN'],
  ['afio', 'AFIO · EXTI', 'pin remap · pin interrupts', 12, -5.5, 6, 3.2, '#4d6b5a'],
  ['adc', 'ADC1 · ADC2', '12-bit', 18.5, -5.5, 6, 3.2, '#5c8f5a', 'adc', 'ADC1EN'],
  ['tim1', 'TIM1', 'advanced', 24.5, -5.5, 5, 3.2, '#8a6a2a', 'timer', 'TIM1EN'],
  ['spi1', 'SPI1', '', 6, -1.6, 5, 3.2, '#5b6b8a'],
  ['usart1', 'USART1', 'bootloader port', 12, -1.6, 6, 3.2, '#4a6fa5', 'usart', 'USART1EN'],
  // APB1 row
  ['tim234', 'TIM2 · TIM3 · TIM4', 'general purpose', 6.5, 5, 6, 3.2, '#7a5a2a', 'timer', 'TIM2EN'],
  ['usart23', 'USART2 · 3', '', 13, 5, 6, 3.2, '#4a6fa5', 'usart'],
  ['i2c', 'I²C1 · I²C2', '', 19.5, 5, 6, 3.2, '#6a5a8a'],
  ['spi2', 'SPI2', '', 25, 5, 4, 3.2, '#5b6b8a'],
  ['usb', 'USB', 'full speed', 6.5, 9, 6, 3.2, '#3f6f9a'],
  ['can', 'CAN', 'shares USB RAM', 13, 9, 6, 3.2, '#3f5f8a'],
  ['wdg', 'IWDG · WWDG', 'watchdogs', 19.5, 9, 6, 3.2, '#8a3a3a'],
  ['rtc', 'RTC · BKP · PWR', 'backup domain', 25, 9, 4.5, 3.2, '#6a5a8a'],
  ['nvic', 'NVIC', 'in the core', -24, 11, 8, 3, '#9a5b2a', 'core'],
];

export function buildPeriph(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.perUI || (state.perUI = { en: 0, dma: 0, irq: 0 });
  let ui = null;
  const base = block(62, 0.2, 32, '#0f1828', '', ''); base.position.set(2, -0.1, -1); group.add(base);
  const tops = {};
  for (const [id, name, sub, x, z, w, d, c, drill] of BLOCKS) {
    const m = block(w, 0.8, d, c, name, sub, { ppm: 50 });
    m.position.set(x, 0.4, z);
    tops[id] = m.userData.topMat;
    add(m, { id, info: 'pblock', extra: id, name, drill, label: false });
  }
  // buses
  const L = (pts, r, c) => { const m = tube(pts.map(([x, z]) => V(x, 0.5, z)), r, c); group.add(m); return pts.map(([x, z]) => V(x, 0.95, z)); };
  const P = {
    coreM: L([[-20, -6], [-15.5, -6]], 0.18, 0x7a8aa6),
    dmaM: L([[-20, 3], [-15.5, 3]], 0.18, 0x7a8aa6),
    ahb: L([[-10.5, -1.5], [-7, -1.5], [-7, -10], [-7, -13], [-6.5, -13]], 0.22, 0x94a3b8),
    ahbTop: L([[-7, -10], [26, -10], [26, -11.5]], 0.18, 0x94a3b8),
    ahb2: L([[-7, -5.5], [-6.5, -5.5]], 0.18, 0x94a3b8),
    ahb1: L([[-7, -1.5], [-7, 5], [-6.5, 5]], 0.18, 0x94a3b8),
    apb2: L([[0.5, -5.5], [2, -5.5], [2, -1.6], [3.5, -1.6]], 0.14, 0x64748b),
    apb2r: L([[2, -3.5], [27, -3.5]], 0.12, 0x64748b),
    apb1: L([[0.5, 5], [2, 5], [2, 9], [3.5, 9]], 0.14, 0x64748b),
    apb1r: L([[2, 7], [27, 7]], 0.12, 0x64748b),
    irq: L([[12, -3.9], [12, -2.8], [-8.5, 12.5], [-20, 12.5], [-20, 11]], 0.1, 0x7c2d12),
  };
  const sw = [0, 1, 2].map(() => new Swarm(group, 0xffffff, 8, 0.38));
  const dim = (on) => { for (const [id, m] of Object.entries(tops)) { const b = BLOCKS.find((q) => q[0] === id); const isPer = b[3] > 3 && !['flashif', 'sram', 'rcc', 'crc'].includes(id); m.color.setScalar(on && isPer ? 0.3 : 1); } };
  const lit = (ids) => { for (const [id, m] of Object.entries(tops)) { const on = ids.includes(id); m.emissive.setHex(on ? 0x335533 : 0); m.emissiveIntensity = on ? 1 : 0; } };

  const EN = [
    null,
    ['After reset, the clock of almost every peripheral is switched OFF (dimmed): a peripheral with no clock uses almost no power, and its registers ignore your writes. Only SRAM, the flash interface and a few essentials run.', [], 'Standard'],
    ['RCC->APB2ENR |= 1 << 4 (IOPCEN): the RCC opens the clock gate of GPIOC, and only now does port C respond. Forgetting this line is the most common reason a first STM32 program "does nothing".', ['gpio', 'rcc'], 'Standard'],
    ['Each peripheral has its own enable bit: APB2ENR for GPIO, ADC, TIM1, SPI1, USART1; APB1ENR for TIM2-4, USART2/3, I²C, USB, CAN. Your program pays power only for what it uses.', ['gpio', 'rcc', 'usart1', 'tim234', 'adc'], 'Standard'],
  ];
  const apply = () => {
    sw.forEach((w) => w.stop());
    if (S.en) { const e = EN[S.en]; dim(true); lit(e[1]); for (const id of e[1]) tops[id].color.setScalar(1); if (S.en >= 2) sw[0].start([...P.ahb.slice(0, 2), ...P.ahbTop], 1.6, true, 0xfacc15); ui?.caption(S.en, 3, e[0], e[2]); return; }
    dim(false);
    if (S.dma) {
      lit(['adc', 'dma', 'sram']);
      sw[0].start([P.apb2r[1], P.apb2r[0], ...P.apb2.slice().reverse(), ...P.ahb2.slice().reverse(), P.ahb[1], P.ahb[0]], 1.8, true, 0x4ade80);
      sw[1].start([...P.dmaM, P.ahb[0], P.ahb[1], P.ahb[2], P.ahbTop[1]], 1.8, true, 0x4ade80);
      ui?.caption(-1, -1, 'DMA: each time ADC1 finishes a conversion, it asks DMA channel 1 to move the 16-bit result from ADC1_DR into the next SRAM location. The core is never interrupted; it finds a buffer full of samples. On the Uno, the core itself must fetch every sample.', 'Standard');
      return;
    }
    if (S.irq) {
      lit(['afio', 'nvic', 'core']);
      sw[0].start(P.irq, 1.4, true, 0xfb923c);
      ui?.caption(-1, -1, 'An interrupt from a pin: a falling edge on, say, PA0 is caught by EXTI line 0, which signals the NVIC (interrupt 6, EXTI0). If its priority is high enough, the core stacks its registers and jumps to EXTI0_IRQHandler within 12 cycles, 167 ns at 72 MHz.', 'Standard');
      return;
    }
    lit([]); ui?.caption(0);
  };
  const act = (id, u) => {
    ui = u;
    const next = (k, n) => { const v = (S[k] + 1) % (n + 1); S.en = S.dma = S.irq = 0; S[k] = v; };
    if (id === 'enable') next('en', 3);
    if (id === 'dma') next('dma', 1);
    if (id === 'irq') next('irq', 1);
    apply();
  };
  const update = (dt, viewer) => { let m = false; for (const w of sw) m = w.update(dt) || m; if (m) viewer.invalidate(); return m; };
  const init = (u) => { ui = u; apply(); };
  return { key: 'periph', group, parts, frameScale: 0.78, viewDir: V(0, 1, 0.5), initialExplode: 0, act, init, update, stop: () => sw.forEach((w) => w.stop()) };
}

const TXT = {
  core: ['Cortex-M3', 'bus master 1', 'Reaches everything through its three buses and the bus matrix.'],
  dma: ['DMA1', '7 channels, bus master 2', 'Copies data between peripherals and memory without the core: each channel is tied to particular requests (ADC1 on channel 1, USART1 TX on 4, RX on 5).'],
  matrix: ['Bus matrix', 'arbitrates between the core and DMA', 'Round-robin arbitration between the two masters, cycle by cycle.'],
  flashif: ['Flash interface', 'wait states and prefetch', 'Set FLASH_ACR LATENCY = 2 before running at 72 MHz, or the core reads flash too fast and crashes.'],
  sram: ['SRAM', '20 KB at 0x2000_0000', 'Zero wait states at 72 MHz.'],
  rcc: ['RCC', 'reset and clock control, 0x4002_1000', 'Makes every clock and switches each peripheral\'s clock on or off. Double-click for the clock tree.'],
  crc: ['CRC unit', 'CRC-32 in hardware', 'Computes a 32-bit checksum of a block of data, for example to check the program in flash.'],
  apb2br: ['APB2 bridge', 'AHB to the fast peripheral bus', 'Converts the AHB\'s transactions into the simpler APB protocol, at up to 72 MHz.'],
  apb1br: ['APB1 bridge', 'AHB to the slow peripheral bus', 'Up to 36 MHz; with the system at 72 MHz it divides by 2.'],
  gpio: ['GPIO ports A, B, C, D', '16 pins per port (37 pins on this package)', 'Each pin: input, output, analogue or alternate function, set by four bits in CRL/CRH. Double-click to see one pin at register level.'],
  afio: ['AFIO and EXTI', 'alternate-function remap, external interrupts', 'AFIO can move some peripherals to other pins; EXTI turns edges on pins into interrupts (16 lines, one per pin number).'],
  adc: ['ADC1 and ADC2', '12-bit, 1 µs', 'Double-click to watch a successive-approximation conversion.'],
  tim1: ['TIM1', 'advanced-control timer', 'A 16-bit timer with complementary outputs and dead-time, for driving motors and power stages.'],
  spi1: ['SPI1', 'up to 18 Mbit/s', 'A fast synchronous serial bus for displays, SD cards, sensors.'],
  usart1: ['USART1', 'the bootloader\'s serial port, PA9/PA10', 'Double-click to send a byte bit by bit.'],
  tim234: ['TIM2, TIM3, TIM4', '16-bit general-purpose timers', 'Each with 4 channels for PWM, input capture or encoders. Double-click to make a PWM signal.'],
  usart23: ['USART2 and USART3', 'on APB1', 'Two more serial ports.'],
  i2c: ['I²C1 and I²C2', 'two-wire bus, up to 400 kHz', 'For sensors and small memories: many devices on two wires, each with an address.'],
  spi2: ['SPI2', 'on APB1', 'A second SPI.'],
  usb: ['USB', 'full-speed device', 'Needs a 48 MHz clock (72 MHz ÷ 1.5) and the 1.5 kΩ pull-up on D+.'],
  can: ['CAN', '2.0B active', 'The robust bus of cars, and of many satellites. Shares packet memory with USB.'],
  wdg: ['Watchdogs', 'independent (IWDG) and window (WWDG)', 'If the program stops resetting ("kicking") the watchdog in time, it resets the chip. The IWDG runs from its own 40 kHz LSI, so it works even if the main clock fails.'],
  rtc: ['RTC, backup registers, power control', 'kept alive from VBAT', 'A 32-bit seconds counter and 20 bytes of backup registers; PWR manages the sleep modes.'],
  nvic: ['NVIC', 'inside the core', 'Every peripheral\'s interrupt line arrives here.'],
};

export const PERINFO = {
  levelInfo(level) {
    if (level !== 'periph') return null;
    return {
      title: 'Peripherals and buses', subtitle: 'bus matrix · AHB · APB2 (72 MHz) · APB1 (36 MHz)', badge: 'Standard',
      what: 'Everything around the core. Two masters (the core and DMA) reach memories and peripherals through a bus matrix; the AHB bus leads to two bridges and the two peripheral buses. Every peripheral is a block of registers at a fixed address.',
      why: 'A 72 MHz processor needs a traffic system: fast things (memory, DMA) on the fast bus; slower peripherals on cheaper, lower-power buses. Clock gates let your program switch off what it does not use.',
      deeper: ['Press "Clock enables" to see why a peripheral ignores you until its RCC enable bit is set.', 'Double-click RCC, GPIO, a timer, USART1 or the ADC to go down to register level.', 'Compare your Uno: one 8-bit data bus, every peripheral always clocked, no DMA.'],
      facts: [['AHB', '≤ 72 MHz'], ['APB2', '≤ 72 MHz'], ['APB1', '≤ 36 MHz'], ['DMA', '7 channels'], ['Timers', 'TIM1 + TIM2-4 + SysTick + 2 watchdogs'], ['Serial', '3 USART, 2 SPI, 2 I²C, USB, CAN']],
      hint: 'Double-click a peripheral to go inside it.',
      actions: [['enable', '⏻ Clock enables (RCC)'], ['dma', '⇄ DMA: ADC to SRAM'], ['irq', '⚡ Interrupt from a pin']],
      space: 'Satellites lean on two of these blocks: the watchdog, which reboots a processor hung by a radiation upset, and CAN, a bus with built-in error detection and automatic retransmission that many CubeSat buses use between subsystems.',
      noScale: true,
    };
  },
  PARTS: { pblock: (s, id) => { const T = TXT[id]; return { title: T[0], subtitle: T[1], badge: 'Standard', what: T[2], why: 'Its registers sit at a fixed address in the peripheral region of the memory map.' }; } },
};
