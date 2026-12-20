// Level 3a: the AVR core, one clock cycle at a time. A small real program (encodings Standard: AVR
// instruction set manual) runs on a tiny simulator written for this level: two-stage pipeline, register
// file, ALU flags, stack, I/O registers, pin PB5. The register watch and the oscilloscope follow it.
// An interrupt act shows the Timer0 overflow interrupt (scripted). The layout is functional (Illustrative).
import * as THREE from 'three';
import { makePart } from './common.js';
import { block, tube, Swarm } from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const h2 = (v) => '0x' + (v & 0xff).toString(16).toUpperCase().padStart(2, '0');
const h4 = (v) => '0x' + (v & 0xffff).toString(16).toUpperCase().padStart(4, '0');
const IO = { DDRB: 0x04, PORTB: 0x05, PINB: 0x03 };
const SREG_BITS = ['I', 'T', 'H', 'S', 'V', 'N', 'Z', 'C'];

// The program. Word address, 16-bit encoding, mnemonic, cycles (Standard: instruction set manual, ATmega328P timings).
const PROG = [
  { w: 0xE200, m: 'LDI  r16, 0x20', c: 1, x: (s) => { s.r[16] = 0x20; }, why: 'Load the constant 0x20 (binary 0010 0000: only bit 5 set) into register r16. LDI works only on r16 to r31: the instruction has room for just 4 bits of register number.' },
  { w: 0xB904, m: 'OUT  DDRB, r16', c: 1, x: (s) => { s.io.DDRB = s.r[16]; }, why: 'Copy r16 into DDRB (I/O address 0x04, data address 0x24). Bit 5 = 1 makes PB5 an output: the output driver of leg 19 is now connected.' },
  { w: 0xE71F, m: 'LDI  r17, 0x7F', c: 1, x: (s) => { s.r[17] = 0x7f; }, why: 'r17 = 0x7F = 127, the largest positive number a signed byte can hold.' },
  { w: 0xE021, m: 'LDI  r18, 0x01', c: 1, x: (s) => { s.r[18] = 0x01; }, why: 'r18 = 1.' },
  { w: 0x0F12, m: 'ADD  r17, r18', c: 1, x: (s) => add(s, 17, 18), why: '127 + 1. As unsigned bytes the answer 0x80 = 128 is fine (C = 0). As signed bytes 0x80 means −128: the sum of two positives came out negative, so the ALU sets V (two\'s-complement overflow) and N (bit 7 is 1). H is set because bit 3 carried into bit 4. S = N ⊕ V = 0 says "the true result is not negative". All in one cycle.' },
  { w: 0x9A2D, m: 'SBI  PORTB, 5', c: 2, x: (s) => { s.io.PORTB |= 0x20; }, why: 'Set bit 5 of PORTB (I/O 0x05). The core reads PORTB, sets the bit, and writes it back: two cycles. PB5, leg 19, Arduino pin 13, rises to 5 V and the L LED lights.' },
  { w: 0xD002, m: 'RCALL wait', c: 3, x: (s) => { push(s, s.pc + 1); return 9; }, br: true, why: 'Relative call: push the return address (0x0007) on the stack, two bytes, and jump to "wait". The instruction already fetched (CBI) must be thrown away: a branch costs extra cycles because the pipeline is flushed.' },
  { w: 0x982D, m: 'CBI  PORTB, 5', c: 2, x: (s) => { s.io.PORTB &= ~0x20; }, why: 'Clear bit 5 of PORTB: the pin falls to 0 V. In a real blink the delay between SBI and CBI would be half a second (8 million cycles), not a few.' },
  { w: 0xCFFC, m: 'RJMP 0x0005', c: 2, x: () => 5, br: true, why: 'Relative jump back to SBI: k = −4 words (encoded as 0xFFC in 12 bits). Two cycles: one to compute the target, one to fetch from it.' },
  { w: 0x0000, m: 'wait: NOP', c: 1, x: () => {}, why: 'Do nothing for one cycle (62.5 ns). Arduino\'s delay() is, in the end, loops of instructions like this that burn a known number of cycles, plus Timer0.' },
  { w: 0x9508, m: 'RET', c: 4, x: (s) => pop(s), br: true, why: 'Return: pop two bytes from the stack into the program counter (0x0007) and continue there. Four cycles on the 328P.' },
];

function add(s, d, r) {
  const a = s.r[d], b = s.r[r], R = (a + b) & 0xff;
  const bit = (v, n) => (v >> n) & 1;
  const H = (bit(a, 3) & bit(b, 3)) | (bit(b, 3) & ~bit(R, 3) & 1) | (~bit(R, 3) & 1 & bit(a, 3));
  const Vf = (bit(a, 7) & bit(b, 7) & (~bit(R, 7) & 1)) | ((~bit(a, 7) & 1) & (~bit(b, 7) & 1) & bit(R, 7));
  const N = bit(R, 7), Z = R === 0 ? 1 : 0;
  const C = (bit(a, 7) & bit(b, 7)) | (bit(b, 7) & (~bit(R, 7) & 1)) | ((~bit(R, 7) & 1) & bit(a, 7));
  const S2 = N ^ Vf;
  s.r[d] = R;
  s.sreg = (s.sreg & 0xc0) | (H << 5) | (S2 << 4) | (Vf << 3) | (N << 2) | (Z << 1) | C;
  s.alu = `${h2(a)} + ${h2(b)} = ${h2(R)}`;
}
function push(s, ret) { s.mem[s.sp] = ret & 0xff; s.sp--; s.mem[s.sp] = (ret >> 8) & 0xff; s.sp--; }
function pop(s) { s.sp++; const hi = s.mem[s.sp]; s.sp++; const lo = s.mem[s.sp]; return (hi << 8) | lo; }

function fresh() {
  return { pc: 0, k: 0, cyc: 0, cur: null, r: new Array(32).fill(0), sreg: 0, sp: 0x08ff, mem: {}, io: { DDRB: 0, PORTB: 0, PINB: 0 }, alu: '', pb5: [], marks: [], sync: [0, 0] };
}

// A canvas texture with a few lines of text that can be redrawn.
export function liveBox(w, h, d, color, opts = {}) {
  const c = document.createElement('canvas');
  const ppu = opts.ppu || 64;
  c.width = Math.round(w * ppu); c.height = Math.round(d * ppu);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const top = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 });
  const side = new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(0.5), roughness: 0.6 });
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side, side, top, side, side, side]);
  const ctx = c.getContext('2d');
  m.userData.topMat = top;
  m.userData.draw = (fn) => { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = color; ctx.fillRect(0, 0, c.width, c.height); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 3; ctx.strokeRect(1.5, 1.5, c.width - 3, c.height - 3); fn(ctx, c.width, c.height); tex.needsUpdate = true; };
  m.userData.text = (lines, ink = '#fff') => m.userData.draw((x, W, H) => {
    const n = lines.length; x.textAlign = 'center'; x.textBaseline = 'middle';
    lines.forEach((l, i) => {
      const big = i === 0 && n > 1 ? 0.8 : 1;
      x.font = `${i === n - 1 && n > 1 ? 'bold ' : ''}${Math.min(H / (n + 0.6) * big, W / Math.max(4, l.length * 0.62))}px DejaVu Sans Mono, monospace`;
      x.fillStyle = i === 0 && n > 1 ? 'rgba(255,255,255,.75)' : ink;
      x.fillText(l, W / 2, H * (i + 0.8) / (n + 0.6));
    });
  });
  return m;
}

export function buildCore(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.coreUI || (state.coreUI = { sim: fresh(), run: false, irq: 0 });
  S.run = false; S.irq = 0;
  if (S.snap) { S.sim = S.snap; S.snap = null; } // left during an interrupt: back to the main program
  let sim = S.sim;
  let ui = null;

  const base = block(50, 0.2, 31, '#0f1828', '', ''); base.position.set(2, -0.1, 1.5); group.add(base);
  const put = (m, x, z, h) => { m.position.set(x, h / 2, z); return m; };

  // ---------- Flash with the program listing ----------
  const flash = put(liveBox(11, 0.8, 15, '#1e3a5f', { ppu: 56 }), -17, -1, 0.8);
  add(flash, { id: 'flash', info: 'cpart', extra: 'flash', name: 'Flash (program memory)', drill: 'memories', labelAnchor: V(-5.5, 0.4, -7.5) });
  const drawFlash = () => flash.userData.draw((x, W, H) => {
    const n = PROG.length, lh = (H - 60) / n;
    x.font = 'bold 26px DejaVu Sans, sans-serif'; x.fillStyle = '#93c5fd'; x.textAlign = 'left'; x.fillText('FLASH · word address · code · instruction', 18, 36);
    PROG.forEach((p, i) => {
      const y = 50 + i * lh;
      if (sim.cur && PROG.indexOf(sim.cur) === i) { x.fillStyle = 'rgba(245,158,11,.55)'; x.fillRect(8, y, W - 16, lh - 4); }
      else if (fetchIdx() === i) { x.fillStyle = 'rgba(245,158,11,.18)'; x.fillRect(8, y, W - 16, lh - 4); }
      x.fillStyle = '#e2e8f0'; x.font = `${Math.min(30, lh * 0.55)}px DejaVu Sans Mono, monospace`;
      x.fillText(`${h4(i)}  ${p.w.toString(16).toUpperCase().padStart(4, '0')}  ${p.m}`, 22, y + lh * 0.62);
    });
  });

  // ---------- Fetch / execute / PC ----------
  const pcBox = put(liveBox(4.5, 1.0, 2.6, '#92400e'), -7.5, -7.5, 1.0);
  add(pcBox, { id: 'pc', info: 'cpart', extra: 'pc', name: 'Program counter', labelAnchor: V(0, 0.5, -1.3) });
  const fetchBox = put(liveBox(7, 1.0, 2.6, '#b45309'), -6.3, -3.4, 1.0);
  add(fetchBox, { id: 'fetch', info: 'cpart', extra: 'fetch', name: 'Fetch (next instruction)', labelAnchor: V(-3.5, 0.5, -1.3) });
  const execBox = put(liveBox(7, 1.2, 3.2, '#d97706'), -6.3, 0.6, 1.2);
  add(execBox, { id: 'exec', info: 'cpart', extra: 'exec', name: 'Instruction register + decoder', labelAnchor: V(-3.5, 0.6, 1.6) });

  // ---------- Register file: 32 × 8 bit ----------
  const regs = [];
  for (let i = 0; i < 32; i++) {
    const col = i % 4, row = Math.floor(i / 4);
    const color = i >= 26 ? '#155e75' : i >= 16 ? '#334155' : '#273449';
    const m = put(liveBox(2.6, 0.7, 1.45, color, { ppu: 80 }), 1.2 + col * 2.8, -8 + row * 1.65, 0.7);
    group.add(m); regs.push(m);
  }
  const rfHit = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.75, 13.3), new THREE.MeshBasicMaterial({ visible: false }));
  rfHit.position.set(5.4, 0.38, -2.2);
  add(rfHit, { id: 'regs', info: 'cpart', extra: 'regs', name: 'Register file r0–r31', labelAnchor: V(-5.7, 0.4, -6.7) });

  // ---------- ALU, SREG ----------
  const alu = put(liveBox(5.5, 1.4, 3.6, '#c2410c'), 15, -5, 1.4);
  add(alu, { id: 'alu', info: 'cpart', extra: 'alu', name: 'ALU', labelAnchor: V(0, 0.7, -1.8) });
  const sregB = [];
  for (let i = 0; i < 8; i++) { const m = put(liveBox(1.15, 0.6, 1.4, '#273449', { ppu: 90 }), 11.6 + i * 1.3, 0.2, 0.6); group.add(m); sregB.push(m); }
  const sregHit = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.7, 1.6), new THREE.MeshBasicMaterial({ visible: false })); sregHit.position.set(16.15, 0.35, 0.2);
  add(sregHit, { id: 'sreg', info: 'cpart', extra: 'sreg', name: 'SREG (status flags)', labelAnchor: V(-5.3, 0.4, -0.8) });

  // ---------- Stack pointer and the top of SRAM ----------
  const spBox = put(liveBox(5, 0.9, 2.2, '#0f766e'), 23.5, -8, 0.9);
  add(spBox, { id: 'sp', info: 'cpart', extra: 'sp', name: 'Stack pointer', labelAnchor: V(0, 0.45, -1.1) });
  const stackB = [];
  for (let i = 0; i < 5; i++) { const m = put(liveBox(5, 0.5, 1.3, '#134e4a', { ppu: 80 }), 23.5, -5.4 + i * 1.45, 0.5); group.add(m); stackB.push(m); }
  const stHit = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.6, 7.4), new THREE.MeshBasicMaterial({ visible: false })); stHit.position.set(23.5, 0.3, -2.5);
  add(stHit, { id: 'stack', info: 'cpart', extra: 'stack', name: 'Stack (top of SRAM)', drill: 'memories', labelAnchor: V(2.6, 0.3, 3.7) });

  // ---------- I/O registers of port B, and the pin ----------
  const ioRows = {};
  ['DDRB', 'PORTB', 'PINB'].forEach((n, ri) => {
    ioRows[n] = [];
    for (let b = 0; b < 8; b++) { const m = put(liveBox(1.15, 0.6, 1.3, '#273449', { ppu: 90 }), 6 + (7 - b) * 1.3, 8.2 + ri * 1.9, 0.6); group.add(m); ioRows[n].push(m); }
    const lab = put(liveBox(3.2, 0.3, 1.3, '#0f1828', { ppu: 80 }), 2.3, 8.2 + ri * 1.9, 0.3); group.add(lab);
    lab.userData.text([h2([0x24, 0x25, 0x23][ri]), n], '#cbd5e1');
  });
  const ioHit = new THREE.Mesh(new THREE.BoxGeometry(14, 0.7, 5.6), new THREE.MeshBasicMaterial({ visible: false })); ioHit.position.set(8, 0.35, 10.1);
  add(ioHit, { id: 'io', info: 'cpart', extra: 'io', name: 'Port B registers (DDRB, PORTB, PINB)', labelAnchor: V(-7, 0.35, 2.8) });
  const pin = put(liveBox(3, 0.6, 3, '#9ca3af'), 20, 10, 0.6);
  add(pin, { id: 'pin', info: 'cpart', extra: 'pin', name: 'Leg 19: PB5 (pin 13)', labelAnchor: V(1.5, 0.3, 1.5) });
  const ledMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x000000, transparent: true, opacity: 0.9 });
  const led = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.6, 20), ledMat); led.position.set(24, 0.8, 10);
  const ledG = new THREE.Group(); ledG.add(led);
  add(ledG, { id: 'led', info: 'cpart', extra: 'led', name: '"L" LED', labelAnchor: V(24, 1.6, 10) });

  // ---------- Timer0 (for the interrupt act) ----------
  const t0 = put(liveBox(5, 0.8, 2.6, '#4c1d95'), 23.5, 4.6, 0.8);
  add(t0, { id: 'timer0', info: 'cpart', extra: 'timer0', name: 'Timer0', labelAnchor: V(0, 0.4, 1.3) });

  // ---------- Buses ----------
  const y = 1.45;
  const progBus = [V(-11.5, y, -3.4), V(-9.8, y, -3.4)];
  const progBus2 = [V(-6.3, y, -2.1), V(-6.3, y, -0.9)];
  const dataBus = [V(-2.8, y, 4.4), V(28, y, 4.4)];
  const busG = new THREE.Group();
  busG.add(tube(progBus, 0.22, 0xf59e0b, 0x5a3a00), tube(progBus2, 0.22, 0xf59e0b, 0x5a3a00), tube(dataBus, 0.18, 0x22d3ee, 0x0a4050));
  for (const [a, b] of [[[5.4, 4.6], [5.4, 4.4]], [[15, -3.2], [15, 4.4]], [[23.5, -1.2], [23.5, 4.4]], [[10.5, 7.5], [10.5, 4.4]], [[-6.3, 2.2], [-6.3, 4.4]]]) busG.add(tube([V(a[0], y, a[1]), V(b[0], y, b[1])], 0.12, 0x22d3ee, 0x0a4050));
  busG.add(tube([V(13.6, y, 9.5), V(18.5, y, 10)], 0.14, 0x16a34a, 0x0a3a14));
  add(busG, { id: 'buses', info: 'cpart', extra: 'buses', name: 'Program bus (amber) · data bus (cyan)', label: false });
  const sw = new Swarm(group, 0xffffff, 6, 0.32);

  // ---------- Drawing the state ----------
  function fetchIdx() {
    if (!sim.cur) return sim.pc;
    if (sim.cur.br) return null;
    return sim.pc + 1 < PROG.length ? sim.pc + 1 : null;
  }
  function paint() {
    drawFlash();
    pcBox.userData.text(['PC', h4(sim.pc)]);
    const fi = fetchIdx();
    fetchBox.userData.text(['FETCH', sim.cur?.br && sim.k > 0 ? 'pipeline flushed' : fi === null ? '—' : PROG[fi] ? `${h4(fi)}: ${PROG[fi].m}` : `${h4(fi)}: ${fi === 0x20 ? 'JMP __vector_16' : 'handler'}`], sim.cur?.br && sim.k > 0 ? '#fca5a5' : '#fff');
    execBox.userData.text(['EXECUTE', sim.cur ? `${sim.cur.m}  (${sim.k || sim.cur.c}/${sim.cur.c})` : 'reset']);
    regs.forEach((m, i) => {
      const name = i === 26 ? 'r26 XL' : i === 27 ? 'r27 XH' : i === 28 ? 'r28 YL' : i === 29 ? 'r29 YH' : i === 30 ? 'r30 ZL' : i === 31 ? 'r31 ZH' : `r${i}`;
      m.userData.text([name, h2(sim.r[i])], [16, 17, 18].includes(i) && sim.r[i] ? '#86efac' : '#fff');
    });
    alu.userData.text(['ALU', sim.alu || 'idle']);
    sregB.forEach((m, i) => { const on = (sim.sreg >> (7 - i)) & 1; m.userData.draw((x, W, H) => { x.fillStyle = on ? '#16a34a' : '#273449'; x.fillRect(0, 0, W, H); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `bold ${H * 0.42}px DejaVu Sans Mono`; x.fillText(SREG_BITS[i], W / 2, H * 0.36); x.font = `${H * 0.34}px DejaVu Sans Mono`; x.fillText(String(on), W / 2, H * 0.74); }); });
    spBox.userData.text(['SP', h4(sim.sp)]);
    stackB.forEach((m, i) => { const a = 0x08ff - i; const used = a > sim.sp; m.userData.text([h4(a), used ? h2(sim.mem[a] ?? 0) : '·'], used ? '#5eead4' : '#64748b'); });
    for (const [n, row] of Object.entries(ioRows)) row.forEach((m, b) => { const on = (sim.io[n] >> b) & 1; m.userData.draw((x, W, H) => { x.fillStyle = on ? '#16a34a' : '#273449'; x.fillRect(0, 0, W, H); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `${H * 0.32}px DejaVu Sans Mono`; x.fillText(String(b), W / 2, H * 0.32); x.font = `bold ${H * 0.42}px DejaVu Sans Mono`; x.fillText(String(on), W / 2, H * 0.72); }); });
    const high = (sim.io.DDRB & sim.io.PORTB & 0x20) !== 0;
    pin.userData.text(['PB5', high ? '5 V' : '0 V'], high ? '#facc15' : '#fff');
    ledMat.emissive.setHex(high ? 0xfacc15 : 0x000000);
    t0.userData.text(['TIMER0', S.irq ? `TCNT0 ${h2(S.t0 ?? 0)}` : 'counting']);
  }

  function watchRows() {
    ui.watch.show([
      { name: 'PC', width: 16, value: sim.pc, note: 'word address of the next instruction' },
      { name: 'SP', addr: '0x5E:5D', width: 16, value: sim.sp },
      { name: 'SREG', addr: '0x5F', value: sim.sreg, bits: SREG_BITS },
      { name: 'r16', value: sim.r[16] }, { name: 'r17', value: sim.r[17] }, { name: 'r18', value: sim.r[18] },
      { name: 'DDRB', addr: '0x24', value: sim.io.DDRB }, { name: 'PORTB', addr: '0x25', value: sim.io.PORTB }, { name: 'PINB', addr: '0x23', value: sim.io.PINB, note: 'reads the leg through a 2-flip-flop synchroniser: one cycle late' },
    ], 'Register watch · core');
  }
  function scope() {
    const N = 20, from = Math.max(0, sim.cyc - N);
    const clk = [], pb = [];
    for (let c = from; c < from + N; c++) { clk.push(1, 0); const v = c < sim.cyc ? sim.pb5[c] : null; pb.push(v ?? 0, v ?? 0); }
    const marks = sim.marks.filter((m) => m.to > from).map((m) => ({ from: (Math.max(m.from, from) - from) * 2, to: (Math.min(m.to, from + N) - from) * 2, label: m.label.split(' ')[0] }));
    ui.scope.show({ title: `cycle ${sim.cyc} · ${(sim.cyc * 62.5).toLocaleString('en')} ns`, unit: '62.5 ns per division (16 MHz)', channels: [{ name: 'CLK', color: '#a78bfa', levels: clk, hi: '5 V' }, { name: 'PB5 / D13', color: '#4ade80', levels: pb, hi: '5 V' }], marks });
  }
  function refreshAll() { paint(); if (ui) { watchRows(); scope(); } }

  // ---------- One clock cycle ----------
  function step() {
    if (!sim.cur) { sim.cur = PROG[sim.pc]; sim.k = 0; sim.marks.push({ from: sim.cyc, to: sim.cyc + sim.cur.c, label: sim.cur.m }); }
    sim.k++; sim.cyc++;
    // PINB is sampled through the synchroniser: what the leg showed one cycle ago
    const leg = (sim.io.DDRB & sim.io.PORTB & 0x20) ? 0x20 : 0;
    sim.io.PINB = sim.sync[0]; sim.sync[0] = leg;
    let caption;
    if (sim.k >= sim.cur.c) {
      const was = sim.cur;
      const nx = was.x(sim);
      sim.pc = typeof nx === 'number' ? nx : sim.pc + 1;
      caption = `${was.m}: ${was.why}`;
      sim.pb5.push((sim.io.DDRB & sim.io.PORTB & 0x20) ? 1 : 0);
      sim.cur = null; sim.k = 0;
      sw.start(was.br ? [V(-6.3, 1.8, 0.6), V(-7.5, 1.8, -7.5)] : [V(-6.3, 1.8, 0.6), V(-6.3, 1.8, 4.4), V(10, 1.8, 4.4)], 0.6);
    } else {
      caption = `${sim.cur.m}: cycle ${sim.k} of ${sim.cur.c}. ${sim.cur.br ? 'The instruction fetched behind it is discarded: the pipeline must refill from the new address.' : 'Reading, modifying, writing back.'}`;
      sim.pb5.push((sim.io.DDRB & sim.io.PORTB & 0x20) ? 1 : 0);
      sw.start([V(-11.5, 1.8, -3.4), V(-6.3, 1.8, -3.4), V(-6.3, 1.8, 0.6)], 0.5);
    }
    if (sim.pc >= PROG.length) sim.pc = 5;
    refreshAll();
    ui?.caption(sim.cyc, null, caption, 'Standard');
  }

  // ---------- The Timer0 overflow interrupt (scripted, Standard behaviour) ----------
  const IRQ = [null,
    ['Set-up', 'Suppose the program has executed SEI (SREG bit I = 1) and enabled the Timer0 overflow interrupt (TIMSK0 bit TOIE0 = 1), as Arduino\'s init() does. Timer0 counts one step every 64 clock cycles (prescaler 64): every 4 µs. TCNT0 is now 0xFF.', { tcnt: 0xff, tov: 0, i: 1 }],
    ['Overflow', 'The next timer tick rolls TCNT0 from 0xFF to 0x00. The hardware sets the flag TOV0 in TIFR0. No instruction does this: it is a wire from the counter to a flip-flop. The flag and the enable bit together raise an interrupt request.', { tcnt: 0x00, tov: 1, i: 1 }],
    ['Finish the instruction', 'The core never stops in the middle of an instruction. It completes the one it is executing (say SBI, both of its cycles); only then does it answer. The answer takes at least 4 clock cycles.', { tcnt: 0x00, tov: 1, i: 1 }],
    ['Save and jump', 'In those cycles the core pushes the return address (2 bytes) on the stack, clears I (so the handler is not interrupted in turn), clears TOV0, and loads PC = 0x0020: vector 17 of the vector table at the start of flash, which belongs to TIMER0 OVF. There avr-gcc has placed JMP __vector_16 (3 cycles) to the handler.', { tcnt: 0x01, tov: 0, i: 0, push: true, pc: 0x0020 }],
    ['The handler', 'Arduino\'s handler adds to the millis counter: at 16 MHz an overflow happens every 64 × 256 = 16,384 cycles = 1.024 ms, so millis() gains 1 each time, with a fractional correction every few overflows. The handler saves and restores the registers it uses (PUSH/POP), including SREG.', { tcnt: 0x0a, tov: 0, i: 0, pc: 0x0400 }],
    ['RETI', 'RETI (4 cycles) pops the return address into PC and sets I again. The main program continues exactly where it was, unaware, apart from the few microseconds lost. This is why a long interrupt handler makes delay() and millis() less accurate.', { tcnt: 0x0c, tov: 0, i: 1, pop: true }],
  ];
  function irqStep() {
    S.irq = (S.irq + 1) % IRQ.length;
    if (S.irq === 1) S.snap = { ...sim, r: sim.r.slice(), mem: { ...sim.mem }, io: { ...sim.io }, pb5: sim.pb5.slice(), marks: sim.marks.map((m) => ({ ...m })), sync: sim.sync.slice() }; // the program resumes from here afterwards
    if (!S.irq) { S.t0 = 0; endIrq(); refreshAll(); ui.caption(0); ui.toast('Interrupt finished; back to stepping the program.'); t0.userData.topMat.emissive.setHex(0); return; }
    const [name, text, st] = IRQ[S.irq];
    S.t0 = st.tcnt;
    sim.sreg = st.i ? (sim.sreg | 0x80) : (sim.sreg & 0x7f);
    if (st.push) { S.savedPc = sim.pc; push(sim, sim.pc); sim.pc = st.pc; }
    else if (st.pop) { sim.pc = pop(sim); }
    else if (st.pc) sim.pc = st.pc;
    paint();
    t0.userData.topMat.emissive.setHex(S.irq <= 2 ? 0x2e1065 : 0);
    ui.watch.show([
      { name: 'TCNT0', addr: '0x46', value: st.tcnt },
      { name: 'TIFR0', addr: '0x35', value: st.tov, bits: ['', '', '', '', '', 'OCF0B', 'OCF0A', 'TOV0'] },
      { name: 'TIMSK0', addr: '0x6E', value: 1, bits: ['', '', '', '', '', 'OCIE0B', 'OCIE0A', 'TOIE0'] },
      { name: 'SREG', addr: '0x5F', value: sim.sreg, bits: SREG_BITS },
      { name: 'PC', width: 16, value: sim.pc }, { name: 'SP', addr: '0x5E:5D', width: 16, value: sim.sp },
    ], 'Register watch · interrupt');
    ui.caption(S.irq, IRQ.length - 1, `${name}. ${text}`, 'Standard');
  }

  // Leave the interrupt: the main program continues exactly where it was (RETI restored PC and SP).
  function endIrq() { if (S.snap) { S.sim = sim = S.snap; S.snap = null; } S.irq = 0; t0.userData.topMat.emissive.setHex(0); }

  let acc = 0;
  const update = (dt, viewer) => {
    let moved = sw.update(dt);
    if (S.run) { acc += dt; if (acc > 0.7) { acc = 0; step(); moved = true; } }
    if (moved) viewer.invalidate();
    return moved || S.run;
  };
  const act = (id, u) => {
    ui = u;
    if (S.irq && id !== 'irq') { endIrq(); refreshAll(); }
    if (id === 'step') { S.run = false; step(); }
    else if (id === 'run') { S.run = !S.run; u.toast(S.run ? 'Running: about one clock cycle every 0.7 s (the real chip does 16 million per second).' : 'Paused.'); }
    else if (id === 'reset') { S.run = false; S.sim = sim = fresh(); refreshAll(); u.caption(1, -1, 'Reset: PC = 0x0000, SP = 0x08FF (the top of SRAM), all I/O registers 0, so every pin is an input. (In a real sketch, address 0 holds the interrupt vector table and a jump to the start-up code; this small program sits at 0 to keep it readable.)', 'Standard'); }
    else if (id === 'irq') { S.run = false; irqStep(); }
  };
  const init = (u) => { ui = u; refreshAll(); };
  return { key: 'core', group, parts, frameScale: 0.9, viewDir: V(0, 1, 0.62), initialExplode: 0, update, act, init, stop: () => { S.run = false; sw.stop(); } };
}

export const COREINFO = {
  levelInfo(level) {
    if (level !== 'core') return null;
    return {
      title: 'AVR core', subtitle: '8-bit RISC · 32 registers · 2-stage pipeline · 16 MHz · layout Illustrative', badge: 'Standard', noScale: true,
      what: 'The processor of the ATmega328P. Every clock cycle it executes one instruction while it fetches the next one from flash (a two-stage pipeline). Instructions work on 32 general registers of 8 bits; the ALU (arithmetic-logic unit) computes, and the status register SREG records what kind of result came out. Port and peripheral registers are reached over the 8-bit data bus.',
      why: 'The AVR was designed (around 1996) to be a good target for C compilers: many registers so that variables stay out of memory, simple fixed-length instructions so that most finish in one cycle. That is why 16 MHz gives close to 16 million instructions per second.',
      deeper: [
        'Press "Step one clock cycle" and watch the listing on the flash, the registers, the flags, the stack, PORTB and the pin. The register watch (bottom right) and the oscilloscope (bottom left) follow every cycle.',
        'Watch the ADD: 0x7F + 0x01 sets V and N but not C, the difference between signed and unsigned overflow.',
        'Watch RCALL and RET: the return address goes onto the stack at the top of SRAM, and SP moves down by 2, then back.',
        'r26 to r31 (blue) double as three 16-bit pointers X, Y and Z, used to address memory (Z also reads tables from flash with LPM).',
        'The program is real AVR machine code (encodings from the AVR instruction set manual); the simulator that runs it here is a small teaching model, not the chip. In step 4 the Bench will run whole compiled sketches on a cycle-accurate simulator (avr8js).',
      ],
      facts: [['Registers', '32 × 8 bit (r0–r31)'], ['Pointers', 'X = r27:r26, Y = r29:r28, Z = r31:r30'], ['Instructions', '131, 16-bit words (some 32-bit)'], ['Pipeline', '2 stages: fetch, execute'], ['Clock', '16 MHz = 62.5 ns per cycle'], ['SREG', 'I T H S V N Z C'], ['Interrupt response', '≥ 4 cycles']],
      actions: [['step', '▸ Step one clock cycle'], ['run', '▶ Run / pause'], ['reset', '⟲ Reset the core'], ['irq', '⚡ Timer0 overflow interrupt (6 steps)']],
      space: 'A single charged particle can flip a bit in the register file or the program counter, sending the program astray. Simple cores like the AVR are easy to protect: the watchdog timer resets the chip if the program stops "kicking" it, and radiation-tolerant versions add triple modular redundancy (three copies of each flip-flop, voting).',
    };
  },
  PARTS: {
    cpart: (s, id) => {
      const T = {
        flash: ['Flash: the program', 'Word address, machine code, instruction', 'Each line is one 16-bit instruction word. The amber bar is the instruction executing; the pale bar is the one being fetched at the same time.', 'Fetching from a separate program memory every cycle is the Harvard architecture at work.', 'Standard'],
        pc: ['Program counter (PC)', '14 bits used (16 K words)', 'Holds the word address of the next instruction to fetch. It counts up by one each instruction, or is loaded with a new address by jumps, calls, returns and interrupts.', 'It is the core\'s "where am I" register.', 'Standard'],
        fetch: ['Fetch stage', 'the next instruction word', 'While one instruction executes, the next word is already being read from flash. After a jump, that word was the wrong one and is thrown away: this "pipeline flush" is why jumps take 2 or more cycles.', 'Overlapping fetch and execute nearly doubles the speed for straight-line code.', 'Standard'],
        exec: ['Instruction register and decoder', 'the instruction being executed', 'The decoder turns the 16-bit word into control signals: which registers to read, what the ALU should do, where the result goes.', 'Fixed-length 16-bit words make decoding simple and fast (compare the 1-to-15-byte x86 instructions of CPU-3D).', 'Standard'],
        regs: ['Register file', 'r0 to r31, 8 bits each', 'Thirty-two small, very fast storage cells wired directly to the ALU. An ALU instruction reads two registers and writes one, all in one cycle.', 'Most AVR instructions work only on registers; memory is reached with separate load/store instructions (LD, ST, LDS, STS): a "load-store" (RISC) design.', 'Standard'],
        alu: ['ALU', 'arithmetic-logic unit', 'Adds, subtracts, ANDs, ORs, shifts and compares 8-bit numbers, and reports what happened in SREG. The gates level (step 5) builds its adder from logic gates.', 'Every calculation of your sketch passes through here, 8 bits at a time: a 32-bit long addition takes four ADD/ADC instructions.', 'Standard'],
        sreg: ['Status register SREG', 'I T H S V N Z C · data address 0x5F', 'I: interrupts enabled. T: a bit store for BLD/BST. H: half carry (from bit 3). S = N ⊕ V: the true sign. V: two\'s-complement overflow. N: negative (bit 7). Z: zero. C: carry (unsigned overflow).', 'Branch instructions (BREQ, BRNE, BRLT ...) test these flags: it is how an "if" works.', 'Standard'],
        sp: ['Stack pointer SP', 'data addresses 0x5D (SPL) and 0x5E (SPH)', 'Points to the next free byte of the stack. It starts at the top of SRAM (0x08FF) and moves down as return addresses and saved registers are pushed.', 'Calls, interrupts and local variables all live on the stack.', 'Standard'],
        stack: ['Stack', 'the top of SRAM, growing downwards', 'The five highest SRAM bytes. After RCALL they hold the return address, high byte at the lower address.', 'If the stack grows down into your global variables (too deep a recursion, too large a local array), the sketch crashes strangely: the memories level shows this.', 'Standard'],
        io: ['Port B registers', 'DDRB 0x24 · PORTB 0x25 · PINB 0x23', 'Three 8-bit registers, one bit per leg of port B. DDRB: 1 = output. PORTB: output level (or pull-up for an input). PINB: the level actually on the leg, read through a synchroniser. Writing 1 to a PINB bit toggles the PORTB bit.', 'This is all digitalWrite and pinMode really do, after many checks.', 'Standard'],
        pin: ['Leg 19: PB5', 'Arduino pin 13 · SCK', 'The leg itself. When DDRB bit 5 and PORTB bit 5 are both 1, its output driver connects it to 5 V.', 'The voltage on this leg is the physical result of the bit.', 'Standard'],
        led: ['"L" LED', 'on the board, via the LMV358 buffer', 'Lights when PB5 is high.', 'The visible end of the whole chain.', 'Standard'],
        timer0: ['Timer0', '8-bit counter · TCNT0 at 0x46', 'Counts clock ticks after a prescaler. On the Uno it runs millis(), micros() and delay(), and PWM on pins 5 and 6.', 'Hardware that keeps time while the core does other work (step 4 opens it).', 'Standard'],
        buses: ['Buses', 'program (16 bit) and data (8 bit)', 'Separate wires for instructions and for data.', 'So that fetch and execute can overlap.', 'Standard'],
      }[id];
      return { title: T[0], subtitle: T[1], badge: T[4], what: T[2], why: T[3] };
    },
  },
};
