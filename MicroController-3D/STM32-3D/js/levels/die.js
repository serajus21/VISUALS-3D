// Level 2: the STM32F103 die. Its blocks are Standard (datasheet block diagram, figure 1); their positions
// and sizes are Illustrative (no labelled die photo of the F103C8 has been published), and so is the die size.
// The act shows the four roads into the bus matrix: I-Code, D-Code, System bus and DMA.
import * as THREE from 'three';
import { makePart } from './common.js';
import { block, tube, Swarm } from './kit.js';
import { DIE } from '../data/bluepill.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Die millimetres from the top-left corner: x right, z down.
const FLOOR = [
  { id: 'flash', name: 'Flash · 64 KB', sub: '(often 128 KB inside)', x: 0.15, z: 0.15, w: 1.75, h: 1.95, c: '#4f7cac', drill: 'memories', grid: [8, 8] },
  { id: 'sram', name: 'SRAM · 20 KB', sub: 'data, stack, heap', x: 2.0, z: 0.15, w: 1.45, h: 0.8, c: '#3b9a8f', drill: 'memories', grid: [6, 3] },
  { id: 'core', name: 'Cortex-M3', sub: 'pipeline · registers · ALU', x: 2.0, z: 1.0, w: 1.45, h: 1.1, c: '#b7793a', drill: 'core' },
  { id: 'sysmem', name: 'System memory', sub: '2 KB bootloader', x: 0.15, z: 2.15, w: 0.55, h: 0.35, c: '#7c5cad', drill: 'memories' },
  { id: 'flashif', name: 'Flash interface', sub: 'prefetch · wait states', x: 0.75, z: 2.15, w: 0.55, h: 0.35, c: '#33557a' },
  { id: 'vreg', name: '1.8 V regulator', sub: 'core supply', x: 1.35, z: 2.15, w: 0.55, h: 0.35, c: '#8a3a3a' },
  { id: 'nvic', name: 'NVIC · debug', sub: 'interrupts · SWD', x: 2.0, z: 2.15, w: 0.7, h: 0.35, c: '#9a5b2a', drill: 'core' },
  { id: 'matrix', name: 'Bus matrix', sub: '+ 7-channel DMA', x: 2.75, z: 2.15, w: 0.7, h: 0.35, c: '#4b6584', drill: 'periph' },
  { id: 'apb2', name: 'APB2 peripherals', sub: 'GPIO · TIM1 · ADC regs · SPI1 · USART1', x: 0.15, z: 2.55, w: 1.15, h: 0.9, c: '#6b7f99', drill: 'periph' },
  { id: 'apb1', name: 'APB1 peripherals', sub: 'TIM2-4 · USART2/3 · I²C · SPI2', x: 1.35, z: 2.55, w: 1.0, h: 0.9, c: '#5d6f88', drill: 'periph' },
  { id: 'usb', name: 'USB · CAN', sub: '512 B packet RAM', x: 2.4, z: 2.55, w: 0.45, h: 0.43, c: '#3f6f9a' },
  { id: 'backup', name: 'Backup', sub: 'RTC · LSE', x: 2.4, z: 3.02, w: 0.45, h: 0.43, c: '#6a5a8a' },
  { id: 'analog', name: 'ADC1 · ADC2', sub: '12-bit SAR', x: 2.9, z: 2.55, w: 0.55, h: 0.43, c: '#5c8f5a', drill: 'adc' },
  { id: 'clocks', name: 'Clocks', sub: 'HSI · LSI · PLL · HSE', x: 2.9, z: 3.02, w: 0.55, h: 0.43, c: '#a3862f', drill: 'clock' },
];
const T = 0.28; // thickness drawn (Illustrative)

// The roads: [caption, polylines (die mm, x/z), colour]
const ROADS = [
  null,
  ['I-Code bus: the core fetches instructions from flash over its own bus. At 72 MHz flash needs 2 wait states, so a prefetch buffer reads 64 bits ahead to keep the pipeline fed.', [[[1.9, 1.2], [2.0, 1.5], [2.35, 1.55]]], 0xf59e0b],
  ['D-Code bus: the same flash, but for data: constant tables and the literal values that "LDR r0, =0x40011010" loads. Instruction and data fetches from flash are arbitrated in the bus matrix.', [[[1.9, 1.9], [2.0, 1.95], [2.35, 1.85]]], 0xfbbf24],
  ['System bus: everything else, SRAM and all peripherals, through the bus matrix. One address space of 4 GB: a store to 0x4001_1010 reaches GPIOC exactly as a store to 0x2000_0000 reaches SRAM. This is a von Neumann view laid over Harvard buses.', [[[2.7, 1.5], [3.1, 2.3], [3.1, 2.55]], [[3.1, 2.3], [3.0, 0.55]], [[3.1, 2.3], [1.8, 2.55], [0.8, 2.9]]], 0x22d3ee],
  ['DMA: the DMA controller is a second master on the bus matrix. It can copy each ADC result into SRAM, or feed a USART from a buffer, while the core does other work, taking the bus only when the core is not using it.', [[[3.15, 2.6], [3.15, 2.3], [2.9, 2.0], [2.7, 0.6]], [[0.8, 2.9], [2.0, 2.4], [3.0, 2.3]]], 0x4ade80],
];

export function buildDie(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.dieUI || (state.dieUI = { road: 0 });
  const W = DIE.x, D = DIE.z;
  const at = (x, z, y = 0) => V(x - W / 2, y, z - D / 2);

  const slab = new THREE.Mesh(new THREE.BoxGeometry(W, T, D), new THREE.MeshStandardMaterial({ color: 0x4b5563, metalness: 0.5, roughness: 0.3 }));
  slab.position.y = -T / 2;
  add(slab, { id: 'slab', info: 'slab', name: 'Silicon substrate', labelMinExplode: 0.3, labelAnchor: V(W / 2, -T / 2, D / 2), explode: V(0, -0.6, 0) });

  const padMat = new THREE.MeshStandardMaterial({ color: 0xd6dbe4, metalness: 0.9, roughness: 0.3 });
  const pads = new THREE.Group();
  for (let i = 0; i < 13; i++) {
    const o = 0.2 + i * (D - 0.4) / 12;
    for (const [x, z] of [[o, 0.05], [o, D - 0.05], [0.05, o], [W - 0.05, o]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.02, 0.07), padMat); p.position.copy(at(x, z, 0.01)); pads.add(p); }
  }
  add(pads, { id: 'pads', info: 'pads', name: 'Bond pads', labelAnchor: at(0.05, 1.0, 0.02) });

  for (const b of FLOOR) {
    const m = block(b.w, 0.03, b.h, b.c, b.name, b.sub, { grid: b.grid, ppm: 600 });
    m.position.copy(at(b.x + b.w / 2, b.z + b.h / 2, 0.015));
    add(m, { id: b.id, info: 'dieBlock', extra: b.id, name: b.name, drill: b.drill, label: false, explode: V(0, 0.35, 0) });
  }

  // ---------- The roads ----------
  const roadG = new THREE.Group();
  const y = 0.09;
  const lines = [];
  ROADS.forEach((r, i) => { if (!r) return; r[1].forEach((pl) => { const pts = pl.map(([x, z]) => at(x, z, y)); const m = tube(pts, 0.022, r[2], r[2]); m.material.emissiveIntensity = 0.4; m.material.depthTest = false; m.renderOrder = 10; m.visible = false; roadG.add(m); lines.push({ road: i, pts, m }); }); });
  add(roadG, { id: 'roads', info: 'roads', name: 'Buses', label: false, explode: V(0, 0.35, 0) });
  const swarms = [0, 1, 2].map(() => new Swarm(roadG, 0xffffff, 6, 0.03));
  swarms.forEach((w) => w.dots.forEach((d) => { d.material.depthTest = false; d.renderOrder = 11; }));

  let ui = null;
  const apply = () => {
    swarms.forEach((w) => w.stop());
    lines.forEach((l) => { l.m.visible = S.road === 0 ? false : l.road === S.road; });
    if (S.road) {
      lines.filter((l) => l.road === S.road).slice(0, 3).forEach((l, i) => swarms[i].start(l.pts, 0.9 + i * 0.3, true, ROADS[S.road][2]));
      ui?.caption(S.road, ROADS.length - 1, ROADS[S.road][0], 'Standard');
    } else ui?.caption(0);
  };
  const act = (id, u) => { ui = u; if (id === 'buses') { S.road = (S.road + 1) % ROADS.length; if (!S.road) u.toast('Buses hidden.'); apply(); } };
  const update = (dt, viewer) => { let moved = false; for (const w of swarms) moved = w.update(dt) || moved; if (moved) viewer.invalidate(); return moved; };
  const init = (u) => { ui = u; apply(); };
  return { key: 'die', group, parts, frameScale: 1.0, viewDir: V(0.0, 1.0, 0.55), initialExplode: 0, update, act, init, stop: () => swarms.forEach((w) => w.stop()) };
}

const BLOCK = {
  flash: ['Flash memory · 64 KB', '1 KB pages, 10,000 erase cycles, 30 years retention at 85 °C', 'Your program and its constant data. 65,536 bytes, each bit one floating-gate transistor. Many C8 chips in fact carry the 128 KB array of the CB (the same die); ST tests and guarantees only 64 KB.', 'It keeps the program without power, and the chip can rewrite it itself (that is how a bootloader works). At 72 MHz flash is slower than the core, so reads need 2 wait states.', 'Standard'],
  sram: ['SRAM · 20 KB', 'at address 0x2000_0000', 'Static RAM: each bit a pair of cross-coupled inverters (six transistors). Holds variables, the heap and the stack, which grows down from the top, 0x2000_5000.', 'Read and written in one cycle at the full 72 MHz, with no wait states.', 'Standard'],
  core: ['Cortex-M3 core', 'ARMv7-M, Thumb-2, 3-stage pipeline', 'ARM\'s processor design, licensed to ST: 13 general registers plus SP, LR and PC, all 32 bits wide; a single-cycle 32 × 32 multiplier and a hardware divider.', 'Double-click to step through it, one instruction and one pipeline stage at a time.', 'Standard'],
  sysmem: ['System memory', '2 KB of ROM-like flash, written by ST at the factory', 'ST\'s bootloader. With BOOT0 = 1 it runs instead of your program and waits for a new program on USART1.', 'A chip that can always be reprogrammed, whatever you have written into its flash.', 'Standard'],
  flashif: ['Flash interface', 'wait states, prefetch buffer, half-cycle access', 'Flash cannot be read in one 72 MHz cycle. The interface adds wait states (0 up to 24 MHz, 1 up to 48 MHz, 2 above) and fetches 64 bits ahead, two to four instructions at once.', 'Without the prefetch buffer the core would stall on every fetch; with it, straight-line code runs at nearly full speed.', 'Standard'],
  vreg: ['Internal voltage regulator', 'makes the 1.8 V core supply from VDD', 'The I/O pins work at 3.3 V, but the core logic and memories run at 1.8 V, made by a regulator on the die.', 'Smaller, faster transistors need a lower voltage; the regulator lets the board supply a single 2.0-3.6 V rail. In Standby mode it is switched off.', 'Standard'],
  nvic: ['NVIC and debug', 'Nested Vectored Interrupt Controller, SWD/JTAG debug port', 'The NVIC handles up to 43 maskable interrupt channels with 16 priority levels; the debug logic lets an ST-Link stop and inspect the core.', 'Interrupts are part of the Cortex-M3 design, not added by ST, so every Cortex-M3 chip handles them the same way.', 'Standard'],
  matrix: ['Bus matrix and DMA', 'joins the masters (core, DMA) to the slaves (flash, SRAM, peripherals)', 'A crossbar that decides, cycle by cycle, which master may use which bus. The 7-channel DMA controller is the second master.', 'Two masters can work at once when they reach different slaves: the core in flash while DMA writes SRAM.', 'Standard'],
  apb2: ['APB2 peripherals', 'the fast peripheral bus, up to 72 MHz', 'GPIO ports A to D, AFIO and EXTI, ADC1 and ADC2 (their digital parts), TIM1, SPI1, USART1.', 'The peripherals that need speed sit on the faster of the two buses.', 'Standard'],
  apb1: ['APB1 peripherals', 'the slower peripheral bus, up to 36 MHz', 'TIM2, TIM3, TIM4, USART2 and 3, SPI2, I²C1 and 2, USB, CAN, the watchdogs, RTC and power control.', 'A slower bus costs less power; timers on it still run at 72 MHz thanks to a ×2 multiplier.', 'Standard'],
  usb: ['USB and CAN', 'full-speed USB device and CAN 2.0B, sharing 512 bytes of packet RAM', 'USB 2.0 full speed (12 Mbit/s) in the chip itself, needing an exact 48 MHz clock from the PLL. CAN is the bus used in cars and many satellites.', 'They share the packet memory, so they cannot be used at the same time.', 'Standard'],
  backup: ['Backup domain', 'RTC, backup registers, LSE oscillator', 'Kept alive from the VBAT pin when the main supply is off: the real-time clock counts on, and 20 bytes of backup registers keep their values.', 'So that a clock and a few values survive power loss.', 'Standard'],
  analog: ['ADC1 and ADC2', 'two 12-bit successive-approximation converters', 'Each turns a voltage between 0 and VREF+ (3.3 V on the Blue Pill) into a number from 0 to 4095 in about 1 µs. Both share up to 10 input channels on this package.', 'Two converters can sample two signals at the same instant (dual mode).', 'Standard'],
  clocks: ['Clock sources', 'HSI 8 MHz RC, LSI 40 kHz RC, HSE and LSE oscillators, PLL', 'The oscillators that make every clock on the chip, and the PLL that multiplies 8 MHz up to 72 MHz.', 'Double-click to open the clock tree.', 'Standard'],
};

export const DIEINFO = {
  levelInfo(level) {
    if (level !== 'die') return null;
    return {
      title: 'STM32F103 die', subtitle: 'size and layout Illustrative · blocks Standard', badge: 'Illustrative',
      what: 'The silicon itself. Almost half of it is memory (flash and SRAM). The Cortex-M3 core is a small part; around it, two peripheral buses carry dozens of peripherals, and a corner holds the analogue circuits: ADCs, oscillators and regulators.',
      why: 'Everything a product needs on one slab. Compared with your Uno\'s ATmega328P, far more of the area is "glue": a bus matrix, DMA, two peripheral buses with their bridges. A 32-bit processor running at 72 MHz needs this traffic system to keep busy.',
      deeper: [
        'Press "Buses" to follow the four roads into the bus matrix.',
        'ST has not published the die size of the F103C8, and no measured photo with dimensions was found. For scale: ST\'s smallest Cortex-M3, the STM32F100C4, has a 2.854 × 3.123 mm die (Zeptobars, Typical). The 3.6 mm square drawn here is Illustrative.',
        'The manufacturing process is not stated in the datasheet; it is often reported as 180 nm, which is plausible for a 2007 design but not confirmed here.',
      ],
      facts: [['Flash', '64 KB guaranteed'], ['SRAM', '20 KB'], ['Core supply', '1.8 V, internal regulator'], ['Interrupts', '43 channels, 16 priority levels'], ['DMA', '7 channels']],
      hint: 'Double-click a block to go inside it.',
      actions: [['buses', '⇄ Buses (I-Code, D-Code, System, DMA)']],
      space: 'Each memory reacts differently to radiation: one heavy ion can flip an SRAM bit (a single-event upset), while flash cells lose charge only slowly. The STM32F1 has no error-correcting code on its SRAM; space software therefore keeps critical variables in triplicate and votes, and checksums the flash regularly.',
      noScale: false, unitMM: 1,
    };
  },
  PARTS: {
    slab: () => ({ title: 'Silicon substrate', subtitle: 'the body of the die', badge: 'Standard', what: 'The crystal on whose surface the transistors are made; everything above it, wiring included, is a few micrometres thick.', why: 'By adding tiny amounts of other elements in chosen places, the makers create the regions that form transistors.' }),
    pads: () => ({ title: 'Bond pads', subtitle: 'aluminium squares around the edge', badge: 'Typical', what: 'Where the gold bond wires are welded; each sits on its own protection and driver circuit.', why: 'The pad ring is the die\'s only contact with the world. Its drivers can push 20 mA into a pin, far more than an internal gate ever needs.' }),
    roads: () => ({ title: 'Buses', subtitle: 'I-Code, D-Code, System, DMA', badge: 'Standard', what: 'The roads into the bus matrix. Press "Buses" in the panel to follow each one.', why: 'Separate buses let instruction fetches, data accesses and DMA transfers happen at the same time.' }),
    dieBlock: (s, id) => { const T2 = BLOCK[id]; return { title: T2[0], subtitle: T2[1], badge: 'Illustrative', what: T2[2], why: T2[3], deeper: ['The block exists and its numbers are Standard (datasheet); its position and size on this drawing are Illustrative.'] }; },
  },
};
