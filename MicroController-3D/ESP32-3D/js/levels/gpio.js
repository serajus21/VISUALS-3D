// Sub-level of the peripherals: the GPIO matrix and the IO MUX, drawn as a crossbar.
// Signal numbers and register offsets: Standard (ESP-IDF soc/gpio_sig_map.h and soc/gpio_reg.h for the ESP32).
// The crossbar drawing is Illustrative: the real matrix is a set of multiplexers, one per pad and one per input signal.
import * as THREE from 'three';
import { makePart } from './common.js';
import { block, tube, Swarm } from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const hex8 = (v) => '0x' + (v >>> 0).toString(16).toUpperCase().padStart(8, '0');

const SIGS = [
  { id: 'u0', t: 'U0TXD', n: 14, s: 'UART0 transmit' },
  { id: 'u2', t: 'U2TXD', n: 198, s: 'UART2 transmit' },
  { id: 'ledc', t: 'LEDC_HS_SIG_OUT0', n: 71, s: 'PWM channel 0' },
  { id: 'scl', t: 'I2CEXT0_SCL', n: 29, s: 'I²C 0 clock' },
  { id: 'vspid', t: 'VSPID', n: 65, s: 'VSPI data out' },
  { id: 'gpo', t: 'GPIO_OUT bit', n: 256, s: '"simple GPIO"' },
];
const PADS = [1, 2, 4, 17, 21, 22, 23];
const GX = (j) => -6 + j * 3.2, SZ = (i) => -4 + i * 2.6;

const STEPS = [
  { text: 'The IO MUX: the direct road. Each pad has a few fixed functions; GPIO1\'s function 0 is U0TXD. With IO_MUX_GPIO1\'s MCU_SEL field = 0, UART0\'s transmit signal goes straight to the pad, bypassing the matrix. Fast peripherals (the flash\'s SPI, SPI at 80 MHz) use this road, because the matrix adds a few nanoseconds of delay.', via: 'mux', sig: 'u0', pad: 1, reg: [['IO_MUX_GPIO1_REG', '0x3FF4_9088', 0x00000800, 'MCU_SEL (bits 14:12) = 0: function 0 = U0TXD; FUN_DRV (bits 11:10) = 2, drive strength']] },
  { text: 'The matrix: any signal to any pad. Serial2.begin(9600, SERIAL_8N1, 16, 17) writes 198, the number of signal U2TXD, into GPIO17\'s output selector. Every pad has such a selector register; the signal number picks one of up to 256 peripheral outputs.', sig: 'u2', pad: 17, reg: [['GPIO_FUNC17_OUT_SEL_CFG', '0x3FF4_4574', 198, 'signal 198 = U2TXD']] },
  { text: 'PWM on GPIO2: ledcAttachPin(2, 0) writes 71 (LEDC high-speed channel 0) into GPIO2\'s selector. A board designer can put an LED on whatever pin is convenient; the software follows.', sig: 'ledc', pad: 2, reg: [['GPIO_FUNC2_OUT_SEL_CFG', '0x3FF4_4538', 71, 'signal 71 = LEDC_HS_SIG_OUT0']] },
  { text: 'One signal, two pads. The selector belongs to the pad, not the signal, so two pads may choose the same signal: write 71 into GPIO4\'s selector too and both pins carry the same PWM. (Inputs work the other way round: each of the 256 input signals has its own selector, GPIO_FUNCn_IN_SEL_CFG, that picks one pad.)', sig: 'ledc', pad: [2, 4], reg: [['GPIO_FUNC2_OUT_SEL_CFG', '0x3FF4_4538', 71, 'LEDC channel 0'], ['GPIO_FUNC4_OUT_SEL_CFG', '0x3FF4_4540', 71, 'LEDC channel 0 again']] },
  { text: 'Plain digitalWrite(23, HIGH). pinMode(23, OUTPUT) chose number 256, "simple GPIO", for GPIO23\'s selector and set bit 23 of GPIO_ENABLE_REG. Now the pad follows bit 23 of GPIO_OUT_REG. digitalWrite writes 1 << 23 = 0x0080_0000 to GPIO_OUT_W1TS_REG ("write 1 to set"): only bit 23 changes, no read-modify-write needed, so an interrupt cannot spoil it.', sig: 'gpo', pad: 23, reg: [['GPIO_FUNC23_OUT_SEL_CFG', '0x3FF4_458C', 256, '256 = simple GPIO'], ['GPIO_ENABLE_REG', '0x3FF4_4020', 1 << 23, 'bit 23: output driver on'], ['GPIO_OUT_W1TS_REG', '0x3FF4_4008', 1 << 23, 'write 1 << 23: set bit 23'], ['GPIO_OUT_REG', '0x3FF4_4004', 1 << 23, 'bit 23 is now 1: the pin is at 3.3 V']] },
];

export function buildGpio(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.gpioUI || (state.gpioUI = { k: 0 });
  const base = block(36, 0.2, 26, '#0f1828', '', ''); base.position.set(1, -0.1, 1); group.add(base);

  const sigTop = {}, padTop = {};
  SIGS.forEach((g, i) => {
    const m = block(8.5, 0.8, 2.0, '#334155', g.t, `${g.s} · #${g.n}`, { ppm: 70 }); m.position.set(-14, 0.4, SZ(i)); sigTop[g.id] = m.userData.topMat;
    add(m, { id: 's' + g.id, info: 'gsig', extra: g, name: g.t, label: false });
  });
  PADS.forEach((p, j) => {
    const m = block(2.6, 1.2, 2.6, '#a16207', `GPIO${p}`, '', { ppm: 70 }); m.position.set(GX(j), 0.6, -10.5); padTop[p] = m.userData.topMat;
    add(m, { id: 'p' + p, info: 'gpad', extra: p, name: `GPIO${p}`, label: false });
  });
  // the crossbar: signal rows along x, pad columns along z
  const grid = new THREE.Group();
  const dim = 0x334155;
  SIGS.forEach((g, i) => grid.add(tube([V(-9.7, 0.3, SZ(i)), V(GX(PADS.length - 1) + 1, 0.3, SZ(i))], 0.06, dim)));
  PADS.forEach((p, j) => grid.add(tube([V(GX(j), 0.3, -9.2), V(GX(j), 0.3, SZ(SIGS.length - 1) + 1)], 0.06, dim)));
  add(grid, { id: 'matrix', info: 'gmatrix', name: 'GPIO matrix', labelAnchor: V(GX(3), 0.3, SZ(5) + 1) });
  const mux = tube([V(-14, 0.9, SZ(0) - 1), V(-13, 2.8, -9), V(GX(0) - 1.4, 0.9, -10.5)], 0.12, 0x475569);
  add(mux, { id: 'iomux', info: 'giomux', name: 'IO MUX direct path', labelAnchor: V(-13, 2.8, -9) });
  const lit = new THREE.Group(); group.add(lit);
  const sw = [];

  const watchRows = (k) => STEPS[k].reg.map(([name, addr, v, note]) => ({ name, addr, value: v, width: 32, note }));
  function apply(ui) {
    lit.clear(); sw.forEach((w) => w.stop()); sw.length = 0;
    Object.values(sigTop).forEach((m) => m.emissive.setHex(0)); Object.values(padTop).forEach((m) => m.emissive.setHex(0));
    mux.material.color.setHex(0x475569); mux.material.emissive.setHex(0);
    if (!S.k) { ui?.caption(0); ui?.watch.hide(); return; }
    const st = STEPS[S.k - 1];
    const i = SIGS.findIndex((g) => g.id === st.sig);
    sigTop[st.sig].emissive.setHex(0x444444);
    const pads = [].concat(st.pad);
    for (const p of pads) {
      padTop[p].emissive.setHex(0x664400);
      let pts;
      if (st.via === 'mux') { mux.material.color.setHex(0xfacc15); mux.material.emissive.setHex(0x664400); pts = [V(-14, 1.0, SZ(0) - 1), V(-13, 2.9, -9), V(GX(0) - 1.4, 1.0, -10.5)]; }
      else {
        const j = PADS.indexOf(p);
        pts = [V(-9.7, 0.45, SZ(i)), V(GX(j), 0.45, SZ(i)), V(GX(j), 0.45, -9.2)];
        lit.add(tube(pts, 0.14, 0xfacc15, 0x664400));
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfde047 })); dot.position.set(GX(j), 0.5, SZ(i)); lit.add(dot);
      }
      const w = new Swarm(lit, 0xffffff, 6, 0.22); w.start(pts, 1.5, true); sw.push(w);
    }
    ui?.caption(S.k, STEPS.length, st.text, 'Standard');
    ui?.watch.show(watchRows(S.k - 1), 'Register watch · GPIO');
  }
  const act = (id, ui) => { if (id === 'route') { S.k = (S.k + 1) % (STEPS.length + 1); apply(ui); } };
  const update = (dt, viewer) => { let m = false; for (const w of sw) m = w.update(dt) || m; if (m) viewer.invalidate(); return m; };
  const init = (ui) => apply(ui);
  return { key: 'gpio', group, parts, frameScale: 0.75, viewDir: V(0, 1, 0.6), initialExplode: 0, update, act, init, stop: () => sw.forEach((w) => w.stop()) };
}

export const GPIOINFO = {
  levelInfo(level) {
    if (level !== 'gpio') return null;
    return {
      title: 'GPIO matrix and IO MUX', subtitle: 'which signal appears on which pin · crossbar drawing Illustrative', badge: 'Standard', noScale: true,
      what: 'Between the peripherals and the 34 pads sit two switchboards. The IO MUX gives each pad a few fixed functions, wired directly. The GPIO matrix lets any peripheral output reach any pad, and any pad feed any peripheral input, chosen by writing a signal number into a register.',
      why: 'On your Uno, the USART is on pins 0 and 1 and nowhere else; to use SPI you must use pins 10 to 13. On the ESP32 the board designer routes traces where convenient and the software decides which signal goes where. It also lets one pin change roles while the program runs.',
      deeper: [
        'Press "Route a signal" five times: the direct IO MUX road, the matrix, fan-out to two pins, and plain digitalWrite.',
        'Each pad\'s output selector, GPIO_FUNCn_OUT_SEL_CFG, sits at 0x3FF4_4530 + 4n. Each input signal\'s selector, GPIO_FUNCn_IN_SEL_CFG, at 0x3FF4_4130 + 4n.',
        'Some functions cannot move: the ADC, DAC and touch inputs are analog and wired to fixed pads (the RTC IO MUX); GPIO34–39 can only be inputs.',
        'The register addresses and signal numbers here come from ESP-IDF\'s soc/gpio_reg.h and soc/gpio_sig_map.h for the ESP32 (Standard).',
      ],
      facts: [['Pads', '34 GPIO (GPIO0–39 with gaps)'], ['Output selectors', 'one per pad; signal 0–255, or 256 = simple GPIO'], ['Input selectors', '256, one per peripheral input signal'], ['GPIO base address', '0x3FF4_4000'], ['W1TS / W1TC', 'write-1-to-set / write-1-to-clear: no read-modify-write']],
      actions: [['route', '⇢ Route a signal (5 steps)']],
      space: 'Being able to reassign pins in software is valued in space hardware for a different reason: if a pin\'s driver is damaged (by a latch-up, say), a function can be moved to a spare pin by a software upload from the ground.',
    };
  },
  PARTS: {
    gsig: (s, g) => ({ title: g.t, subtitle: `peripheral output signal #${g.n}`, badge: 'Standard', what: g.n === 256 ? 'Not a peripheral: number 256 tells a pad to follow its own bit in GPIO_OUT_REG, the register digitalWrite changes.' : `The output of ${g.s}. Its number, ${g.n}, is what a pad\'s selector register must contain to carry it.`, why: 'Every peripheral output has a fixed number; the matrix routes by number.' }),
    gpad: (s, p) => ({ title: `GPIO${p}`, subtitle: 'a pad with its own output selector', badge: 'Standard', what: `Pad GPIO${p}: a driver, an input buffer, pull-up and pull-down resistors and a selector register GPIO_FUNC${p}_OUT_SEL_CFG at 0x3FF4_${(0x4530 + 4 * p).toString(16).toUpperCase()}.`, why: 'Whatever number is in its selector decides what this pin does.' }),
    gmatrix: () => ({ title: 'GPIO matrix', subtitle: 'crossbar of multiplexers', badge: 'Standard', what: 'Logically, a grid where any signal row can be joined to any pad column. In silicon, a large multiplexer per pad (choosing among ~256 outputs) and per input signal (choosing among the pads).', why: 'Flexibility in pin assignment, at the cost of a few nanoseconds of delay and some die area.' }),
    giomux: () => ({ title: 'IO MUX', subtitle: 'the direct path', badge: 'Standard', what: 'A small multiplexer at each pad with up to six fixed functions. Function 0 of GPIO1 is U0TXD; of GPIO6–11, the flash lines.', why: 'For the fastest signals, and for the flash, which must work before any software has configured the matrix.' }),
  },
};
