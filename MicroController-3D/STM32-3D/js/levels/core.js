// Level 3: the Cortex-M3 core, cycle by cycle. A real Thumb-2 program (assembled with GNU as 2.42 for
// cortex-m3, encodings Standard) toggles PC13 through GPIOC->BSRR. The three pipeline stages, the
// 16 registers, the flags, the ALU and the bus interfaces update on every step; a SysTick interrupt shows
// the automatic stacking of eight registers. Cycle counts: Cortex-M3 TRM table (Typical: flash wait
// states and bus contention can add cycles).
import * as THREE from 'three';
import { makePart } from './common.js';
import { block, liveBox, tube, Swarm, hex32, framePad } from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// The program in flash. op(sim) performs the instruction and returns the next index (or undefined for k + 1)
// and a short ALU description; cyc = cycles in Execute (branches add pipeline refill when taken).
const BSRR = 0x40011010;
export const PROG = [
  { a: 0x08000100, hex: '4804', asm: 'LDR   r0, =0x40011010', note: '; &GPIOC->BSRR', cyc: 2, op: (s) => { s.r[0] = BSRR; s.bus = ['D-Code', 'read the literal 0x4001_1010 from flash at 0x0800_0114']; return { alu: 'address = PC + 16' }; } },
  { a: 0x08000102, hex: 'F44F 5100', asm: 'MOV.W r1, #0x2000', note: '; bit 13', cyc: 1, op: (s) => { s.r[1] = 0x2000; return { alu: 'r1 ← 0x2000 (1 << 13)' }; } },
  { a: 0x08000106, hex: '6001', asm: 'STR   r1, [r0]', note: '; PC13 = 1: LED off', cyc: 2, op: (s) => { store(s); return { alu: 'address = r0 + 0' }; } },
  { a: 0x08000108, hex: '0409', asm: 'LSLS  r1, r1, #16', note: '; 1 << 29', cyc: 1, op: (s) => { const c = (s.r[1] >>> 16) & 1; s.r[1] = (s.r[1] << 16) >>> 0; nz(s, s.r[1]); s.f.C = c; return { alu: 'barrel shifter: r1 << 16 = 0x2000_0000' }; } },
  { a: 0x0800010A, hex: '6001', asm: 'STR   r1, [r0]', note: '; PC13 = 0: LED on', cyc: 2, op: (s) => { store(s); return { alu: 'address = r0 + 0' }; } },
  { a: 0x0800010C, hex: '2203', asm: 'MOVS  r2, #3', note: '; loop count', cyc: 1, op: (s) => { s.r[2] = 3; nz(s, 3); return { alu: 'r2 ← 3' }; } },
  { a: 0x0800010E, hex: '3A01', asm: 'SUBS  r2, #1', note: '', cyc: 1, op: (s) => { const r = (s.r[2] - 1) >>> 0; s.f.C = s.r[2] >= 1 ? 1 : 0; s.f.V = 0; s.r[2] = r; nz(s, r); return { alu: `r2 − 1 = ${r}` }; } },
  { a: 0x08000110, hex: 'D1FD', asm: 'BNE   0x0800010E', note: '; until r2 = 0', cyc: 1, op: (s) => (s.f.Z ? { alu: 'Z = 1: not taken' } : { next: 6, alu: 'Z = 0: taken, refill the pipeline' }) },
  { a: 0x08000112, hex: 'E7F5', asm: 'B     0x08000100', note: '; again', cyc: 1, op: () => ({ next: 0, alu: 'always taken' }) },
];
// The SysTick handler, at 0x0800_0200 (vector table entry 15, at 0x0800_003C).
export const HANDLER = [
  { a: 0x08000200, hex: 'F04F 5300', asm: 'MOV.W r3, #0x20000000', note: '; &ticks', cyc: 1, op: (s) => { s.r[3] = 0x20000000; return { alu: 'r3 ← 0x2000_0000' }; } },
  { a: 0x08000204, hex: '681A', asm: 'LDR   r2, [r3]', note: '; ticks', cyc: 2, op: (s) => { s.r[2] = s.ticks; s.bus = ['System', 'read SRAM 0x2000_0000']; return { alu: 'address = r3' }; } },
  { a: 0x08000206, hex: '3201', asm: 'ADDS  r2, #1', note: '', cyc: 1, op: (s) => { s.r[2] = (s.r[2] + 1) >>> 0; nz(s, s.r[2]); s.f.C = 0; s.f.V = 0; return { alu: `r2 + 1 = ${s.r[2]}` }; } },
  { a: 0x08000208, hex: '601A', asm: 'STR   r2, [r3]', note: '; ticks++', cyc: 2, op: (s) => { s.ticks = s.r[2]; s.bus = ['System', 'write SRAM 0x2000_0000']; return { alu: 'address = r3' }; } },
  { a: 0x0800020A, hex: '4770', asm: 'BX    lr', note: '; LR = 0xFFFF_FFF9: return', cyc: 1, op: () => ({ ret: true, alu: 'LR is EXC_RETURN: unstack' }) },
];
function nz(s, v) { s.f.N = (v >>> 31) & 1; s.f.Z = v === 0 ? 1 : 0; }
function store(s) {
  const v = s.r[1];
  if (s.r[0] === BSRR) { s.odr = ((s.odr | (v & 0xffff)) & ~(v >>> 16)) & 0xffff; s.bus = ['System', `write 0x${v.toString(16).toUpperCase()} to GPIOC_BSRR (0x4001_1010)`]; }
}
const fresh = () => ({ k: 0, left: PROG[0].cyc, refill: 0, cyc: 0, r: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0x20005000, 0xFFFFFFFF, 0x08000100], f: { N: 0, Z: 0, C: 0, V: 0 }, odr: 0x2000, ticks: 0, irq: false, saved: null, alu: '', bus: null, stage: null });
const xpsr = (s) => (((s.f.N << 31) | (s.f.Z << 30) | (s.f.C << 29) | (s.f.V << 28) | (1 << 24) | (s.irq ? 15 : 0)) >>> 0);

export function buildCore(st, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.coreUI || (state.coreUI = { sim: fresh(), run: false });
  S.run = false;
  let sim = S.sim;
  let ui = null;
  const code = () => (sim.irq ? HANDLER : PROG);
  const cur = () => code()[sim.k];

  const base = block(56, 0.2, 34, '#0f1828', '', ''); base.position.set(1, -0.1, 0); group.add(base);
  framePad(group, 29, 44, 17, 27); // keep the model clear of the register watch and the oscilloscope
  const put = (m, x, z, h) => { m.position.set(x, h / 2, z); return m; };

  // ---------- Flash with the program listing ----------
  const flash = put(liveBox(14, 0.8, 18, '#1e3a5f', { ppu: 52 }), -19, 2, 0.8);
  add(flash, { id: 'flash', info: 'cpart', extra: 'flash', name: 'Flash (program)', drill: 'memories', labelAnchor: V(-7, 0.4, -9) });
  const drawFlash = () => flash.userData.draw((x, W, H) => {
    const rows = [...PROG.map((p) => [p.a, p.hex, p.asm, PROG]), [0x08000114, '4001 1010', '.word (literal)', null], [0, '', '', null], ...HANDLER.map((p) => [p.a, p.hex, p.asm, HANDLER])];
    const lh = (H - 70) / rows.length;
    x.fillStyle = 'rgba(255,255,255,.7)'; x.font = `bold ${lh * 0.5}px DejaVu Sans`; x.textAlign = 'left'; x.fillText(sim.irq ? 'FLASH · in the SysTick handler' : 'FLASH · main program', 16, 34);
    rows.forEach(([a, h, asm, list], i) => {
      const y = 60 + i * lh + lh * 0.65;
      if (!a) { x.fillStyle = 'rgba(255,255,255,.4)'; x.font = `${lh * 0.42}px DejaVu Sans`; x.fillText('SysTick_Handler:', 16, y); return; }
      const isPc = list === code() && list[sim.k]?.a === a;
      if (isPc) { x.fillStyle = 'rgba(250,204,21,.25)'; x.fillRect(6, y - lh * 0.68, W - 12, lh * 0.95); }
      x.font = `${lh * 0.44}px DejaVu Sans Mono, monospace`;
      x.fillStyle = isPc ? '#fde047' : 'rgba(186,200,222,.75)'; x.fillText(`${a.toString(16).toUpperCase().slice(3)}`, 16, y);
      x.fillStyle = isPc ? '#fde047' : '#8ea3c4'; x.fillText(h, W * 0.2, y);
      x.fillStyle = isPc ? '#fff' : '#dbe5f3'; x.fillText(asm, W * 0.44, y);
    });
  });

  // ---------- The pipeline ----------
  const stageBox = {};
  [['F', 'Fetch', -7], ['D', 'Decode', 3], ['E', 'Execute', 13]].forEach(([id, name, x]) => {
    const m = put(liveBox(9, 1.2, 5, id === 'E' ? '#7a4a1a' : '#3d4f6b', { ppu: 60 }), x, -12, 1.2);
    stageBox[id] = m;
    add(m, { id: 'st' + id, info: 'cpart', extra: 'st' + id, name: `${name} stage` });
  });
  const arrows = new THREE.Group();
  for (const x of [-2.5, 7.5]) arrows.add(tube([V(x, 1.3, -12), V(x + 1, 1.3, -12)], 0.18, 0x94a3b8));
  group.add(arrows);
  const drawStages = () => {
    const list = code();
    const show = (id, i, title) => {
      const ins = sim.refill && id !== 'E' ? null : list[i];
      stageBox[id].userData.text([title, ins ? ins.asm.replace(/\s+/g, ' ') : sim.refill && id !== 'E' ? '(refilling)' : '—'], id === 'E' ? '#fde68a' : '#e2e8f0');
    };
    show('E', sim.k, `EXECUTE · cycle ${cur().cyc - sim.left + 1} of ${cur().cyc}`);
    show('D', sim.k + 1, 'DECODE'); show('F', sim.k + 2, 'FETCH');
  };

  // ---------- Register file ----------
  const regs = put(liveBox(12, 0.8, 17, '#14324a', { ppu: 52 }), -1, 4, 0.8);
  add(regs, { id: 'regs', info: 'cpart', extra: 'regs', name: 'Register file (R0-R15)', labelAnchor: V(-6, 0.4, -8.5) });
  const NAMES = ['R0', 'R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'R8', 'R9', 'R10', 'R11', 'R12', 'SP', 'LR', 'PC'];
  let prevR = sim.r.slice();
  const drawRegs = () => regs.userData.draw((x, W, H) => {
    const lh = (H - 50) / 16;
    x.fillStyle = 'rgba(255,255,255,.7)'; x.font = `bold ${lh * 0.55}px DejaVu Sans`; x.textAlign = 'left'; x.fillText('REGISTERS · 32 bits each', 14, 32);
    NAMES.forEach((n, i) => {
      const v = i === 15 ? cur().a : sim.r[i];
      const y = 46 + i * lh + lh * 0.7;
      const ch = i < 15 && prevR[i] !== sim.r[i];
      if (ch) { x.fillStyle = 'rgba(74,222,128,.22)'; x.fillRect(6, y - lh * 0.72, W - 12, lh * 0.95); }
      x.font = `${lh * 0.55}px DejaVu Sans Mono, monospace`;
      x.fillStyle = i >= 13 ? '#7dd3fc' : '#94a3b8'; x.fillText(n, 16, y);
      x.fillStyle = ch ? '#4ade80' : '#e2e8f0'; x.textAlign = 'right'; x.fillText(hex32(v), W - 16, y); x.textAlign = 'left';
    });
  });

  // ---------- ALU, barrel shifter, MUL/DIV, flags ----------
  const alu = put(liveBox(9, 1.2, 5, '#7a3a2a', { ppu: 60 }), 12, -1, 1.2);
  add(alu, { id: 'alu', info: 'cpart', extra: 'alu', name: 'ALU + barrel shifter' });
  const mul = put(block(9, 0.8, 3, '#5a3a6a', 'MUL / DIV', '32×32 in 1 cycle · divide 2-12'), 12, 3.6, 0.8);
  add(mul, { id: 'mul', info: 'cpart', extra: 'mul', name: 'Multiplier and divider' });
  const flags = put(liveBox(9, 0.8, 3.4, '#1f2937', { ppu: 60 }), 12, 7.6, 0.8);
  add(flags, { id: 'flags', info: 'cpart', extra: 'flags', name: 'xPSR flags' });
  const drawAlu = () => {
    alu.userData.text(['ALU', sim.alu || '—'], '#fecaca');
    flags.userData.draw((x, W, H) => {
      ['N', 'Z', 'C', 'V'].forEach((f, i) => {
        const on = sim.f[f], cx = W * (0.14 + i * 0.2);
        x.fillStyle = on ? '#16a34a' : '#334155'; x.fillRect(cx - W * 0.08, H * 0.2, W * 0.16, H * 0.6);
        x.fillStyle = '#fff'; x.font = `bold ${H * 0.34}px DejaVu Sans Mono`; x.textAlign = 'center'; x.fillText(`${f}${on}`, cx, H * 0.62);
      });
      x.fillStyle = '#94a3b8'; x.font = `${H * 0.24}px DejaVu Sans`; x.fillText(sim.irq ? 'IPSR 15' : 'IPSR 0', W * 0.9, H * 0.6);
    });
  };

  // ---------- Bus interfaces, NVIC, GPIOC ----------
  const busBox = put(liveBox(9, 0.8, 6, '#123a3a', { ppu: 56 }), 23, -9, 0.8);
  add(busBox, { id: 'bus', info: 'cpart', extra: 'bus', name: 'Bus interfaces', drill: 'periph' });
  const drawBus = () => busBox.userData.text(['BUS', sim.bus ? sim.bus[0] : 'I-Code: fetching', sim.bus ? sim.bus[1].slice(0, 30) : 'next instructions'], '#99f6e4');
  const nvic = put(block(9, 0.8, 4, '#9a5b2a', 'NVIC', 'SysTick · 43 IRQs · 16 levels'), 23, 8, 0.8);
  add(nvic, { id: 'nvic', info: 'cpart', extra: 'nvic', name: 'NVIC' });
  const gpio = put(liveBox(9, 0.8, 5, '#1f3b2a', { ppu: 56 }), 23, 0, 0.8);
  add(gpio, { id: 'gpioc', info: 'cpart', extra: 'gpioc', name: 'GPIOC → PC13 LED', drill: 'gpio' });
  const ledMat = new THREE.MeshStandardMaterial({ color: 0x5cff7a, emissive: 0x000000, transparent: true, opacity: 0.9 });
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.9, 20, 14), ledMat); led.position.set(29, 1.6, 0); group.add(led);
  const drawGpio = () => {
    const pc13 = (sim.odr >> 13) & 1;
    gpio.userData.text(['GPIOC_ODR', hex32(sim.odr), `PC13 = ${pc13} → LED ${pc13 ? 'off' : 'ON'}`], pc13 ? '#94a3b8' : '#86efac');
    ledMat.emissive.setHex(pc13 ? 0 : 0x22ff55); ledMat.emissiveIntensity = 1.4;
  };

  // wires from core to the bus, for the traffic dots
  const wires = new THREE.Group(); group.add(wires);
  const pIc = [V(-12, 1.0, -6), V(-10, 1.0, -12), V(-11.5, 1.3, -12)];
  const pSys = [V(16.5, 1.3, -1), V(19, 1.0, -4), V(23, 1.0, -6)];
  const pGp = [V(23, 1.0, -6), V(23, 1.0, -2.5)];
  [pIc, pSys, pGp].forEach((p) => wires.add(tube(p, 0.12, 0x334155)));
  const sw = new Swarm(wires, 0x22d3ee, 6, 0.35);

  const drawAll = () => { drawFlash(); drawStages(); drawRegs(); drawAlu(); drawBus(); drawGpio(); };

  // ---------- One clock cycle ----------
  function step() {
    sim.cyc++;
    sim.bus = null;
    if (sim.refill) {
      sim.refill--;
      sim.alu = 'pipeline refill';
      sw.start(pIc, 0.5, false, 0xf59e0b);
      return `Pipeline refill: the branch threw away the two instructions behind it, and the fetch unit must start again at the new address (${sim.refill ? 'one more cycle' : 'ready'}).`;
    }
    sim.left--;
    const ins = cur();
    if (sim.left > 0) { sim.alu = `${ins.asm.split(' ')[0]}: address phase`; return `${ins.asm.replace(/\s+/g, ' ')} needs ${ins.cyc} cycles: in the first, the address is computed; in the second, the data moves over the bus.`; }
    prevR = sim.r.slice();
    const res = ins.op(sim) || {};
    sim.alu = res.alu || '';
    if (sim.bus) sw.start(sim.bus[0] === 'System' ? [...pSys, ...pGp.slice(1)] : pIc, 0.8, false, sim.bus[0] === 'System' ? 0x22d3ee : 0xfbbf24);
    let msg = `${ins.asm.replace(/\s+/g, ' ')} ${ins.note}`;
    if (res.ret) {
      const fr = sim.saved; sim.r = fr.r; sim.f = fr.f; sim.k = fr.k; sim.irq = false; sim.saved = null; sim.left = PROG[sim.k].cyc;
      sim.cyc += 10;
      return 'BX LR with LR = 0xFFFF_FFF9 is not a normal return: the core recognises EXC_RETURN and pops the eight stacked registers (R0-R3, R12, LR, PC, xPSR) by itself. The main program continues exactly where it was interrupted, never knowing.';
    }
    if (res.next !== undefined) { sim.k = res.next; sim.refill = 2; }
    else sim.k = (sim.k + 1) % code().length;
    sim.left = code()[sim.k].cyc;
    if (/STR\s+r1/.test(ins.asm)) msg += ` · GPIOC_ODR is now ${hex32(sim.odr)}.`;
    return msg;
  }

  function interrupt() {
    if (sim.irq) { ui.toast('Already in the handler: step on until BX LR.'); return; }
    sim.saved = { r: sim.r.slice(), f: { ...sim.f }, k: sim.k };
    prevR = sim.r.slice();
    sim.r[13] = (sim.r[13] - 32) >>> 0; sim.r[14] = 0xFFFFFFF9;
    sim.irq = true; sim.k = 0; sim.left = HANDLER[0].cyc; sim.refill = 0; sim.cyc += 12;
    sim.bus = ['System', 'push 8 registers to SRAM'];
    sw.start([...pSys], 1.0, false, 0xe879f9);
    drawAll(); syncWatch();
    ui.caption(-1, -1, `SysTick fires. In 12 cycles, with no instruction of yours, the core pushes R0-R3, R12, LR, the return address and xPSR onto the stack (SP falls by 32 to ${hex32(sim.r[13])}), puts 0xFFFF_FFF9 in LR, reads the handler's address from the vector table at 0x0800_003C and starts it. A C function can be an interrupt handler with no special keyword: the hardware does the saving.`, 'Standard');
  }

  const watchRows = () => [
    { name: 'R0', value: sim.r[0], width: 32 }, { name: 'R1', value: sim.r[1], width: 32 }, { name: 'R2', value: sim.r[2], width: 32 },
    { name: 'PC', value: cur().a, width: 32 }, { name: 'SP', value: sim.r[13], width: 32 }, { name: 'LR', value: sim.r[14], width: 32 },
    { name: 'xPSR', value: xpsr(sim), width: 32, fields: [['N', 31], ['Z', 30], ['C', 29], ['V', 28], ['T', 24]] },
    { name: 'GPIOC_ODR', addr: '0x4001_100C', value: sim.odr, width: 32, fields: [['ODR13', 13]] },
  ];
  const syncWatch = () => ui?.watch.set({ R0: sim.r[0], R1: sim.r[1], R2: sim.r[2], PC: cur().a, SP: sim.r[13], LR: sim.r[14], xPSR: xpsr(sim), GPIOC_ODR: sim.odr });

  let acc = 0;
  const update = (dt, viewer) => {
    let moved = sw.update(dt);
    if (S.run) { acc += dt; if (acc > 0.45) { acc = 0; const m = step(); drawAll(); syncWatch(); ui?.caption(sim.cyc, null, m, 'Standard'); moved = true; } }
    if (moved) viewer.invalidate();
    return moved || S.run;
  };
  const act = (id, u) => {
    ui = u;
    if (id === 'step') { S.run = false; const m = step(); drawAll(); syncWatch(); u.caption(sim.cyc, null, m, 'Standard'); }
    if (id === 'run') { S.run = !S.run; u.toast(S.run ? 'Running, about two cycles a second. Press again to stop.' : 'Stopped.'); }
    if (id === 'irq') { S.run = false; interrupt(); }
    if (id === 'reset') { S.run = false; S.sim = sim = fresh(); prevR = sim.r.slice(); drawAll(); u.watch.show(watchRows(), 'Core registers'); u.caption(-1, -1, 'Reset: the core loads SP from address 0x0000_0000 (= 0x2000_5000, the top of SRAM) and PC from 0x0000_0004, then starts fetching. Here we begin at our program, 0x0800_0100, with PC13 already set up as an output and high (LED off).', 'Standard'); }
  };
  const init = (u) => { ui = u; drawAll(); u.watch.show(watchRows(), 'Core registers'); };
  return { key: 'core', group, parts, frameScale: 0.82, viewDir: V(0, 1, 0.55), initialExplode: 0, update, act, init, stop: () => { S.run = false; sw.stop(); } };
}

const CP = {
  flash: ['Program in flash', 'a real compiled Thumb-2 program', 'Each line: address, machine code, assembly. Thumb-2 mixes 16-bit and 32-bit instructions (MOV.W is 32 bits), so addresses advance by 2 or 4. The yellow line is the one in Execute.', 'The same bytes a compiler would place in flash: assembled here with GNU as 2.42 for the Cortex-M3.', 'Standard'],
  stF: ['Fetch stage', 'reads the next instruction from flash over I-Code', 'Fetches 32 bits at a time (one 32-bit or two 16-bit instructions), helped by ST\'s prefetch buffer.', 'Working ahead keeps the core busy while flash, with its wait states, is slow.', 'Standard'],
  stD: ['Decode stage', 'works out what the instruction means', 'Reads the register numbers, chooses the ALU operation, and already reads the source registers.', 'Decoding while the previous instruction executes is what lets most instructions finish at one per cycle.', 'Standard'],
  stE: ['Execute stage', 'does the work and writes the result', 'ALU operations finish here in one cycle; loads and stores need an address phase and a data phase, so they take two.', 'Three stages is short: the Cortex-M3 wastes only two cycles when a branch is taken, and its interrupt response is a fixed 12 cycles.', 'Standard'],
  regs: ['Register file', 'R0-R12, SP (R13), LR (R14), PC (R15)', 'Sixteen 32-bit registers. SP points to the stack; LR holds the return address of a function call (or EXC_RETURN in a handler); PC is the address being executed. There are two stack pointers (MSP, PSP); only MSP is used here.', 'Every operation works on registers: memory is reached only by LDR and STR. Your Uno\'s AVR has 32 registers of 8 bits; here 16 of 32 bits.', 'Standard'],
  alu: ['ALU and barrel shifter', 'add, subtract, logic, compare; shift by any amount in the same cycle', 'The arithmetic-logic unit. In front of it, a barrel shifter can shift or rotate an operand by any number of bits without extra time; LSLS r1, r1, #16 uses it.', 'A 32-bit machine with a barrel shifter does in one instruction what an 8-bit AVR needs many for.', 'Standard'],
  mul: ['Multiplier and divider', 'MUL in 1 cycle; UDIV/SDIV in 2 to 12 cycles', 'A 32 × 32 multiplier gives the low 32 bits in a single cycle. Division stops early for small results.', 'Your Uno\'s AVR has an 8-bit multiplier and no divider at all: division there is a software loop of hundreds of cycles.', 'Standard'],
  flags: ['xPSR: the flags', 'N negative, Z zero, C carry, V overflow, T Thumb, IPSR exception number', 'Instructions ending in S (SUBS, LSLS) update the flags; conditional branches read them. T is always 1 (the M3 runs only Thumb code); IPSR shows which exception is running.', 'BNE ("branch if not equal") means: branch if Z = 0.', 'Standard'],
  bus: ['Bus interfaces', 'I-Code, D-Code and System', 'Three separate 32-bit AHB buses leave the core: instructions from flash (I-Code), data from flash (D-Code), and everything else (System).', 'Separate buses let a fetch and a data access happen in the same cycle. Double-click to see where they lead.', 'Standard'],
  nvic: ['NVIC', 'Nested Vectored Interrupt Controller', 'Part of the core. It ranks pending interrupts by priority (16 levels on the STM32), and lets a more urgent one interrupt a less urgent one ("nested"). It reads the handler\'s address straight from the vector table ("vectored").', 'With tail-chaining, a second pending interrupt starts in 6 cycles without unstacking and restacking.', 'Standard'],
  gpioc: ['GPIOC', 'output data register and the PC13 LED', 'The store to BSRR changes the ODR, and the ODR drives the pin. Bits 0-15 of BSRR set pins; bits 16-31 reset them.', 'One store changes one pin with no read-modify-write, so an interrupt cannot corrupt it half-way.', 'Standard'],
};

export const COREINFO = {
  levelInfo(level) {
    if (level !== 'core') return null;
    return {
      title: 'Cortex-M3 core', subtitle: 'ARMv7-M · Thumb-2 · 3-stage pipeline · 1.25 DMIPS/MHz', badge: 'Standard',
      what: 'The processor, designed by ARM and licensed to ST: fetch, decode, execute; sixteen 32-bit registers; an ALU with a barrel shifter; a single-cycle multiplier and a hardware divider; and the NVIC, which handles interrupts in hardware.',
      why: 'ARM designed the Cortex-M3 (announced 2004) for microcontrollers: a compiler-friendly instruction set (Thumb-2) with dense code, interrupts handled by hardware so they can be written in plain C, and a fixed, short interrupt latency. That is why ST, NXP, TI and others all build on it.',
      deeper: [
        'Press "Step one cycle" to watch the pipeline: each instruction spends a cycle in Fetch, one in Decode, then one or two in Execute. Keep stepping through BNE to see the pipeline refill.',
        'Press "SysTick interrupt" at any moment: the hardware stacks eight registers in 12 cycles, then BX LR unstacks them.',
        'The register watch (bottom right) shows the same values as the register file, with changed values in green.',
        'Real timing also depends on flash: at 72 MHz each flash read costs 2 wait states, mostly hidden by ST\'s 64-bit prefetch buffer. Cycle counts here are the core\'s own (TRM table), Typical.',
      ],
      facts: [['Architecture', 'ARMv7-M (Thumb-2 only)'], ['Registers', '13 general + SP, LR, PC, 32-bit'], ['Pipeline', '3 stages + branch speculation'], ['Interrupt entry', '12 cycles; tail-chain 6'], ['Multiply / divide', '1 cycle / 2-12 cycles'], ['Performance', '1.25 DMIPS/MHz = 90 DMIPS at 72 MHz']],
      hint: 'Double-click the flash, the bus interfaces or GPIOC to go there.',
      actions: [['step', '▸ Step one cycle'], ['run', '▶ Run / stop'], ['irq', '⚡ SysTick interrupt'], ['reset', '↺ Reset']],
      space: 'A single-event upset can flip a bit in a register or in the PC. Space software defends with a watchdog (a hardware timer that resets the chip unless the program regularly proves it is alive), and with critical values stored three times and voted. Radiation-hardened ARM cores exist for this reason, such as Microchip\'s SAMRH71 with a Cortex-M7.',
      noScale: true,
    };
  },
  PARTS: { cpart: (s, id) => { const T = CP[id]; return { title: T[0], subtitle: T[1], badge: T[4], what: T[2], why: T[3] }; } },
};
