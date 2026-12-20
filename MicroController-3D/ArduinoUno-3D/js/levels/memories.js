// Level 3b: the three memories of the ATmega328P and their address maps, laid out as three "towers"
// (address grows away from you), plus the four fuse and lock bytes that the Uno ships with.
// Address boundaries, sizes and fuse values are Standard (datasheet, Arduino boards.txt); the contents of
// .data, .bss, heap and stack in the acts are an Illustrative example sketch. Lengths are not to scale.
import * as THREE from 'three';
import { makePart } from './common.js';
import { block } from './kit.js';
import { liveBox } from './core.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const h4 = (v) => '0x' + (v & 0xffff).toString(16).toUpperCase().padStart(4, '0');
const h2 = (v) => '0x' + (v & 0xff).toString(16).toUpperCase().padStart(2, '0');

// Fuse and lock bytes of the Uno (Standard: Arduino AVR core boards.txt, uno.bootloader.*). 0 = programmed.
const FUSES = [
  { id: 'lfuse', name: 'Low fuse', v: 0xff, bits: ['CKDIV8', 'CKOUT', 'SUT1', 'SUT0', 'CKSEL3', 'CKSEL2', 'CKSEL1', 'CKSEL0'],
    say: 'All bits 1 (unprogrammed). CKSEL = 1111: clock from an external crystal or resonator, 8 to 16 MHz, full swing. SUT = 11: the longest start-up delay, for a slowly rising supply. CKDIV8 = 1: do not divide the clock by 8 (a fresh chip from the factory has it programmed and runs at 1 MHz from its internal oscillator).' },
  { id: 'hfuse', name: 'High fuse', v: 0xde, bits: ['RSTDISBL', 'DWEN', 'SPIEN', 'WDTON', 'EESAVE', 'BOOTSZ1', 'BOOTSZ0', 'BOOTRST'],
    say: '0xDE = 1101 1110. SPIEN = 0: programming over the ICSP header stays enabled. BOOTSZ = 11: the smallest boot section, 256 words = 512 bytes, from word 0x3F00. BOOTRST = 0: after a reset the chip starts in that boot section (Optiboot), not at address 0. RSTDISBL = 1: the reset leg stays a reset leg.' },
  { id: 'efuse', name: 'Extended fuse', v: 0xfd, bits: ['–', '–', '–', '–', '–', 'BODLEVEL2', 'BODLEVEL1', 'BODLEVEL0'],
    say: 'BODLEVEL = 101: the brown-out detector holds the chip in reset whenever the supply falls below about 2.7 V, so that a dying battery cannot make it execute garbage or corrupt the EEPROM. The five upper bits do not exist.' },
  { id: 'lock', name: 'Lock bits', v: 0x0f, bits: ['–', '–', 'BLB12', 'BLB11', 'BLB02', 'BLB01', 'LB2', 'LB1'],
    say: 'Written after the bootloader is burnt. BLB1x = 00: the boot section is protected; the sketch can neither overwrite Optiboot with SPM nor read it with LPM. BLB0x = 11 and LB = 11: the application section and the chip as a whole stay open, so the bootloader can rewrite your sketch and a programmer can read it.' },
];

// Data-space example for the acts (Illustrative sketch with Serial and a String).
const DATA0 = 0x0100, BSS0 = 0x0180, HEAP0 = 0x0300, TOP = 0x08ff;
const STACK = [null,
  ['Start-up', 'Before setup() runs, the start-up code copies the initial values of global variables (.data) from flash into SRAM at 0x0100, and fills the zero-initialised globals (.bss) with zeros. SP = 0x08FF, the last SRAM byte. Everything between the end of .bss and SP is free.', { sp: 0x08fd, brk: HEAP0 }],
  ['Function calls', 'setup() calls functions; each call pushes a 2-byte return address, saved registers and room for local variables. SP moves down: the stack grows towards lower addresses.', { sp: 0x08b0, brk: HEAP0 }],
  ['The heap', 'A String or a malloc() takes memory from the heap, which starts just after .bss and grows upwards. avr-libc remembers its end in the variable __brkval. Freed blocks can leave holes ("fragmentation").', { sp: 0x08b0, brk: 0x0520 }],
  ['Deeper', 'A recursive function, or a large local array (char buf[600]), pushes the stack far down. Nothing checks the distance: the AVR has no memory protection.', { sp: 0x0560, brk: 0x0520 }],
  ['Collision', 'The stack has grown into the heap. A push now overwrites heap data, or a heap write overwrites a return address; on the next RET the core jumps to a garbage address. The symptom is a sketch that resets or behaves strangely, never a clear error. The compiler\'s "Global variables use N bytes" counts only .data and .bss; the stack and heap are your responsibility.', { sp: 0x04e0, brk: 0x0520 }],
];

const BOOT = [null,
  ['Reset', 'A reset: power-on, or the 16U2 pulling DTR low through the 100 nF capacitor when an upload begins. Because the BOOTRST fuse is programmed, the reset vector is not 0x0000 but the start of the boot section: word 0x3F00, byte 0x7E00. PC = 0x3F00.', { pc: 0x3f00, seg: 'boot' }],
  ['Why did I wake?', 'Optiboot reads MCUSR, the register that records the cause of the last reset. If the reset came from the reset leg (EXTRF), someone may be uploading: it stays. After a power-on, brown-out or watchdog reset it jumps straight to the sketch, so a powered-up Uno starts at once.', { pc: 0x3f02, seg: 'boot', mcusr: 0x02 }],
  ['Listening', 'Optiboot sets the USART to 115200 baud (the Uno\'s upload speed in boards.txt), starts the watchdog with a time-out of about one second, and waits for STK500 commands from avrdude, sent by the 16U2. If nothing arrives in time, the watchdog resets the chip.', { pc: 0x3f40, seg: 'boot', mcusr: 0x02 }],
  ['Writing pages', 'For an upload, each 128-byte page arrives over the serial line. Optiboot fills the page buffer with SPM, erases the page, writes it, and re-enables reading: each page takes about 4 ms. A 32,256-byte sketch is 252 pages. It can never write itself: the lock bits forbid it.', { pc: 0x3f80, seg: 'text', mcusr: 0x02 }],
  ['Into the sketch', 'At the end (or after a watchdog time-out) Optiboot jumps to address 0x0000: the reset vector of your sketch, a JMP to the start-up code, which sets SP, copies .data, clears .bss, calls main(), which calls init(), setup() and then loop() for ever.', { pc: 0x0000, seg: 'vec', mcusr: 0x00 }],
];

const EEP = [null,
  ['Wait until idle', 'A program first waits until EECR bit EEPE is 0: a previous write may still be in progress.', { eear: 0x0000, eedr: 0x00, eecr: 0x00 }],
  ['Address and data', 'Write the address (0 to 1023) into EEAR (data addresses 0x41 and 0x42) and the byte into EEDR (0x40). The EEPROM has its own address space: no instruction reaches it directly.', { eear: 0x0010, eedr: 0x2a, eecr: 0x00 }],
  ['The safety catch', 'Write 1 to EEMPE (master write enable). The hardware clears it again by itself after 4 clock cycles. This two-key sequence makes an accidental write by a runaway program unlikely.', { eear: 0x0010, eedr: 0x2a, eecr: 0x04 }],
  ['Write', 'Within those 4 cycles, write 1 to EEPE. The erase-and-write now runs on its own: 26,368 cycles of the internal calibrated oscillator, about 3.3 ms. That is 52,000 instructions of waiting at 16 MHz. (avr-libc disables interrupts around the two writes so the 4-cycle window cannot be missed.)', { eear: 0x0010, eedr: 0x2a, eecr: 0x02 }],
  ['Done', 'EEPE returns to 0. Byte 0x010 now holds 0x2A, and will still hold it after the power is removed. Each byte survives about 100,000 such writes (Standard: datasheet endurance), so never write to EEPROM on every pass of loop().', { eear: 0x0010, eedr: 0x2a, eecr: 0x00, done: true }],
];

export function buildMemories(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.memUI || (state.memUI = {});
  S.mode = null; S.i = 0;
  let ui = null;

  const base = block(66, 0.2, 34, '#0f1828', '', ''); base.position.set(5, -0.1, 0); group.add(base);
  const Z0 = 13; // address 0 of each tower; higher addresses towards -z (up the screen)
  const segs = {};
  // A labelled segment of a tower: from display position a to b (0 = address 0).
  function seg(id, x, w, a, b, color, lines, name, i, opts = {}) {
    const len = b - a, h = opts.h || 0.7;
    const m = liveBox(w, h, len, color, { ppu: opts.ppu || 48 });
    m.position.set(x, h / 2, Z0 - (a + len / 2));
    m.userData.text(lines, opts.ink);
    segs[id] = m;
    add(m, { id, info: 'mpart', extra: id, name, drill: opts.drill, label: opts.label, labelMinExplode: opts.minEx ?? 0.35, labelAnchor: V(w / 2, h / 2, 0), explode: V(0, 0.25 * i, -0.55 * i) });
    return m;
  }
  const header = (x, w, lines, color) => { const m = liveBox(w, 0.4, 2.6, color, { ppu: 52 }); m.position.set(x, 0.2, Z0 - 28.2); m.userData.text(lines); group.add(m); return m; };

  // ---------- Program space: flash, 32 KB = 16 K words ----------
  const FX = -18, FW = 9;
  header(FX, FW, ['PROGRAM SPACE', 'FLASH · 32 KB'], '#1e3a5f');
  seg('vec', FX, FW, 0, 2.2, '#3b5b8a', ['0x0000–0x0067', 'Interrupt vectors'], 'Interrupt vector table', 0);
  seg('text', FX, FW, 2.2, 6.6, '#2f6aa8', ['0x0068 …', 'Your sketch (.text)'], 'Your program (.text)', 1);
  seg('dinit', FX, FW, 6.6, 7.8, '#5b7fae', ['.data initial values'], 'Initial values of .data', 2, { ppu: 60 });
  const free = seg('ffree', FX, FW, 7.8, 23.4, '#16263d', ['… up to 0x7DFF', 'Free flash'], 'Unused flash (pages)', 3);
  free.userData.draw((x, W, H) => {
    x.strokeStyle = 'rgba(147,197,253,.18)'; x.lineWidth = 1;
    for (let i = 1; i < 64; i++) { const y = H * i / 64; x.beginPath(); x.moveTo(6, y); x.lineTo(W - 6, y); x.stroke(); }
    x.fillStyle = '#93c5fd'; x.textAlign = 'center'; x.font = `bold ${W * 0.07}px DejaVu Sans, sans-serif`; x.fillText('Free flash', W / 2, H * 0.45);
    x.font = `${W * 0.05}px DejaVu Sans Mono, monospace`; x.fillStyle = 'rgba(219,234,254,.8)'; x.fillText('… up to 0x7DFF', W / 2, H * 0.52);
    x.fillText('lines = 128-byte pages (drawn 1 in 4)', W / 2, H * 0.58);
  });
  seg('boot', FX, FW, 23.4, 26.6, '#7c3aed', ['0x7E00–0x7FFF · 512 B', 'Optiboot'], 'Boot section: Optiboot', 4);

  // ---------- Data space: 0x0000–0x08FF ----------
  const DX = 0, DW = 9;
  header(DX, DW, ['DATA SPACE', 'REGISTERS · I/O · SRAM 2 KB'], '#134e4a');
  seg('dregs', DX, DW, 0, 1.6, '#334155', ['0x0000–0x001F', 'r0–r31'], 'Registers in data space', 0, { drill: 'core' });
  seg('dio', DX, DW, 1.6, 3.2, '#3f4f6b', ['0x0020–0x005F', '64 I/O registers'], 'I/O registers', 1);
  seg('dext', DX, DW, 3.2, 5.2, '#4a5a78', ['0x0060–0x00FF', '160 extended I/O'], 'Extended I/O registers', 2);
  // SRAM 0x0100–0x08FF drawn linearly from 5.2 to 26.6
  const SR0 = 5.2, SRL = 21.4, za = (addr) => SR0 + (addr - DATA0) / 2048 * SRL;
  seg('ddata', DX, DW, za(DATA0), za(BSS0), '#0f766e', ['.data'], '.data: initialised globals', 3, { ppu: 60 });
  seg('dbss', DX, DW, za(BSS0), za(HEAP0), '#0d9488', ['.bss', 'zeroed globals'], '.bss: zeroed globals', 4);
  // heap, free and stack change size: plain boxes scaled along z, inside fixed groups (so explode still works)
  const dyn = (id, color, name, i, anchorZ) => {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.55, transparent: true, opacity: 0.95 });
    const m = new THREE.Mesh(new THREE.BoxGeometry(DW, 0.7, 1), mat); g.add(m); g.userData.box = m;
    add(g, { id, info: 'mpart', extra: id, name, labelMinExplode: 0, labelAnchor: V(DW / 2, 0.35, anchorZ), explode: V(0, 0.25 * i, -0.55 * i) });
    return g;
  };
  const heapG = dyn('heap', 0x65a30d, 'Heap ↑', 5, Z0 - za(HEAP0) - 0.6);
  const freeG = dyn('dfree', 0x1e293b, 'Free SRAM', 6, Z0 - za(0x0600));
  const stackG = dyn('stack', 0x0891b2, 'Stack ↓ (from 0x08FF)', 7, Z0 - za(TOP) + 0.6);
  const clashMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x7f1d1d, transparent: true, opacity: 0.9, depthTest: false });
  const clash = new THREE.Mesh(new THREE.BoxGeometry(DW + 0.6, 0.9, 1), clashMat); clash.renderOrder = 5; clash.visible = false; group.add(clash);
  function placeDyn(sp, brk) {
    const setBox = (g, a, b, i) => {
      const len = Math.max(0.02, za(b) - za(a));
      g.userData.box.scale.z = len;
      g.userData.box.position.set(DX, 0.35, Z0 - (za(a) + len / 2));
      g.userData.box.visible = b > a;
    };
    setBox(heapG, HEAP0, brk); setBox(freeG, brk, Math.max(brk, sp + 1)); setBox(stackG, sp + 1, TOP + 1);
    clash.visible = sp + 1 < brk;
    if (clash.visible) { const a = sp + 1, b = brk, len = za(b) - za(a); clash.scale.z = len; clash.position.set(DX, 0.45, Z0 - (za(a) + len / 2)); }
  }
  placeDyn(0x08fd, HEAP0);

  // ---------- EEPROM: its own 1 KB address space ----------
  const EX = 15, EW = 7;
  header(EX, EW, ['EEPROM SPACE', '1 KB · via EEAR/EEDR/EECR'], '#4c1d95');
  const eep = seg('eeprom', EX, EW, 0, 13, '#5b21b6', ['0x000–0x3FF', 'EEPROM 1 KB'], 'EEPROM (1,024 bytes)', 0);
  const drawEep = (hot) => eep.userData.draw((x, W, H) => {
    x.strokeStyle = 'rgba(221,214,254,.16)'; x.lineWidth = 1;
    for (let i = 1; i < 32; i++) { const y = H * i / 32; x.beginPath(); x.moveTo(6, y); x.lineTo(W - 6, y); x.stroke(); }
    if (hot) { const y = H - H * (0x10 / 1024) - H / 32; x.fillStyle = hot === 2 ? '#a3e635' : '#f59e0b'; x.fillRect(8, y, W - 16, H / 32); x.fillStyle = '#fff'; x.font = `bold ${W * 0.07}px DejaVu Sans Mono`; x.textAlign = 'left'; x.fillText(`0x010 = ${hot === 2 ? '0x2A' : '…'}`, 14, y - 8); }
    x.fillStyle = '#ede9fe'; x.textAlign = 'center'; x.font = `bold ${W * 0.09}px DejaVu Sans, sans-serif`; x.fillText('EEPROM 1 KB', W / 2, H * 0.45);
    x.font = `${W * 0.065}px DejaVu Sans Mono, monospace`; x.fillText('0x000–0x3FF', W / 2, H * 0.53); x.fillText('byte-erasable', W / 2, H * 0.6);
  });
  drawEep(0);

  // ---------- Fuse and lock bytes ----------
  header(28.5, 9, ['FUSES', 'set by a programmer · 0 = programmed'], '#78350f');
  const fuseBoxes = {};
  FUSES.forEach((f, k) => {
    const z = Z0 - 4.5 - (3 - k) * 5.6, FXX = 28.5;
    const lab = liveBox(8.6, 0.5, 1.4, '#0f1828', { ppu: 70 }); lab.position.set(FXX, 0.25, z - 1.4); lab.userData.text([`${f.name} = ${h2(f.v)}`], '#e2e8f0'); group.add(lab);
    const g = new THREE.Group();
    for (let b = 0; b < 8; b++) {
      const on = (f.v >> (7 - b)) & 1;
      const m = liveBox(1.0, 0.5, 2.0, '#273449', { ppu: 120 }); m.position.set(FXX - 3.85 + b * 1.1, 0.25, z + 0.6);
      m.userData.draw((x, W, H) => { x.fillStyle = on ? '#334155' : '#b45309'; x.fillRect(0, 0, W, H); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `bold ${H * 0.36}px DejaVu Sans Mono`; x.fillText(String(on), W / 2, H * 0.7); x.font = `${Math.min(H * 0.17, W * 1.5 / Math.max(3, f.bits[b].length))}px DejaVu Sans`; x.fillText(f.bits[b], W / 2, H * 0.25); });
      g.add(m);
    }
    fuseBoxes[f.id] = g;
    add(g, { id: f.id, info: 'fuse', extra: k, name: f.name, labelMinExplode: 0.5, labelAnchor: V(FXX + 4.4, 0.3, z + 0.6), explode: V(2, 0.3 + k * 0.3, 0) });
  });

  // ---------- The PC marker (boot act) ----------
  const pcM = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.8, 16), new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x7c4a03 }));
  pcM.rotation.z = -Math.PI / 2; pcM.visible = false; group.add(pcM);
  const segCentreZ = (id) => segs[id].position.z;

  // ---------- Acts ----------
  const glow = (id) => { for (const [k, m] of Object.entries(segs)) m.userData.topMat.emissive.setHex(k === id ? 0x3a2a00 : 0x000000); };
  function clearActs() { glow(null); pcM.visible = false; placeDyn(0x08fd, HEAP0); drawEep(0); }

  const act = (id, u) => {
    ui = u;
    if (S.mode !== id) { clearActs(); S.mode = id; S.i = 0; }
    const script = id === 'stack' ? STACK : id === 'boot' ? BOOT : id === 'eeprom' ? EEP : null;
    if (!script) return;
    S.i = (S.i + 1) % script.length;
    if (!S.i) { clearActs(); S.mode = null; u.caption(0); u.watch.hide(); u.toast('Back to the plain memory map.'); return; }
    const [name, text, st] = script[S.i];
    const badge = id === 'stack' ? 'Illustrative' : id === 'boot' && S.i === 3 ? 'Typical' : 'Standard';
    u.caption(S.i, script.length - 1, `${name}. ${text}`, badge);
    if (id === 'stack') {
      placeDyn(st.sp, st.brk);
      glow(null);
      const free = Math.max(0, st.sp + 1 - st.brk);
      u.watch.show([
        { name: 'SP', addr: '0x5E:5D', width: 16, value: st.sp, note: 'stack grows down from 0x08FF' },
        { name: '__brkval', width: 16, value: st.brk, note: 'end of the heap (avr-libc variable)' },
        { name: 'free bytes', width: 16, value: free, note: free ? `${free} bytes between heap and stack` : 'none: heap and stack overlap' },
      ], 'Register watch · SRAM');
    } else if (id === 'boot') {
      glow(st.seg);
      pcM.visible = true; pcM.position.set(FX - FW / 2 - 1.4, 0.9, segCentreZ(st.seg));
      u.watch.show([
        { name: 'PC (word)', width: 16, value: st.pc, note: `byte address ${h4(st.pc * 2)}` },
        { name: 'MCUSR', addr: '0x54', value: st.mcusr ?? 0, bits: ['', '', '', '', 'WDRF', 'BORF', 'EXTRF', 'PORF'], note: 'cause of the last reset' },
        { name: 'hfuse', value: 0xde, bits: FUSES[1].bits },
      ], 'Register watch · boot');
    } else if (id === 'eeprom') {
      glow('eeprom');
      drawEep(st.done ? 2 : S.i >= 2 ? 1 : 0);
      u.watch.show([
        { name: 'EEAR', addr: '0x42:41', width: 16, value: st.eear },
        { name: 'EEDR', addr: '0x40', value: st.eedr },
        { name: 'EECR', addr: '0x3F', value: st.eecr, bits: ['', '', 'EEPM1', 'EEPM0', 'EERIE', 'EEMPE', 'EEPE', 'EERE'] },
      ], 'Register watch · EEPROM');
    }
  };
  const init = (u) => { ui = u; };
  return { key: 'memories', group, parts, frameScale: 0.8, viewDir: V(0, 1, 0.5), initialExplode: 0, act, init, stop: () => { S.mode = null; S.i = 0; } };
}

export const MEMINFO = {
  levelInfo(level) {
    if (level !== 'memories') return null;
    return {
      title: 'Memories and address maps', subtitle: 'flash 32 KB · SRAM 2 KB · EEPROM 1 KB · fuses · lengths not to scale', badge: 'Standard', noScale: true,
      what: 'Three separate memories, each with its own addresses. Flash holds the program (and the bootloader at its top). The data space puts the 32 registers, the I/O registers and SRAM into one row of addresses, so one instruction (LD, ST) reaches any of them. The EEPROM sits in a third space, reached only through three I/O registers. Four fuse and lock bytes, outside all three, configure the chip itself.',
      why: 'Each memory answers a different need: flash keeps the program without power but is erased in 128-byte pages; SRAM is fast and endlessly rewritable but forgets at power-off; EEPROM keeps single bytes without power. Because flash and data have separate addresses, address 0x0100 means two different things depending on the instruction (LPM reads flash, LD reads SRAM).',
      deeper: [
        '"Boot: reset to setup()" follows the Uno from a reset through Optiboot into your sketch, with the program counter marked beside the flash.',
        '"Stack meets heap" shows why a sketch can crash with "enough" memory: the compiler counts only global variables.',
        '"Write one EEPROM byte" shows the register sequence behind EEPROM.write().',
        'Flash addresses: the core counts in 16-bit words (PC 0x0000 to 0x3FFF); avr-gcc, avrdude and this map count in bytes (0x0000 to 0x7FFF). Word 0x3F00 = byte 0x7E00.',
        'Arduino reports "Maximum is 32,256 bytes" because 512 bytes are reserved for Optiboot (boards.txt: upload.maximum_size=32256).',
      ],
      facts: [['Flash', '32 KB · 256 pages of 128 B · ~10,000 erase cycles'], ['SRAM', '2 KB at 0x0100–0x08FF'], ['EEPROM', '1 KB · ~100,000 writes · 3.3 ms per byte'], ['Boot section', '512 B at 0x7E00 (BOOTSZ = 11)'], ['Fuses (Uno)', 'L 0xFF · H 0xDE · E 0xFD · lock 0x0F'], ['Vector table', '26 vectors × 4 bytes']],
      hint: 'Each act is a short series of steps: press the same button again to go on.',
      actions: [['boot', '⏻ Boot: reset to setup() (5 steps)'], ['stack', '⇅ Stack meets heap (5 steps)'], ['eeprom', '✎ Write one EEPROM byte (5 steps)']],
      space: 'Flash and EEPROM store bits as trapped charge, which a high radiation dose slowly disturbs; SRAM is more exposed to single bit-flips. Satellite software therefore keeps a checksum (CRC) of its program and settings, compares it periodically, and keeps two or three copies of critical values ("scrubbing" and voting).',
    };
  },
  PARTS: {
    mpart: (s, id) => {
      const T = {
        vec: ['Interrupt vector table', '0x0000–0x0067 · 26 entries of 4 bytes', 'Entry 0 is the reset vector; the others belong to interrupts (Timer0 overflow is entry 17, byte 0x0040). Each holds a JMP instruction to its handler.', 'When an interrupt fires, the hardware simply loads the PC with the entry\'s address; the JMP there leads to your code.', 'Standard'],
        text: ['Your program (.text)', 'machine code of the sketch and the Arduino core', 'The compiled instructions: your setup() and loop(), and every library function they use. Constant tables declared PROGMEM live here too.', 'Flash keeps it without power, so the Uno runs the sketch the instant it is powered.', 'Standard'],
        dinit: ['Initial values of .data', 'copied into SRAM at start-up', 'A global such as int speed = 42; needs its 42 in SRAM, but SRAM forgets at power-off. So the value is stored in flash and copied by the start-up code before main().', 'This is why string literals cost SRAM as well as flash, unless wrapped in F("...").', 'Standard'],
        ffree: ['Unused flash', 'up to 0x7DFF', 'Room for a larger sketch. Flash is erased and written a page (128 bytes) at a time; there are 256 pages.', 'Page-wise erasing is what makes flash dense and cheap: a whole page shares one erase circuit.', 'Standard'],
        boot: ['Boot section: Optiboot', '0x7E00–0x7FFF · 512 bytes', 'The bootloader: a small program that receives a new sketch over the serial line and writes it into flash with SPM. Only code running in the boot section may execute SPM.', 'Without it, every upload would need a hardware programmer on the ICSP header.', 'Standard'],
        dregs: ['Registers in data space', '0x0000–0x001F', 'r0 to r31 also appear as data addresses 0 to 31, so a pointer can reach them. Double-click to open the core.', 'A single address space for registers, I/O and SRAM keeps the load and store instructions simple.', 'Standard'],
        dio: ['I/O registers', '0x0020–0x005F (I/O addresses 0x00–0x3F)', 'The most-used peripheral registers: ports (PINB 0x23, DDRB 0x24, PORTB 0x25), Timer0, EEPROM control, SREG (0x5F), SP. The short instructions IN, OUT, SBI and CBI reach them, the last two only for the lower 32.', 'Fast, compact access to the hardware that programs touch most.', 'Standard'],
        dext: ['Extended I/O', '0x0060–0x00FF', 'Registers of the remaining peripherals: Timer1 and Timer2, the ADC, USART (UDR0 at 0xC6), TWI, the clock prescaler. Reached only with LDS/STS or pointers.', 'The 6-bit address field of IN/OUT has room for only 64 registers.', 'Standard'],
        ddata: ['.data', 'initialised globals', 'Global and static variables that start with a value. Example size here.', 'Counted in "Global variables use … bytes".', 'Illustrative'],
        dbss: ['.bss', 'globals that start at zero', 'Zeroed by the start-up code. Serial\'s receive and transmit buffers (64 bytes each) live here.', 'Counted in "Global variables use … bytes".', 'Illustrative'],
        heap: ['Heap', 'grows upwards from the end of .bss', 'Memory handed out while the sketch runs: malloc(), new, String.', 'Flexible, but on 2 KB it fragments easily; many embedded programs avoid it entirely.', 'Standard'],
        dfree: ['Free SRAM', 'between heap and stack', 'The only safety margin. Nothing guards it.', 'Keep it comfortably large: a rule of thumb is a few hundred bytes.', 'Illustrative'],
        stack: ['Stack', 'grows downwards from 0x08FF', 'Return addresses, saved registers and local variables of every active function call and interrupt.', 'Its depth changes all the time, which is why the compiler cannot report it.', 'Standard'],
        eeprom: ['EEPROM', '1,024 bytes · its own address space', 'Non-volatile and byte-erasable: each byte can be changed on its own. Reached through EEAR (address), EEDR (data) and EECR (control).', 'For settings and calibration that must survive power-off without rewriting a whole flash page.', 'Standard'],
      }[id];
      return { title: T[0], subtitle: T[1], badge: T[4], what: T[2], why: T[3] };
    },
    fuse: (s, k) => {
      const f = FUSES[k];
      return { title: `${f.name} = ${h2(f.v)}`, subtitle: 'configuration byte · 0 = programmed', badge: 'Standard', what: f.say, why: 'Fuses set what must be fixed before any program runs: which clock to start, where to start, whether the reset leg is a reset. They can be changed only with an external programmer (ICSP), never by the sketch.', deeper: ['Bits shown amber are 0 (programmed), the AVR convention inherited from EPROM cells, whose erased state reads 1.', 'Values from the Arduino AVR core, boards.txt (uno.bootloader.*_fuses).'] };
    },
  },
};
