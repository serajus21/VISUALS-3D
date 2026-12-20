// Level 4: the memory map. One 32-bit address space of 4 GB, cut by ARM into eight 512 MB regions;
// ST places flash, SRAM and every peripheral register at fixed addresses inside it (Standard:
// datasheet figure 11, RM0008 section 3.3). Acts: boot modes, bit-banding, the stack, finding a register.
import * as THREE from 'three';
import { makePart } from './common.js';
import { block, liveBox, tube, Swarm, hex32 } from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

const REGIONS = [
  ['0x0000_0000', 'Code', 'flash · system memory · alias', '#4f7cac'],
  ['0x2000_0000', 'SRAM', '20 KB + bit-band alias', '#3b9a8f'],
  ['0x4000_0000', 'Peripherals', 'APB1 · APB2 · AHB + bit-band', '#6b7f99'],
  ['0x6000_0000', 'External RAM', 'not on this chip', '#2a3342'],
  ['0x8000_0000', 'External RAM', 'not on this chip', '#2a3342'],
  ['0xA000_0000', 'External device', 'not on this chip', '#2a3342'],
  ['0xC000_0000', 'External device', 'not on this chip', '#2a3342'],
  ['0xE000_0000', 'System (PPB)', 'NVIC · SysTick · SCB · debug', '#9a5b2a'],
];
// Detail columns: [x, region index, rows: [id, name, sub, colour, depth]]
const COLS = [
  [-7, 0, [
    ['alias', '0x0000_0000 · alias', 'shows flash, system memory or SRAM', '#2f5d8a', 3.2],
    ['flashMem', '0x0800_0000 · Flash 64 KB', 'to 0x0800_FFFF · vector table at the start', '#4f7cac', 5.0],
    ['sysMem', '0x1FFF_F000 · System memory', '2 KB · ST bootloader', '#7c5cad', 2.6],
    ['optBytes', '0x1FFF_F800 · Option bytes', '16 B · read protection, watchdog', '#5b4a8a', 2.0],
  ]],
  [5, 1, [
    ['sramMem', '0x2000_0000 · SRAM 20 KB', 'globals, heap ↑ … stack ↓ from 0x2000_5000', '#3b9a8f', 6.0],
    ['sramBB', '0x2200_0000 · bit-band alias', 'one word for every SRAM bit', '#2c7a70', 3.0],
  ]],
  [17, 2, [
    ['apb1', '0x4000_0000 · APB1', 'TIM2-4 · USART2/3 · I²C · SPI2 · USB · CAN', '#5d6f88', 3.6],
    ['apb2', '0x4001_0000 · APB2', 'GPIOA-D · ADC1/2 · TIM1 · SPI1 · USART1', '#6b7f99', 3.6],
    ['ahb', '0x4002_0000 · AHB', 'DMA · RCC 0x4002_1000 · Flash i/f · CRC', '#4b6584', 3.0],
    ['perBB', '0x4200_0000 · bit-band alias', 'one word for every peripheral bit', '#3c4d66', 3.0],
  ]],
  [29, 7, [
    ['systick', '0xE000_E010 · SysTick', '24-bit down-counter', '#b7793a', 2.6],
    ['nvicRegs', '0xE000_E100 · NVIC', 'enable, pending, priority', '#9a5b2a', 2.6],
    ['scb', '0xE000_ED00 · SCB', 'vector table offset, fault status', '#7a4a1a', 2.6],
  ]],
];

export function buildMemories(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.memUI || (state.memUI = { boot: 0, bb: 0, stack: 0, find: 0 });
  let ui = null;

  const base = block(62, 0.2, 34, '#0f1828', '', ''); base.position.set(6, -0.1, 0); group.add(base);
  // ---------- The 4 GB tower ----------
  const towerMats = [];
  REGIONS.forEach(([addr, name, sub, c], i) => {
    const m = block(11, 0.8, 3.4, c, `${addr} · ${name}`, sub, { ppm: 60 });
    m.position.set(-22, 0.4, 13.5 - i * 3.85);
    towerMats.push(m.userData.topMat);
    add(m, { id: 'reg' + i, info: 'region', extra: i, name: name, label: false });
  });
  const title = liveBox(11, 0.3, 2.2, '#0f1828', { ppu: 60 }); title.position.set(-22, 0.15, -16.2); title.userData.text(['4 GB address space', '8 regions × 512 MB'], '#e2e8f0'); group.add(title);

  // ---------- Detail columns ----------
  const rows = {};
  const links = new THREE.Group(); group.add(links);
  COLS.forEach(([x, ri, list]) => {
    let z = -15;
    for (const [id, name, sub, c, d] of list) {
      const m = block(11, 0.6, d, c, name, sub, { ppm: 60 });
      m.position.set(x, 0.3, z + d / 2);
      rows[id] = m;
      add(m, { id, info: 'mrow', extra: id, name: name.split(' · ')[1], label: false, drill: { apb2: 'periph', apb1: 'periph', ahb: 'periph', systick: 'core', nvicRegs: 'core' }[id] });
      z += d + 0.5;
    }
    const first = rows[list[0][0]];
    links.add(tube([V(-16.5, 0.5, 13.5 - ri * 3.85), V(x - 6.5, 0.5, first.position.z - list[0][4] / 2 + 0.2)], 0.08, 0x475569));
  });

  // ---------- Live note card (bottom) ----------
  const note = liveBox(30, 0.3, 6, '#101a2c', { ppu: 46 }); note.position.set(17, 0.15, 11.5); group.add(note);
  const writeNote = (lines) => note.userData.draw((x, W, H) => { x.textAlign = 'left'; x.fillStyle = '#e2e8f0'; lines.forEach((l, i) => { x.font = `${i === 0 ? 'bold ' : ''}${H * 0.13}px DejaVu Sans Mono, monospace`; x.fillStyle = i === 0 ? '#7dd3fc' : '#e2e8f0'; x.fillText(l, 16, H * (0.2 + i * 0.19)); }); });

  const glow = (ids) => { for (const [k, m] of Object.entries(rows)) { const on = ids.includes(k); m.userData.topMat.emissive.setHex(on ? 0x335577 : 0); m.userData.topMat.emissiveIntensity = on ? 0.9 : 0; } };
  const dots = new Swarm(links, 0xfacc15, 8, 0.4);

  const BOOTS = [
    ['BOOT0 = 0 (BOOT1 = x): main flash', 'Address 0x0000_0000 shows the flash at 0x0800_0000. The core reads SP from 0x0 and PC from 0x4: your program starts.', ['alias', 'flashMem']],
    ['BOOT0 = 1, BOOT1 = 0: system memory', 'Address 0x0 now shows ST\'s bootloader at 0x1FFF_F000. It waits for a program on USART1.', ['alias', 'sysMem']],
    ['BOOT0 = 1, BOOT1 = 1: SRAM', 'Address 0x0 shows SRAM. A debugger can load a test program into RAM and run it without touching flash.', ['alias', 'sramMem']],
  ];
  const STACK = [
    ['Reset', 'SP = 0x2000_5000, the top of SRAM (the first word of the vector table).', 0x20005000],
    ['Call a function: PUSH {r4, lr}', 'SP falls by 8: the stack grows DOWN, towards the heap and the globals.', 0x20004FF8],
    ['An interrupt arrives', 'The hardware pushes 8 more registers: SP falls by 32.', 0x20004FD8],
    ['Both return', 'POP and exception return: SP climbs back to 0x2000_5000. Nothing checks for a collision with the heap: a stack overflow silently overwrites your variables.', 0x20005000],
  ];
  const apply = () => {
    if (S.boot) { const b = BOOTS[S.boot - 1]; glow(b[2]); writeNote([b[0], ...wrap(b[1], 58)]); rows.alias.userData.topMat.emissive.setHex(0x775522); ui?.caption(S.boot, 3, `${b[0]}. ${b[1]}`, 'Standard'); return; }
    if (S.bb) {
      glow(['perBB', 'apb2']);
      writeNote(['Bit-banding: one bit = one word', 'GPIOC_ODR = 0x4001_100C, bit 13', 'alias = 0x4200_0000 + 0x1100C × 32 + 13 × 4', '      = 0x4220_01B4', 'STR 0 there clears PC13 alone, in one store.']);
      ui?.caption(-1, -1, 'Bit-banding: the Cortex-M3 gives every bit of SRAM and of the peripherals its own 32-bit word in an "alias" region. Writing 0 or 1 to the word 0x4220_01B4 clears or sets bit 13 of GPIOC_ODR, and nothing else, in one indivisible bus operation.', 'Standard');
      return;
    }
    if (S.stack) { const st = STACK[S.stack - 1]; glow(['sramMem']); writeNote([`Stack · ${st[0]}`, `SP = ${hex32(st[2])}`, ...wrap(st[1], 58)]); ui?.caption(S.stack, 4, `${st[0]}: ${st[1]}`, 'Standard'); return; }
    if (S.find) {
      glow(['apb2']);
      writeNote(['Where is GPIOC_BSRR?', '0x4000_0000  peripheral region (region 2)', '+ 0x0001_0000  APB2 bridge', '+ 0x0000_1000  GPIOC (port A 0x0800, B 0x0C00)', '+ 0x0000_0010  BSRR, the 5th word of the port']);
      dots.start([V(-16.5, 0.6, 13.5 - 2 * 3.85), V(10, 0.6, rows.apb2.position.z)], 1.2, true);
      ui?.caption(-1, -1, 'Every register has a fixed address. GPIOC_BSRR = 0x4001_1010: the store in the Cortex-M3 level simply writes to this address, and the bus matrix and the APB2 bridge route it to port C.', 'Standard');
      return;
    }
    glow([]); dots.stop();
    writeNote(['One address space for everything', 'flash, SRAM, peripheral registers and', 'the core\'s own registers all have addresses.', 'Press an act below.']);
    ui?.caption(0);
  };
  const act = (id, u) => {
    ui = u;
    const next = (k, n) => { const v = (S[k] + 1) % (n + 1); for (const q of ['boot', 'bb', 'stack', 'find']) S[q] = 0; S[k] = v; };
    if (id === 'boot') next('boot', 3);
    if (id === 'bitband') next('bb', 1);
    if (id === 'stack') next('stack', 4);
    if (id === 'find') next('find', 1);
    dots.stop(); apply();
  };
  const update = (dt, viewer) => { const m = dots.update(dt); if (m) viewer.invalidate(); return m; };
  const init = (u) => { ui = u; apply(); };
  return { key: 'memories', group, parts, frameScale: 0.78, viewDir: V(0, 1, 0.5), initialExplode: 0, act, init, update, stop: () => dots.stop() };
}

function wrap(t, n) { const out = []; let line = ''; for (const w of t.split(' ')) { if ((line + ' ' + w).length > n) { out.push(line); line = w; } else line = line ? line + ' ' + w : w; } if (line) out.push(line); return out.slice(0, 4); }

const ROWS = {
  alias: ['Address 0x0000_0000: the boot alias', 'A window that shows one of three memories, chosen by BOOT0 and BOOT1 at reset', 'The Cortex-M3 always starts by reading two words at 0x0 and 0x4: the initial stack pointer and the reset address. ST maps one memory here so that the same core can boot from flash, from its bootloader or from SRAM.'],
  flashMem: ['Main flash', '0x0800_0000 to 0x0800_FFFF (64 KB)', 'Your program. It begins with the vector table: initial SP, then the address of the reset handler, then one address for every exception and interrupt.'],
  sysMem: ['System memory', '0x1FFF_F000, 2 KB', 'ST\'s bootloader, written at the factory and locked.'],
  optBytes: ['Option bytes', '0x1FFF_F800', 'A few settings stored in flash: read protection (to stop copying), write protection, hardware or software watchdog.'],
  sramMem: ['SRAM', '0x2000_0000 to 0x2000_4FFF (20 KB)', 'Global variables at the bottom (.data, .bss), the heap growing up, the stack growing down from 0x2000_5000.'],
  sramBB: ['SRAM bit-band alias', '0x2200_0000', 'Each bit of the first 1 MB of SRAM has its own word here: 32 times the address space, but no extra memory; the bus turns a word access into a single-bit read-modify-write.'],
  apb1: ['APB1 peripherals', '0x4000_0000 to 0x4000_7FFF', 'The slower bus (up to 36 MHz).'],
  apb2: ['APB2 peripherals', '0x4001_0000 to 0x4001_3FFF', 'The faster bus (up to 72 MHz). GPIOC is at 0x4001_1000.'],
  ahb: ['AHB peripherals', '0x4002_0000 and above', 'DMA, the clock controller RCC (0x4002_1000), the flash interface (0x4002_2000), CRC.'],
  perBB: ['Peripheral bit-band alias', '0x4200_0000', 'One word for every bit of the first 1 MB of peripherals.'],
  systick: ['SysTick', '0xE000_E010', 'A 24-bit timer inside the core, used for a 1 ms tick by almost every program and operating system.'],
  nvicRegs: ['NVIC registers', '0xE000_E100', 'Enable, disable, pend and prioritise each interrupt.'],
  scb: ['System control block', '0xE000_ED00', 'CPU identity, the vector table offset (VTOR), fault status, sleep control, reset request.'],
};

export const MEMINFO = {
  levelInfo(level) {
    if (level !== 'memories') return null;
    return {
      title: 'Memory map', subtitle: '4 GB of addresses: flash, SRAM, peripherals, core', badge: 'Standard',
      what: 'One 32-bit address space for everything. A register is just an address: GPIOC\'s set/reset register lives at 0x4001_1010, SysTick at 0xE000_E010. The same LDR and STR instructions reach memory and hardware alike ("memory-mapped I/O").',
      why: 'ARM fixed the layout of the eight regions for every Cortex-M chip, so tools, compilers and operating systems work across makers. ST fills it in: where flash, SRAM and each peripheral sit.',
      deeper: [
        'Compare your Uno: the AVR has separate address spaces for flash (program), data and I/O, reached by different instructions (LPM, LD, IN/OUT). Here, one space and one set of instructions.',
        'Most of the 4 GB is empty: 64 KB of flash and 20 KB of SRAM occupy less than 0.002 % of it.',
        'Press "Where is GPIOC_BSRR?" to take an address apart.',
      ],
      facts: [['Flash', '0x0800_0000'], ['System memory', '0x1FFF_F000'], ['SRAM', '0x2000_0000'], ['Peripherals', '0x4000_0000'], ['GPIOC', '0x4001_1000'], ['RCC', '0x4002_1000'], ['Core peripherals', '0xE000_E000']],
      hint: 'Double-click APB2 or AHB to open the peripherals.',
      actions: [['boot', '⏻ Boot modes (BOOT0/BOOT1)'], ['bitband', '◉ Bit-banding'], ['stack', '⇣ The stack'], ['find', '⌕ Where is GPIOC_BSRR?']],
      space: 'Flight software often locks its memory map down: a memory protection unit (absent on the F103, present on many newer Cortex-M parts) can stop a faulty task from writing outside its own region. On the F103, the option bytes can at least write-protect flash pages so that a radiation-induced runaway cannot erase the program.',
      noScale: true,
    };
  },
  PARTS: {
    region: (s, i) => { const r = REGIONS[i]; return { title: `Region ${i}: ${r[1]}`, subtitle: `${r[0]}, 512 MB`, badge: 'Standard', what: r[2], why: i >= 3 && i <= 6 ? 'ARM reserves these regions for memory and devices outside the chip; the F103 in 48 pins has no external memory bus, so they are empty.' : 'One of the regions ARM defines for every Cortex-M3.' }; },
    mrow: (s, id) => { const r = ROWS[id]; return { title: r[0], subtitle: r[1], badge: 'Standard', what: r[2], why: 'Fixed addresses mean that C code like GPIOC->BSRR = 1 << 13 compiles to a plain store to a constant address.' }; },
  },
};
