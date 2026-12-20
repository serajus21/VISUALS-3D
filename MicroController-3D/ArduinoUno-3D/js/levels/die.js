// Level 2: the ATmega328P die, 2.99 × 2.95 mm (Typical, die photo). Blocks laid out as on a die photo of
// a small microcontroller; their existence is Standard (datasheet block diagram), their exact positions Illustrative.
// The two "roads" of a Harvard machine: the 16-bit program bus (flash → core) and the 8-bit data bus.
import * as THREE from 'three';
import { makePart } from './common.js';
import { block, tube, Swarm } from './kit.js';
import { DIE328 } from '../data/uno.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Die millimetres from the top-left corner: x right, z down.
const FLOOR = [
  { id: 'flash', name: 'Flash · 32 KB', sub: 'program memory', x: 0.17, z: 0.17, w: 1.48, h: 1.55, c: '#4f7cac', drill: 'memories', grid: [8, 8] },
  { id: 'nvm', name: 'Flash control', sub: 'charge pump · SPM', x: 0.17, z: 1.76, w: 1.48, h: 0.18, c: '#33557a' },
  { id: 'sram', name: 'SRAM · 2 KB', sub: 'data memory', x: 1.72, z: 0.17, w: 0.7, h: 0.72, c: '#3b9a8f', drill: 'memories', grid: [4, 4] },
  { id: 'eeprom', name: 'EEPROM', sub: '1 KB', x: 2.47, z: 0.17, w: 0.36, h: 0.72, c: '#8b6bb8', drill: 'memories', grid: [2, 4] },
  { id: 'core', name: 'AVR core', sub: 'ALU · 32 registers · decoder', x: 1.72, z: 0.95, w: 1.11, h: 0.99, c: '#b7793a', drill: 'core' },
  { id: 'periph', name: 'Peripherals', sub: 'ports · timers · USART · SPI · TWI', x: 0.17, z: 2.0, w: 1.86, h: 0.78, c: '#6b7f99', drill: 'periph' },
  { id: 'analog', name: 'Analogue', sub: 'ADC · comparator · BOD · oscillators', x: 2.08, z: 2.0, w: 0.75, h: 0.78, c: '#5c8f5a', drill: 'periph' },
];
const T = 0.28; // die thickness drawn (Illustrative; real wafers are thinned to a few hundred µm)

export function buildDie(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.dieUI || (state.dieUI = { road: 0 });
  const W = DIE328.x, D = DIE328.z;
  const at = (x, z) => V(x - W / 2, 0, z - D / 2);

  const slab = new THREE.Mesh(new THREE.BoxGeometry(W, T, D), new THREE.MeshStandardMaterial({ color: 0x4b5563, metalness: 0.5, roughness: 0.3 }));
  slab.position.y = -T / 2;
  add(slab, { id: 'slab', info: 'slab', name: 'Silicon substrate', labelMinExplode: 0.3, labelAnchor: V(W / 2, -T / 2, D / 2), explode: V(0, -0.6, 0) });

  // bond pads around the edge
  const padMat = new THREE.MeshStandardMaterial({ color: 0xd6dbe4, metalness: 0.9, roughness: 0.3 });
  const pads = new THREE.Group();
  for (let i = 0; i < 9; i++) {
    const o = 0.3 + i * 0.3;
    for (const [x, z] of [[o, 0.06], [o, D - 0.06], [0.06, o], [W - 0.06, o]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.02, 0.09), padMat); p.position.copy(at(x, z)).setY(0.01); pads.add(p); }
  }
  add(pads, { id: 'pads', info: 'pads', name: 'Bond pads', labelAnchor: V(-W / 2 + 0.06, 0.02, 0.3 + 4 * 0.3 - D / 2) });

  const tops = {};
  for (const b of FLOOR) {
    const m = block(b.w, 0.03, b.h, b.c, b.name, b.sub, { grid: b.grid, ppm: 500 });
    const c = at(b.x + b.w / 2, b.z + b.h / 2);
    m.position.set(c.x, 0.015, c.z);
    tops[b.id] = m.userData.topMat;
    add(m, { id: b.id, info: 'dieBlock', extra: b.id, name: b.name, drill: b.drill, label: false, explode: V(0, 0.35, 0) });
  }

  // ---------- The two buses (Harvard): program (amber, 16 bit) and data (cyan, 8 bit) ----------
  const y = 0.09;
  const prog = [at(1.3, 1.0), at(1.68, 1.25), at(1.9, 1.35)].map((v) => v.setY(y));
  const data = [at(2.25, 1.75), at(2.25, 1.95), at(1.1, 1.97), at(0.6, 2.2)].map((v) => v.setY(y));
  const dataS = [at(2.4, 1.0), at(2.1, 0.9), at(2.05, 0.6)].map((v) => v.setY(y));
  const dataE = [at(2.6, 1.0), at(2.65, 0.6)].map((v) => v.setY(y));
  const roads = new THREE.Group();
  roads.add(tube(prog, 0.035, 0xf59e0b, 0x5a3a00), tube(data, 0.022, 0x22d3ee, 0x0a4050), tube(dataS, 0.022, 0x22d3ee, 0x0a4050), tube(dataE, 0.022, 0x22d3ee, 0x0a4050));
  roads.children.forEach((m) => { m.material.depthTest = false; m.renderOrder = 10; });
  add(roads, { id: 'roads', info: 'roads', name: 'Program bus and data bus', labelAnchor: V(prog[1].x, y, prog[1].z), explode: V(0, 0.35, 0) });
  const swP = new Swarm(roads, 0xfde68a, 6, 0.03), swD = new Swarm(roads, 0xa5f3fc, 6, 0.025), swS = new Swarm(roads, 0xa5f3fc, 6, 0.025);
  [swP, swD, swS].forEach((w) => w.dots.forEach((d) => { d.material.depthTest = false; d.renderOrder = 11; }));
  const startRoads = () => { swP.start(prog, 0.9, true); swD.start(data.slice().reverse(), 1.6, true); swS.start(dataS, 1.2, true); };
  startRoads();

  const update = (dt, viewer) => {
    let moved = false;
    for (const w of [swP, swD, swS]) moved = w.update(dt) || moved;
    if (moved) viewer.invalidate();
    return moved;
  };
  const act = (id, ui) => {
    if (id === 'harvard') {
      S.road = (S.road + 1) % 3;
      const T2 = [null,
        'The program road (amber, 16 bits wide): every clock cycle the core can fetch one 16-bit instruction word from flash. It is a separate set of wires from the data road, so fetching the next instruction never waits for a data access. This separation is what "Harvard architecture" means.',
        'The data road (cyan, 8 bits wide): the core reads and writes SRAM, the I/O registers of the peripherals and (through them) the EEPROM. On the same cycle, the program road is already bringing the next instruction. Your laptop\'s CPU, by contrast, keeps program and data in one memory ("von Neumann"), and separates them only in its caches.'];
      if (S.road) ui.caption(S.road, 2, T2[S.road], 'Standard'); else { ui.caption(0); ui.toast('Both roads, side by side.'); }
      for (const [w, on] of [[swP, S.road !== 2], [swD, S.road !== 1], [swS, S.road !== 1]]) if (!on) w.stop();
      if (!S.road) startRoads(); else if (S.road === 1) swP.start(prog, 0.9, true); else { swD.start(data.slice().reverse(), 1.6, true); swS.start(dataS, 1.2, true); }
    }
  };
  return { key: 'die', group, parts, frameScale: 1.05, viewDir: V(0.0, 1.0, 0.55), initialExplode: 0, update, act, stop: () => [swP, swD, swS].forEach((w) => w.stop()) };
}

export const DIEINFO = {
  levelInfo(level) {
    if (level !== 'die') return null;
    return {
      title: 'ATmega328P die', subtitle: `${DIE328.x} × ${DIE328.z} mm ≈ ${DIE328.mm2} mm² · layout Illustrative`, badge: 'Typical',
      what: 'The silicon itself. Most of its area is memory: the regular arrays of flash, SRAM and EEPROM. The processor and the peripherals are "random logic" (thousands of small standard gates placed by software), and one corner holds the analogue circuits that measure voltages and make clocks.',
      why: 'Everything a small computer needs on one slab, so that the product needs no other chips. Compare the M1 you studied: about 13 times larger in area, but almost all of a microcontroller\'s area is memory, while a big processor\'s is mostly logic and cache.',
      deeper: [
        'Press "Program road and data road" to see the two separate buses of the AVR\'s Harvard architecture.',
        'Double-click the AVR core to step through instructions (it opens the core level), or a memory to see the memory map.',
        'The die size comes from a photograph of the ATMEGA328P-AU die (Andrew Zonenberg, CC-BY), Typical. Which block sits where on that photo has not been published with labels; the positions drawn here are Illustrative. The manufacturing process is not public.',
        'Why so much area for flash: one flash cell is a single transistor with a floating gate, but 262,144 of them (32 KB) plus their high-voltage erase circuits still fill about a third of the die.',
      ],
      facts: [['Area', `≈ ${DIE328.mm2} mm²`], ['Flash', '32 KB = 262,144 bits'], ['SRAM', '2 KB = 16,384 bits'], ['EEPROM', '1 KB'], ['Process', 'not published']],
      hint: 'Double-click a block to go inside it.',
      actions: [['harvard', '⇄ Program road and data road (Harvard)']],
      space: 'Each memory type reacts differently to radiation: SRAM bits can be flipped by one particle (a "single-event upset"), while flash and EEPROM cells hold their charge far better but slowly lose it under long exposure. Space designs therefore keep a checksum of the program in flash and re-check SRAM data.',
      noScale: false, unitMM: 1,
    };
  },
  PARTS: {
    slab: () => ({ title: 'Silicon substrate', subtitle: 'the body of the die', badge: 'Standard', what: 'The crystal on whose top surface the transistors are made. Everything above it, wiring included, is a few micrometres thick.', why: 'Silicon is a semiconductor: by adding tiny amounts of other elements in chosen places, the makers create the regions that form transistors.' }),
    pads: () => ({ title: 'Bond pads', subtitle: 'aluminium squares around the edge', badge: 'Typical', what: 'Where the gold bond wires are welded. Each pad sits on its own protection and driver circuit.', why: 'The pad ring is the die\'s only contact with the world; its drivers can push 20 mA into a pin, a thousand times more than an internal gate.' }),
    roads: () => ({ title: 'Program bus and data bus', subtitle: '16 bits (instructions) and 8 bits (data)', badge: 'Standard', what: 'Two separate sets of wires: one brings instruction words from flash to the core, the other carries data between the core, SRAM and the peripherals.', why: 'Two roads let the AVR fetch the next instruction while executing the current one (a two-stage pipeline), which is why most instructions finish in one clock cycle.' }),
    dieBlock: (s, id) => {
      const T2 = {
        flash: ['Flash memory · 32 KB', 'holds your program; survives power-off; about 10,000 erase cycles', 'Your compiled sketch lives here, as 16-bit instruction words: 16,384 of them. Each bit is one floating-gate transistor whose trapped electrons mean 0 or 1.', 'It keeps the program without power, yet can be rewritten in the field by the bootloader.'],
        nvm: ['Flash control', 'high-voltage charge pump and page buffer', 'Erasing a flash cell needs a voltage well above 5 V; a "charge pump" makes it on the chip. A 128-byte page buffer collects data before each write.', 'So that the chip can rewrite its own flash (the SPM instruction), which is how the bootloader works.'],
        sram: ['SRAM · 2 KB', 'your variables, the heap and the stack', 'Static RAM: each bit is a pair of cross-coupled inverters (six transistors) that holds its value as long as power is on.', 'Fast (one or two cycles) and needs no refreshing, unlike the DRAM of RAM-3D, but takes far more area per bit.'],
        eeprom: ['EEPROM · 1 KB', 'byte-erasable non-volatile memory', 'Like flash, but every byte can be erased and written on its own, about 100,000 times; a write takes about 3.3 ms.', 'For settings that must survive power-off (a calibration value, a counter).'],
        core: ['AVR core', 'decoder, 32 registers, ALU, program counter', 'The processor: it fetches instructions, decodes them, and executes them on its 32 registers with its arithmetic-logic unit.', 'Double-click to step through it one clock cycle at a time.'],
        periph: ['Peripherals', 'I/O ports, three timers, USART, SPI, TWI, watchdog, interrupt logic', 'Hardware that works on its own, beside the core: counting time, shifting bits out of serial lines, generating PWM. The core talks to all of it through I/O registers.', 'So that time-critical work happens in hardware while the core does something else (step 4 opens each one).'],
        analog: ['Analogue circuits', 'ADC, comparator, bandgap reference, brown-out detector, oscillators', 'Circuits that deal in voltages, not bits: the 10-bit ADC, the comparator, a 1.1 V reference, the brown-out detector that resets the chip when the supply sags, the internal 8 MHz and 128 kHz oscillators.', 'To measure the analogue world and to keep the chip safe when the supply misbehaves (step 4).'],
      }[id];
      return { title: T2[0], subtitle: T2[1], badge: 'Illustrative', what: T2[2], why: T2[3], deeper: ['The block exists (Standard: datasheet block diagram); its position and size on this die are Illustrative.'] };
    },
  },
};
