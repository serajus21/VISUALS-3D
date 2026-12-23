// T1 — differential instruction test: our core (WebAssembly) against avr8js (MIT, the core of Wokwi).
//
// For every 16-bit instruction word (65 536 of them) and several random machine states, both emulators
// execute exactly one instruction from the same state. Everything is compared afterwards:
// R0-R31, SREG, SP, PC, the cycle count, and all of SRAM (0x0100-0x08FF).
//
// Excluded, with the reason:
//   - encodings our decoder calls illegal on the ATmega328P (ELPM, EIJMP, XCH, DES, ...): reported separately;
//   - SLEEP, WDR, BREAK, SPM: they act on peripherals or debug hardware, tested in the scenario tests;
//   - combinations the ISA calls undefined (e.g. LD r26, X+): no right answer exists to compare (D14);
//   - IN/OUT/SBI/CBI/SBIS/SBIC on I/O registers with side effects: only GPIOR0-2 are used here, since the two
//     emulators model peripherals differently; peripherals have their own tests.
// Usage: node tests/t1_diff_avr8js.mjs [states_per_word]
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { CPU, avrInstruction } = require(process.env.AVR8JS || 'avr8js');

const STATES = Number(process.argv[2] || 4);
const wasm = await WebAssembly.instantiate(readFileSync(new URL('../build/avr.wasm', import.meta.url)));
const X = wasm.instance.exports;
X.api_init();
const mem = () => new Uint8Array(X.memory.buffer);
const dataOff = X.api_data_ptr(), flashOff = X.api_flash_ptr();

// --- deterministic random numbers (xorshift32), so every run tests the same cases -------------
let seed = 0x12345678;
const rnd = () => { seed ^= seed << 13; seed >>>= 0; seed ^= seed >>> 17; seed ^= seed << 5; seed >>>= 0; return seed; };
const rint = (lo, hi) => lo + (rnd() % (hi - lo + 1));

// --- classify encodings (mirrors the ISA's opcode tables) ---------------------------------------
const twoWord = w => (w & 0xFE0F) === 0x9000 || (w & 0xFE0F) === 0x9200 || (w & 0xFE0C) === 0x940C;
function exclusion(w) {
  if ([0x9588, 0x95A8, 0x9598, 0x95E8].includes(w)) return 'peripheral';        // SLEEP WDR BREAK SPM
  const d = (w >> 4) & 0x1F;
  // LD/ST with pre/post-modified pointer naming its own pointer register: undefined (ISA pp. 80-81)
  if ((w & 0xFC00) === 0x9000) {
    const low = w & 0xF;
    if ((low === 0xD || low === 0xE) && (d === 26 || d === 27)) return 'undefined';
    if ((low === 0x9 || low === 0xA) && (d === 28 || d === 29)) return 'undefined';
    if ((low === 0x1 || low === 0x2) && (d === 30 || d === 31)) return 'undefined';
    if ((w & 0xFE0F) === 0x9005 && (d === 30 || d === 31)) return 'undefined';  // LPM Z+ into Z
  }
  if ((w & 0xF000) === 0xB000) {                                               // IN / OUT
    const a = ((w >> 5) & 0x30) | (w & 0xF);
    if (![0x1E, 0x2A, 0x2B].includes(a)) return 'io';
  }
  if ((w & 0xFC00) === 0x9800) {                                               // CBI SBIC SBI SBIS
    if (((w >> 3) & 0x1F) !== 0x1E) return 'io';
  }
  if ((w & 0xFE0C) === 0x940C && ((w & 0x01F1) !== 0)) return 'beyond-flash';   // JMP/CALL with k >= 64K words
  return null;
}

// --- one comparison ---------------------------------------------------------------------------
const PC0 = 0x1000;
const failures = new Map();   // mnemonic class -> first few failures
let tested = 0, skipped = { peripheral: 0, undefined: 0, io: 0, illegal: 0, 'beyond-flash': 0 };
const illegalByOurs = [];

function stateFor(w) {
  const s = { regs: new Uint8Array(32), sreg: rnd() & 0xFF, sram: new Uint8Array(0x800), next: [], sp: rint(0x200, 0x8F0) };
  for (let i = 0; i < 32; i++) s.regs[i] = rnd() & 0xFF;
  for (let i = 0; i < 0x800; i++) s.sram[i] = rnd() & 0xFF;
  // pointers X, Y, Z into SRAM, low enough for a 63-byte displacement
  for (const lo of [26, 28, 30]) { const p = rint(0x100, 0x8BF); s.regs[lo] = p & 0xFF; s.regs[lo + 1] = p >> 8; }
  const op = w;
  if ((op & 0xFE0F) === 0x9004 || (op & 0xFE0F) === 0x9005 || op === 0x95C8) {  // LPM: Z inside the application section
    const z = rint(0, 0x7DFF); s.regs[30] = z & 0xFF; s.regs[31] = z >> 8;
  }
  if (op === 0x9409 || op === 0x9509) { const z = rint(0, 0x3FFF); s.regs[30] = z & 0xFF; s.regs[31] = z >> 8; }
  // return addresses on the stack must lie inside the 16K-word flash
  s.sram[s.sp + 1 - 0x100] &= 0x3F;
  // the following words: sometimes a two-word instruction, so skips must jump over two words
  const k = rint(0x100, 0x8FF);
  const after = (rnd() & 1) ? [0x9000 | ((rnd() & 0x1F) << 4), k] : [rnd() & 0xFFFF, rnd() & 0xFFFF];
  s.next = [twoWord(op) ? ((op & 0xFE0C) === 0x940C ? rint(0, 0x3FFF) : k) : after[0], ...after, rnd() & 0xFFFF];
  return s;
}

function runOurs(w, s) {
  const m = mem();
  m.fill(0, dataOff, dataOff + 0x900);
  m.set(s.regs, dataOff); m.set(s.sram, dataOff + 0x100);
  m[dataOff + 0x5F] = s.sreg; m[dataOff + 0x5D] = s.sp & 0xFF; m[dataOff + 0x5E] = s.sp >> 8;
  const f = new Uint16Array(X.memory.buffer, flashOff, 0x4000);
  f.fill(0); f[PC0] = w; s.next.forEach((v, i) => f[PC0 + 1 + i] = v);
  for (let i = 0; i < 0x4000; i += 97) f[i] = (i * 2654435761) >>> 16;          // some flash content for LPM
  f[PC0] = w; s.next.forEach((v, i) => f[PC0 + 1 + i] = v);
  X.api_set_pc(PC0);
  const before = X.api_diag_count();
  const cyc = X.api_exec_one();
  const m2 = mem();
  return { regs: m2.slice(dataOff, dataOff + 32), sreg: m2[dataOff + 0x5F], sp: m2[dataOff + 0x5D] | (m2[dataOff + 0x5E] << 8),
           pc: X.api_get_pc(), cyc, sram: m2.slice(dataOff + 0x100, dataOff + 0x900), diag: X.api_diag_count() - before,
           flash: f };
}

function runTheirs(w, s, flash) {
  const prog = new Uint16Array(0x4000); prog.set(flash);
  const cpu = new CPU(prog, 0x800);
  cpu.data.fill(0);
  cpu.data.set(s.regs, 0); cpu.data.set(s.sram, 0x100);
  cpu.data[0x5F] = s.sreg; cpu.data[0x5D] = s.sp & 0xFF; cpu.data[0x5E] = s.sp >> 8;
  cpu.pc = PC0; cpu.cycles = 0;
  avrInstruction(cpu);
  return { regs: cpu.data.slice(0, 32), sreg: cpu.data[0x5F], sp: cpu.data[0x5D] | (cpu.data[0x5E] << 8),
           pc: cpu.pc, cyc: cpu.cycles, sram: cpu.data.slice(0x100, 0x900) };
}

const hex = (v, n = 4) => v.toString(16).padStart(n, '0');
for (let w = 0; w < 0x10000; w++) {
  const ex = exclusion(w);
  if (ex) { skipped[ex]++; continue; }
  for (let t = 0; t < STATES; t++) {
    const s = stateFor(w);
    const a = runOurs(w, s);
    if (t === 0 && a.diag > 0) {                       // our decoder called it illegal (or flagged it)
      illegalByOurs.push(w); skipped.illegal++; break;
    }
    const b = runTheirs(w, s, a.flash);
    tested++;
    const diffs = [];
    for (let i = 0; i < 32; i++) if (a.regs[i] !== b.regs[i]) diffs.push(`R${i} ours=${hex(a.regs[i], 2)} theirs=${hex(b.regs[i], 2)}`);
    if (a.sreg !== b.sreg) diffs.push(`SREG ours=${hex(a.sreg, 2)} theirs=${hex(b.sreg, 2)} (ITHSVNZC)`);
    if (a.sp !== b.sp) diffs.push(`SP ours=${hex(a.sp)} theirs=${hex(b.sp)}`);
    if (a.pc !== b.pc) diffs.push(`PC ours=${hex(a.pc)} theirs=${hex(b.pc)}`);
    if (a.cyc !== b.cyc) diffs.push(`cycles ours=${a.cyc} theirs=${b.cyc}`);
    for (let i = 0; i < 0x800; i++) if (a.sram[i] !== b.sram[i]) { diffs.push(`SRAM[${hex(0x100 + i)}] ours=${hex(a.sram[i], 2)} theirs=${hex(b.sram[i], 2)}`); break; }
    if (diffs.length) {
      const key = diffs.map(d => d.split(' ')[0]).join(',') + ' @' + hex(w & 0xFC00);
      if (!failures.has(key)) failures.set(key, []);
      const list = failures.get(key);
      if (list.length < 3) list.push(`word ${hex(w)}: ${diffs.join('; ')}`);
      else list.count = (list.count || 3) + 1;
    }
  }
}

console.log(`T1: ${tested} instruction executions compared (${STATES} random states per word)`);
console.log('skipped words:', JSON.stringify(skipped));
const illegalGroups = {};
for (const w of illegalByOurs) { const g = hex(w & 0xFF0F); illegalGroups[g] = (illegalGroups[g] || 0) + 1; }
console.log('illegal on ATmega328P (by our decoder), grouped by w & 0xFF0F:', Object.keys(illegalGroups).length, 'groups');
if (failures.size === 0) console.log('RESULT: no differences');
else {
  console.log(`RESULT: ${failures.size} kinds of difference`);
  for (const [k, v] of failures) { console.log(' *', k, v.count ? `(${v.count} cases)` : ''); for (const e of v) console.log('     ', e); }
}
