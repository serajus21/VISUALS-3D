// Side level (Peripherals > GPIO): one pin, PC13, from its registers to the LED.
// Structure of an I/O pin: Standard (RM0008 figure 13, "basic structure of a five-volt tolerant I/O port bit").
// Register values: Standard (RM0008 section 9.2). Layout of the drawing: Illustrative.
import * as THREE from 'three';
import { makePart } from './common.js';
import { block, liveBox, tube, Swarm, hex32, framePad } from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

const STEPS = [
  { t: 'After reset: GPIOC\'s clock is off, and every pin is a "floating input" (CRH = 0x4444_4444: CNF = 01, MODE = 00 for each pin). The output driver is disconnected; the LED is dark.', en: 0, crh: 0x44444444, odr: 0, drv: 'off', led: 0 },
  { t: 'RCC_APB2ENR |= 1 << 4 (IOPCEN): port C receives its clock. Until now any write to its registers was ignored.', en: 0x10, crh: 0x44444444, odr: 0, drv: 'off', led: 0 },
  { t: 'GPIOC_CRH: the four bits for pin 13 (bits 23:20) become 0010: MODE = 10 (output, 2 MHz edge speed), CNF = 00 (push-pull). Other pins keep 0100. The output driver is connected; ODR13 = 0, so the N-MOS turns on and the LED already lights.', en: 0x10, crh: 0x44244444, odr: 0, drv: 'n', led: 1 },
  { t: 'GPIOC_BSRR = 1 << 13: SET bit 13 of ODR. The P-MOS connects the pin to 3.3 V; both ends of the LED are at 3.3 V, no current, LED off.', en: 0x10, crh: 0x44244444, odr: 0x2000, drv: 'p', led: 0, bsrr: 0x00002000 },
  { t: 'GPIOC_BSRR = 1 << 29: RESET bit 13 (the upper half of BSRR resets). The N-MOS joins the pin to ground: current flows from 3.3 V through the resistor and the LED into the pin. LED on. No read, no modify: one store.', en: 0x10, crh: 0x44244444, odr: 0, drv: 'n', led: 1, bsrr: 0x20000000 },
  { t: 'Open-drain (CNF = 01, CRH = 0x4464_4444) and BSRR = 1 << 13: now a 1 turns BOTH transistors off; only a 0 is driven. Several open-drain outputs can share one wire (as I²C does), with a pull-up resistor making the 1.', en: 0x10, crh: 0x44644444, odr: 0x2000, drv: 'off', led: 0, bsrr: 0x00002000 },
];

export function buildGpio(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.gpioUI || (state.gpioUI = { k: 0 });
  let ui = null;
  const base = block(56, 0.2, 30, '#0f1828', '', ''); base.position.set(2, -0.1, 0); group.add(base);
  framePad(group, 30, 44, 15, 24); // keep the model clear of the register watch and the oscilloscope
  const put = (m, x, z, h, opts) => { m.position.set(x, h / 2, z); add(m, opts); return m; };

  // registers
  const reg = {};
  [['crh', 'GPIOC_CRH', -20, -9], ['bsrr', 'GPIOC_BSRR', -20, -3], ['odr', 'GPIOC_ODR', -20, 3], ['idr', 'GPIOC_IDR', -20, 9]].forEach(([id, name, x, z]) => {
    reg[id] = put(liveBox(11, 0.8, 4.4, '#1d3557', { ppu: 54 }), x, z, 0.8, { id, info: 'gp', extra: id, name, label: false });
  });
  const logic = put(block(6, 0.8, 4, '#3d4f6b', 'Output control', 'push-pull / open-drain'), -6, -1, 0.8, { id: 'ctl', info: 'gp', extra: 'ctl', name: 'Output control' });
  // the output driver: P-MOS to VDD, N-MOS to VSS
  const pm = put(liveBox(5, 1.2, 3.6, '#7a2a3a', { ppu: 60 }), 4, -6, 1.2, { id: 'pmos', info: 'gp', extra: 'pmos', name: 'P-MOS (to VDD)' });
  const nm = put(liveBox(5, 1.2, 3.6, '#2a3a7a', { ppu: 60 }), 4, 4, 1.2, { id: 'nmos', info: 'gp', extra: 'nmos', name: 'N-MOS (to VSS)' });
  const schmitt = put(block(6, 0.8, 3.4, '#2f5d4a', 'Schmitt trigger', 'input path'), -6, 9, 0.8, { id: 'schmitt', info: 'gp', extra: 'schmitt', name: 'Input Schmitt trigger' });
  const prot = put(block(4, 0.8, 6, '#555f73', 'Protection', 'diodes · FT'), 13, 9, 0.8, { id: 'prot', info: 'gp', extra: 'prot', name: 'Protection' });
  const pad = put(liveBox(4, 1.2, 4, '#9ca3af', { ppu: 60 }), 13, -1, 1.2, { id: 'pad', info: 'gp', extra: 'pad', name: 'Pin PC13' });
  // rails
  const rail = (z, c, t) => { const m = block(34, 0.3, 1.2, c, t, ''); m.position.set(6, 0.15, z); group.add(m); };
  rail(-12.5, '#7f1d1d', 'VDD 3.3 V'); rail(13.5, '#334155', 'VSS 0 V');
  // the LED and its resistor, from 3.3 V into the pin
  const ledMat = new THREE.MeshStandardMaterial({ color: 0x5cff7a, transparent: true, opacity: 0.9, emissive: 0 });
  const led = new THREE.Mesh(new THREE.SphereGeometry(1.3, 24, 16), ledMat); led.position.set(24, 1.4, -4);
  const ledG = new THREE.Group(); ledG.add(led);
  add(ledG, { id: 'led', info: 'gp', extra: 'led', name: 'LED + resistor (on the board)' });
  const res = block(1.6, 0.8, 4, '#a3762f', '', ''); res.position.set(24, 0.4, -9); group.add(res);

  const W = (pts, c = 0x475569, r = 0.14) => { const m = tube(pts.map(([x, z]) => V(x, 0.9, z)), r, c); group.add(m); return m; };
  const wOdr = W([[-14.5, 3], [-11, 3], [-11, -1], [-9, -1]]);
  const wBsrr = W([[-14.5, -3], [-12, -3], [-12, 1.5], [-14.5, 1.5]], 0x64748b, 0.1);
  W([[-3, -1.5], [0, -1.5], [0, -6], [1.5, -6]]); W([[-3, -0.5], [0, -0.5], [0, 4], [1.5, 4]]);
  const wP = W([[4, -7.8], [4, -12.5]]); const wN = W([[4, 5.8], [4, 13.5]]);
  const wOut = W([[6.5, -6], [9, -6], [9, -1], [11, -1]], 0x475569, 0.18); W([[6.5, 4], [9, 4], [9, -1]], 0x475569, 0.18);
  W([[13, 1], [13, 6]]); W([[11, 9], [-3, 9]]); W([[-9, 9], [-14.5, 9]]);
  const wLed = W([[15, -1], [24, -1], [24, -2.7]], 0x475569, 0.18); W([[24, -5.3], [24, -7]]); W([[24, -11], [24, -12.5]]);
  const sw = new Swarm(group, 0xfacc15, 10, 0.35);

  const draw = () => {
    const st = STEPS[S.k], b13 = (st.odr >> 13) & 1;
    const crhNib = (st.crh >>> 20) & 0xf;
    reg.crh.userData.text(['GPIOC_CRH · 0x4001_1004', hex32(st.crh), `pin 13: CNF ${(crhNib >> 2).toString(2).padStart(2, '0')} MODE ${(crhNib & 3).toString(2).padStart(2, '0')}`], '#bfdbfe');
    reg.bsrr.userData.text(['GPIOC_BSRR · 0x4001_1010 (write)', st.bsrr ? hex32(st.bsrr) : '—', st.bsrr ? (st.bsrr & 0x2000 ? 'BS13: set bit 13' : 'BR13: reset bit 13') : 'write-only'], '#bfdbfe');
    reg.odr.userData.text(['GPIOC_ODR · 0x4001_100C', hex32(st.odr), `ODR13 = ${b13}`], b13 ? '#fde68a' : '#bfdbfe');
    const pinV = st.drv === 'p' ? 1 : st.drv === 'n' ? 0 : st.led ? 0 : 1;
    reg.idr.userData.text(['GPIOC_IDR · 0x4001_1008', st.en ? hex32(pinV << 13) : '(no clock)', !st.en ? 'not sampled yet' : st.drv === 'off' ? 'IDR13: pin not driven' : `IDR13 = ${pinV}`], '#bfdbfe');
    pm.userData.text(['P-MOS', st.drv === 'p' ? 'ON: pin → 3.3 V' : 'off'], st.drv === 'p' ? '#fecaca' : '#94a3b8');
    nm.userData.text(['N-MOS', st.drv === 'n' ? 'ON: pin → 0 V' : 'off'], st.drv === 'n' ? '#bfdbfe' : '#94a3b8');
    pm.material[2].emissive.setHex(st.drv === 'p' ? 0x551111 : 0); nm.material[2].emissive.setHex(st.drv === 'n' ? 0x112255 : 0);
    pad.userData.text(['PC13', st.drv === 'p' ? '3.3 V' : st.drv === 'n' ? '0 V' : 'not driven'], '#0f172a');
    ledMat.emissive.setHex(st.led ? 0x22ff55 : 0); ledMat.emissiveIntensity = 1.5;
    wP.material.color.setHex(st.drv === 'p' ? 0xef4444 : 0x475569); wN.material.color.setHex(st.drv === 'n' ? 0x60a5fa : 0x475569);
    sw.stop();
    if (st.led) sw.start([V(24, 1, -12.5), V(24, 1, -2.7), V(24, 1, -1), V(15, 1, -1), V(9, 1, -1), V(9, 1, 4), V(6.5, 1, 4), V(4, 1, 5.8), V(4, 1, 13.5)], 2.0, true, 0x4ade80);
    else if (st.bsrr) sw.start([V(-14.5, 1, -3), V(-12, 1, -3), V(-12, 1, 1.5), V(-11, 1, 3), V(-11, 1, -1), V(-9, 1, -1)], 1.0, true, 0xfacc15);
    ui?.watch.set({ RCC_APB2ENR: st.en, GPIOC_CRH: st.crh, GPIOC_ODR: st.odr, GPIOC_IDR: st.en ? pinV << 13 : 0 });
  };
  const rows = () => [
    { name: 'RCC_APB2ENR', addr: '0x4002_1018', value: STEPS[S.k].en, width: 32, fields: [['IOPCEN', 4], ['IOPBEN', 3], ['IOPAEN', 2]] },
    { name: 'GPIOC_CRH', addr: '0x4001_1004', value: STEPS[S.k].crh, width: 32, fields: [['CNF1', 23], ['CNF0', 22], ['MODE1', 21], ['MODE0', 20]], note: 'bits 23:20 = pin 13' },
    { name: 'GPIOC_ODR', addr: '0x4001_100C', value: STEPS[S.k].odr, width: 32, fields: [['ODR13', 13]] },
    { name: 'GPIOC_IDR', addr: '0x4001_1008', value: 0, width: 32, fields: [['IDR13', 13]] },
  ];
  const act = (id, u) => {
    ui = u;
    if (id === 'next') { S.k = (S.k + 1) % STEPS.length; }
    if (id === 'reset') S.k = 0;
    STEPS[S.k].k = S.k;
    draw(); u.caption(S.k + 1, STEPS.length, STEPS[S.k].t, 'Standard');
  };
  const update = (dt, viewer) => { const m = sw.update(dt); if (m) viewer.invalidate(); return m; };
  const init = (u) => { ui = u; STEPS[S.k].k = S.k; u.watch.show(rows(), 'GPIO registers'); draw(); };
  return { key: 'gpio', group, parts, frameScale: 0.8, viewDir: V(0, 1, 0.55), initialExplode: 0, act, init, update, stop: () => sw.stop() };
}

const GT = {
  crh: ['GPIOx_CRH', 'configuration register, high pins (8-15)', 'Four bits per pin: MODE (00 input, 01/10/11 output at 10/2/50 MHz edge speed) and CNF (for outputs: push-pull or open-drain, general-purpose or alternate function). CRL does the same for pins 0-7.', 'Packing the whole configuration of a pin into one nibble lets a single store configure eight pins.'],
  bsrr: ['GPIOx_BSRR', 'bit set / reset register (write only)', 'Writing 1 to bit n (0-15) sets pin n; writing 1 to bit n + 16 resets it; zeros change nothing. If both are 1, set wins.', 'Changing one pin with a plain "ODR |= bit" needs read, modify, write: three steps an interrupt could split. BSRR does it in one store. On your Uno, digitalWrite disables interrupts to get the same safety.'],
  odr: ['GPIOx_ODR', 'output data register', 'The value each output pin drives. Readable, and writable directly too.', 'Its bit 13 decides which of the two output transistors is on.'],
  idr: ['GPIOx_IDR', 'input data register (read only)', 'The level actually on each pin, sampled through the Schmitt trigger on every APB2 clock.', 'Reading IDR while driving the pin shows what the pin really does: if an output is shorted, IDR and ODR disagree.'],
  ctl: ['Output control', 'chooses which transistor to turn on', 'Push-pull: ODR = 1 turns on the P-MOS, ODR = 0 the N-MOS. Open-drain: the P-MOS is never used. Alternate function: a peripheral (USART, timer) drives instead of ODR.', 'Two transistors and a little logic per pin give every useful kind of output.'],
  pmos: ['P-MOS transistor', 'connects the pin to VDD (3.3 V)', 'Turns on when its gate is pulled low, which the control logic does for ODR = 1 in push-pull mode.', 'A P-MOS passes a strong 1, an N-MOS a strong 0: together they drive both levels hard.'],
  nmos: ['N-MOS transistor', 'connects the pin to VSS (0 V)', 'Turns on for ODR = 0. It sinks the LED\'s current here.', 'Rated for 8 mA with full logic levels, 20 mA relaxed, 25 mA absolute maximum; PC13 only 3 mA.'],
  schmitt: ['Schmitt trigger', 'an input with two thresholds', 'Switches to 1 only above a higher threshold and back to 0 only below a lower one.', 'Slow or noisy edges would otherwise make the input chatter between 0 and 1.'],
  prot: ['Protection', 'diodes and the five-volt-tolerant (FT) structure', 'Clamp diodes catch spikes. On FT pins the upper clamp goes to a separate internal rail, so a 5 V input does not push current into the 3.3 V supply.', 'Why PA9 survives 5 V from a USB-serial adapter, but PA0 to PA7 (analogue capable) do not.'],
  pad: ['The pin', 'PC13, LQFP pin 2', 'The metal pad, bond wire and lead to the board. PC13 is in the backup domain, supplied through a power switch: it may sink only 3 mA, at no more than 2 MHz.', 'Fine for one LED; never for a load.'],
  led: ['LED and resistor', 'from 3.3 V into PC13 (on the board)', 'An active-low connection: the LED lights when the pin is 0.', 'The resistor value varies by maker; it limits the current to a few mA (Illustrative).'],
};

export const GPIOINFO = {
  levelInfo(level) {
    if (level !== 'gpio') return null;
    return {
      title: 'GPIO: one pin, PC13', subtitle: 'registers → output control → two transistors → pin → LED', badge: 'Standard',
      what: 'How a store to a register becomes a voltage on a pin. Five registers per port configure, drive, set/reset and read the pins; behind each pin sit two output transistors, an input Schmitt trigger and protection.',
      why: 'This is the whole of "digitalWrite": no library, just stores to these addresses. Learn these five registers and every STM32 pin is yours.',
      deeper: ['Press "Next step" six times: from reset to a lit LED, then open-drain.', 'In C with ST\'s headers: RCC->APB2ENR |= RCC_APB2ENR_IOPCEN; GPIOC->CRH = (GPIOC->CRH & ~(0xF << 20)) | (0x2 << 20); GPIOC->BSRR = 1 << 29;'],
      facts: [['GPIOC base', '0x4001_1000'], ['CRL / CRH', '+0x00 / +0x04'], ['IDR / ODR', '+0x08 / +0x0C'], ['BSRR / BRR', '+0x10 / +0x14'], ['Drive', '±8 mA (±20 mA relaxed)']],
      actions: [['next', '▸ Next step'], ['reset', '↺ Reset']],
      space: 'A single-event upset can flip a bit in GPIO_CRH and turn an output into an input. Careful flight software rewrites its configuration registers periodically instead of trusting them for years; the STM32 also offers LCKR, which freezes a pin\'s configuration until the next reset.',
      noScale: true,
    };
  },
  PARTS: { gp: (s, id) => { const T = GT[id]; return { title: T[0], subtitle: T[1], badge: 'Standard', what: T[2], why: T[3] }; } },
};
