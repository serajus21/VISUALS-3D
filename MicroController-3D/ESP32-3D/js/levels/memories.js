// Level 5: the ESP32's memories as one address map. Two rows: what the data bus sees (0x3F…) and what the
// instruction bus sees (0x40…); SRAM1 and the flash appear in both. Beside it, the 4 MB flash chip as laid out
// by the Arduino core's default partition table. Address ranges: Standard (ESP32 datasheet, memory map).
// Partition table: Typical (arduino-esp32 default.csv). Block widths are not to scale.
import * as THREE from 'three';
import { makePart } from './common.js';
import { block, tube, Swarm } from './kit.js';
import { liveBox } from './core.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

const DATA = [
  { id: 'dflash', t: 'Flash (data)', s: '0x3F40_0000 · 4 MB via cache', w: 5.0, c: '#8a5fb0' },
  { id: 'psram', t: 'PSRAM', s: '0x3F80_0000 · none on WROOM', w: 3.6, c: '#3f3f46' },
  { id: 'per', t: 'Peripherals', s: '0x3FF0_0000 · registers', w: 4.2, c: '#6b7f99' },
  { id: 'rtcfd', t: 'RTC FAST', s: '0x3FF8_0000 · 8 KB', w: 2.6, c: '#4e8a5a' },
  { id: 'rom1', t: 'ROM1', s: '0x3FF9_0000 · 64 KB', w: 2.6, c: '#4f7cac' },
  { id: 'sram2', t: 'SRAM2', s: '0x3FFA_E000 · 200 KB', w: 4.4, c: '#3b9a8f' },
  { id: 'sram1d', t: 'SRAM1', s: '0x3FFE_0000 · 128 KB', w: 3.8, c: '#2f8a7f' },
];
const INSTR = [
  { id: 'rom0', t: 'ROM0', s: '0x4000_0000 · 384 KB', w: 4.4, c: '#4f7cac' },
  { id: 'sram0', t: 'SRAM0', s: '0x4007_0000 · 192 KB', w: 4.2, c: '#3b9a8f' },
  { id: 'sram1i', t: 'SRAM1', s: '0x400A_0000 · same cells', w: 3.8, c: '#2f8a7f' },
  { id: 'rtcfi', t: 'RTC FAST', s: '0x400C_0000 · same 8 KB', w: 2.6, c: '#4e8a5a' },
  { id: 'iflash', t: 'Flash (code)', s: '0x400C_2000 … via cache', w: 5.6, c: '#8a5fb0' },
  { id: 'rtcs', t: 'RTC SLOW', s: '0x5000_0000 · 8 KB', w: 2.6, c: '#4e8a5a' },
];
// The flash chip, bottom to top: [name, offset, size KB, colour] (Typical: arduino-esp32 default partition table)
const FLASH = [
  ['(unused)', '0x0000', 4, '#27272a'], ['bootloader', '0x1000', 28, '#b45309'], ['partition table', '0x8000', 4, '#a16207'],
  ['nvs', '0x9000', 20, '#475569'], ['otadata', '0xE000', 8, '#52525b'], ['app0 (your program)', '0x10000', 1280, '#7c3aed'],
  ['app1 (OTA update)', '0x150000', 1280, '#5b21b6'], ['spiffs / LittleFS', '0x290000', 1472, '#0e7490'],
];

export function buildMemories(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.memUI || (state.memUI = { a: '', k: 0 });
  const tops = {}, pos = {};
  const rowAt = (list, z) => {
    const total = list.reduce((a, b) => a + b.w + 0.5, -0.5);
    let x = -total / 2 - 3.5;
    for (const b of list) {
      const m = block(b.w, 0.8, 4.2, b.c, b.t, b.s, { ppm: 70 });
      m.position.set(x + b.w / 2, 0.4, z); pos[b.id] = m.position.clone(); tops[b.id] = m.userData.topMat;
      add(m, { id: b.id, info: 'mblk', extra: b.id, name: b.t, label: false, explode: V(0, 1.2, z < 0 ? -1.5 : 1.5) });
      x += b.w + 0.5;
    }
  };
  rowAt(DATA, -4.5); rowAt(INSTR, 4.5);
  const lblD = block(9, 0.05, 1.2, '#0b1220', 'DATA BUS · loads and stores', '', { ppm: 60 }); lblD.position.set(-8, 0.03, -7.6); group.add(lblD);
  const lblI = block(9, 0.05, 1.2, '#0b1220', 'INSTRUCTION BUS · fetches', '', { ppm: 60 }); lblI.position.set(-8, 0.03, 7.6); group.add(lblI);
  // links: the same SRAM1 and RTC FAST cells seen twice; both flash windows through the MMU
  const links = new THREE.Group();
  links.add(tube([pos.sram1d.clone().setY(0.9), pos.sram1i.clone().setY(0.9)], 0.1, 0x5eead4, 0x0f3f3a));
  links.add(tube([pos.rtcfd.clone().setY(0.9), pos.rtcfi.clone().setY(0.9)], 0.1, 0x86efac, 0x0f3f1a));
  add(links, { id: 'links', info: 'mlinks', name: 'Same cells, two addresses', labelAnchor: pos.sram1d.clone().lerp(pos.sram1i, 0.5).setY(0.9) });

  // the MMU + cache and the flash chip
  const mmu = liveBox(4.2, 0.8, 3.2, '#4c1d95', { ppu: 70 });
  mmu.position.set(15.5, 0.4, 0);
  add(mmu, { id: 'mmu', info: 'mmmu', name: 'Cache + MMU' });
  const fl = new THREE.Group();
  const flTops = []; const FZ0 = -8.6; let fz = FZ0;
  for (const [n, off, kb, c] of FLASH) {
    const d = 1.1 + Math.log2(kb) * 0.24;
    const b = block(9.5, 0.6 + Math.log2(kb) * 0.08, d, c, `${off}  ${n}`, kb >= 1024 ? `${(kb / 1024).toFixed(2)} MB` : `${kb} KB`, { ppm: 60 });
    b.position.set(24, 0.3, fz + d / 2); fl.add(b); flTops.push(b.userData.topMat); fz += d + 0.12;
  }
  const flLbl = block(9.5, 0.05, 1.1, '#0b1220', 'FLASH CHIP · 4 MB', 'depth ∝ log(size)', { ppm: 60 }); flLbl.position.set(24, 0.03, FZ0 - 1.0); fl.add(flLbl);
  add(fl, { id: 'flashchip', info: 'mflashmap', name: '4 MB flash: partitions', labelAnchor: V(24, 1, FZ0), explode: V(3, 0, 0) });
  links.add(tube([pos.dflash.clone().setY(0.9), V(-10, 1.6, 0), V(13.3, 1.2, -0.6)], 0.1, 0xc4b5fd, 0x2e1065));
  links.add(tube([pos.iflash.clone().setY(0.9), V(13.3, 1.2, 0.6)], 0.1, 0xc4b5fd, 0x2e1065));
  links.add(tube([V(17.6, 0.8, 0), V(19.25, 0.8, 0)], 0.16, 0xfacc15, 0x3a2a00));

  // ---------- Acts ----------
  const sw = new Swarm(group, 0xffffff, 10, 0.35);
  const ACTS = {
    boot: [
      ['ROM0', 'Power on. Both cores reset; PRO_CPU starts at the reset vector in ROM0 (0x4000_0400). APP_CPU is held until told to start. The ROM reads the strapping pins: GPIO0 high means "boot from flash". It prints rst:0x1 (POWERON_RESET),boot:0x13 (SPI_FAST_FLASH_BOOT) at 115,200 baud.', ['rom0'], null],
      ['bootloader', 'The ROM reads the second-stage bootloader from flash offset 0x1000 into SRAM and jumps to it. The ROM cannot change: this small loader in flash, which can, decides everything else.', ['rom0', 'sram0'], 1],
      ['partitions', 'The bootloader reads the partition table at 0x8000: a list of named areas (nvs for settings, otadata, app0, app1, spiffs). otadata says which app to start: app0 the first time, app1 after an over-the-air update.', ['sram0'], 2],
      ['app', 'It loads the app image at 0x10000. Segments marked for RAM (.iram0.text, .dram0.data) are copied into SRAM0 and SRAM2. Everything else, most of your code (.flash.text) and constants (.flash.rodata), is NOT copied: the MMU maps those flash pages straight into the 0x400D… and 0x3F40… windows.', ['sram0', 'sram2', 'iflash', 'dflash', 'mmu'], 5],
      ['run', 'The bootloader jumps to the app. ESP-IDF starts FreeRTOS, releases APP_CPU, and creates loopTask, which calls your setup() and then loop() forever. Total time from reset: a few hundred milliseconds, most of it the loading.', ['iflash', 'sram1d', 'sram2'], 5],
    ],
    cache: [
      ['fetch', 'APP_CPU wants the next instruction of loop(), at 0x400D_2A40: in the flash code window. It asks its instruction cache.', ['iflash'], null],
      ['miss', 'Cache miss: those bytes are not in the cache. The MMU splits the address: the top part (the 64 KB page number) is looked up in a table that says which 64 KB page of the flash chip it maps to; the low 16 bits are the offset inside the page.', ['iflash', 'mmu'], null],
      ['spi', 'The cache controller reads a whole cache line (32 bytes) from that flash address over quad SPI: a few hundred nanoseconds, against a few nanoseconds for a hit. The core waits.', ['mmu'], 5],
      ['hit', 'The line is in the cache now; the next instructions in it are hits, one per cycle. Loops that fit in the cache run at full speed; code that jumps around large areas of flash keeps missing. Code that must never wait (interrupt handlers marked IRAM_ATTR) lives in SRAM0 instead.', ['iflash', 'sram0'], null],
    ],
  };
  function apply(ui) {
    for (const k of Object.keys(tops)) tops[k].emissive.setHex(0);
    flTops.forEach((m) => m.emissive.setHex(0)); sw.stop();
    mmu.userData.text(['Cache + MMU', '64 KB pages · 32 B lines']);
    const list = ACTS[S.a]; if (!list) { ui?.caption(0); return; }
    const [, text, lit, fi] = list[S.k];
    lit.forEach((id) => { if (tops[id]) tops[id].emissive.setHex(0x333333); if (id === 'mmu') mmu.userData.text(['Cache + MMU', S.a === 'cache' ? 'page 0x0D → flash page 0x02' : 'mapping app pages']); });
    if (fi != null) { flTops[fi].emissive.setHex(0x444444); sw.start([V(24, 2, 0), V(18, 2, 0), pos[lit[0] === 'mmu' ? 'iflash' : lit.find((l) => pos[l]) || 'sram0'].clone().setY(1.6)], 2, true); }
    ui?.caption(S.k + 1, list.length, text, 'Standard');
  }
  const act = (id, ui) => {
    if (id === 'iram') { S.a = ''; apply(ui); ['sram0', 'iflash'].forEach((k) => tops[k].emissive.setHex(0x333333)); ui.caption(1, -1, 'IRAM_ATTR. While the flash is being written (saving settings, an OTA update), the cache is switched off and nothing in the flash windows can run. An interrupt that arrives then must find its handler in SRAM0. Mark it: void IRAM_ATTR onTimer() { … }. Forget it, and the chip crashes with "Cache disabled but cached memory region accessed".', 'Standard'); return; }
    if (S.a !== id) { S.a = id; S.k = 0; } else { S.k++; if (S.k >= ACTS[id].length) { S.a = ''; S.k = 0; } }
    apply(ui);
  };
  const update = (dt, viewer) => { const m = sw.update(dt); if (m) viewer.invalidate(); return m; };
  const init = (ui) => apply(ui);
  return { key: 'memories', group, parts, frameScale: 0.84, viewDir: V(0, 1, 0.55), initialExplode: 0, update, act, init, stop: () => sw.stop() };
}

export const MEMINFO = {
  levelInfo(level) {
    if (level !== 'memories') return null;
    return {
      title: 'Memories and the address map', subtitle: 'ROM 448 KB · SRAM 520 KB · RTC 16 KB · flash 4 MB outside · widths not to scale', badge: 'Standard', noScale: true,
      what: 'Every memory and every peripheral register has an address in one 32-bit space. The ESP32 places them twice over: addresses starting 0x3F… are reached by the data bus (loads and stores), 0x40… by the instruction bus (fetches). Some memories appear in both rows: the same cells at two addresses.',
      why: 'Separate buses let a core fetch an instruction and load data in the same cycle (the Harvard idea of your AVR), while still letting one SRAM hold either code or data. The flash, outside the chip, is reached through a cache and an MMU, so a 4 MB program can run on a chip with 520 KB of RAM.',
      deeper: [
        'Press "Boot" (5 steps) to see what happens between reset and setup(), and "Cache miss" (4 steps) to see how code runs from flash.',
        'Your Uno has 32 KB flash, 2 KB SRAM and 1 KB EEPROM, all inside the chip. The ESP32 has no EEPROM: the Preferences library stores settings in the "nvs" partition of the flash.',
        'Look at the end of an Arduino compile: "Sketch uses 260,000 bytes (19%) of program storage space. Maximum is 1,310,720 bytes": that maximum is the app0 partition, 1.25 MB, not the whole 4 MB.',
      ],
      facts: [['ROM', '448 KB (ROM0 384 + ROM1 64)'], ['SRAM', '520 KB (SRAM0 192 + SRAM1 128 + SRAM2 200)'], ['RTC FAST · SLOW', '8 KB · 8 KB (kept in deep sleep)'], ['External flash', 'up to 16 MB mapped, 4 MB here'], ['MMU page', '64 KB'], ['App partition (Arduino default)', '1.25 MB × 2 (for OTA)']],
      actions: [['boot', '⏻ Boot: from reset to setup() (5 steps)'], ['cache', '⇣ Cache miss: running from flash (4 steps)'], ['iram', '⚑ Why IRAM_ATTR']],
      space: 'Flight software is often copied completely into RAM at boot and run from there, with the flash checked by CRC and kept as a read-only "golden image". Some missions keep two flash chips and a small rad-hard boot ROM that picks the good one. The ESP32\'s two app partitions (for OTA updates) are a small version of the same idea.',
    };
  },
  PARTS: {
    mblk: (s, id) => {
      const T = {
        dflash: ['Flash, data window', '0x3F40_0000–0x3F7F_FFFF', 'Constants (strings, tables, const arrays) read from the flash chip through the cache.', 'So large constant data need not fill the SRAM.'],
        psram: ['External RAM window', '0x3F80_0000–0x3FBF_FFFF', 'Where 4 or 8 MB of PSRAM would appear on a WROVER module. On your WROOM-32 nothing is connected here.', 'For cameras, displays and audio, which need more than 520 KB.'],
        per: ['Peripheral registers', '0x3FF0_0000 onward', 'Every peripheral\'s control registers: GPIO at 0x3FF4_4000, UART0 at 0x3FF4_0000, and so on. Writing here does not store anything: it changes hardware.', 'This is how C code talks to hardware: through pointers to these addresses.'],
        rtcfd: ['RTC FAST memory (data view)', '8 KB · 0x3FF8_0000', 'Small SRAM in the always-on RTC domain.', 'Survives deep sleep: RTC_DATA_ATTR variables live in RTC memory.'],
        rom1: ['ROM1', '64 KB · 0x3FF9_0000', 'Read-only data for the ROM\'s code.', 'Part of the 448 KB of mask ROM.'],
        sram2: ['SRAM2', '200 KB · 0x3FFA_E000', 'Data only: global variables, the heap, task stacks, Wi-Fi buffers.', 'Most of your RAM.'],
        sram1d: ['SRAM1 (data view)', '128 KB · 0x3FFE_0000', 'The same 128 KB of cells as at 0x400A_0000, here seen by the data bus.', 'Flexible: ESP-IDF uses it for data.'],
        rom0: ['ROM0', '384 KB · 0x4000_0000', 'The first-stage bootloader (reset vector 0x4000_0400), the UART download protocol, and functions such as printf and parts of the Wi-Fi stack.', 'Fixed forever: a bad flash can always be rewritten over UART.'],
        sram0: ['SRAM0', '192 KB · 0x4007_0000', 'Code that must be fast or always available: interrupt handlers (IRAM_ATTR), parts of FreeRTOS and the Wi-Fi driver. 64 KB of it can be the cores\' cache for flash.', 'Instruction RAM: runs without the cache.'],
        sram1i: ['SRAM1 (instruction view)', '128 KB · 0x400A_0000', 'The same cells as SRAM1 at 0x3FFE_0000, word order reversed.', 'Two views of one memory.'],
        rtcfi: ['RTC FAST (instruction view)', '8 KB · 0x400C_0000', 'The same RTC fast memory, for code that runs straight after waking from deep sleep (the "wake stub").', 'Can start before the flash is ready.'],
        iflash: ['Flash, code window', 'from 0x400C_2000', 'Your program\'s code (.flash.text), fetched through the instruction cache. Arduino code usually starts at 0x400D_xxxx.', 'Lets a 1.25 MB program run with 520 KB of RAM.'],
        rtcs: ['RTC SLOW memory', '8 KB · 0x5000_0000', 'Program and data memory of the ULP coprocessor; also kept in deep sleep.', 'The ULP can keep measuring while the main cores sleep.'],
      }[id];
      return { title: T[0], subtitle: T[1], badge: 'Standard', what: T[2], why: T[3] };
    },
    mlinks: () => ({ title: 'Same cells, two addresses', subtitle: 'aliasing', badge: 'Standard', what: 'SRAM1 and RTC FAST memory are wired to both buses: the same bytes can be read as data at one address or fetched as code at another.', why: 'One physical memory, used for whatever the program needs.' }),
    mmmu: () => ({ title: 'Cache and MMU', subtitle: 'flash pages mapped into the address space', badge: 'Standard', what: 'A table of 64 KB pages that says which piece of the flash chip appears at which address, and a cache that keeps recently used lines inside the chip.', why: 'Execute in place: the program does not need to be copied to RAM first. The price: a cache miss costs hundreds of nanoseconds.' }),
    mflashmap: () => ({ title: 'The 4 MB flash, partitioned', subtitle: 'Arduino default partition table', badge: 'Typical', what: 'Offset 0x1000 bootloader, 0x8000 partition table, 0x9000 nvs (Preferences), 0xE000 otadata, 0x10000 app0, 0x150000 app1, 0x290000 a file system. Heights here are on a log scale.', why: 'Two app slots allow a safe over-the-air update: the new program goes into the slot not running, and otadata switches only when it is complete.', deeper: ['In the Arduino IDE, Tools > Partition Scheme changes this table: for example "Huge APP" gives a single 3 MB app slot and no OTA.', 'Exact sizes depend on the arduino-esp32 version.'] }),
  },
};
