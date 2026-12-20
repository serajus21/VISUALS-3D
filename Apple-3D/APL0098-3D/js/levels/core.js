// Level 3: the ARM1176JZF-S core as its pipeline (a functional diagram, not a floorplan).
// Eight stages: Fe1 Fe2 De Iss, then three pipes: ALU (Sh ALU Sat WBex), multiply (MAC1-3) and
// load/store (ADD DC1 DC2 WBls). A small loop runs through it cycle by cycle; at the loop's end the
// static predictor guesses wrongly and the pipeline is flushed.
import * as THREE from 'three';
import { makePart } from './common.js';
import { V, block } from './kit.js';
import { APL } from '../data/apl.js';
import { mmTexture } from '../util/textures.js';

// Stage positions (diagram units). Standard: stage names from Arm's ARM1176JZF-S manual (via 7-cpu.com).
const ST = {
  Fe1: [-10, 0], Fe2: [-7.4, 0], De: [-4.8, 0], Iss: [-2.2, 0],
  Sh: [0.6, -2.6], ALU: [3.2, -2.6], Sat: [5.8, -2.6], WBex: [8.4, -2.6],
  MAC1: [0.6, 0], MAC2: [3.2, 0], MAC3: [5.8, 0],
  ADD: [0.6, 2.6], DC1: [3.2, 2.6], DC2: [5.8, 2.6], WBls: [8.4, 2.6],
};
const FRONT = ['Fe1', 'Fe2', 'De', 'Iss'];
const PATH = { ALU: [...FRONT, 'Sh', 'ALU', 'Sat', 'WBex'], MAC: [...FRONT, 'MAC1', 'MAC2', 'MAC3', 'WBex'], LS: [...FRONT, 'ADD', 'DC1', 'DC2', 'WBls'] };
// When a result can be forwarded to a waiting instruction (Illustrative simplification of the manual's rules).
const READY = { ALU: 'ALU', MAC: 'MAC3', LS: 'DC2' };

const LOOP = [
  { op: 'LDR r2, [r0], #4', pipe: 'LS', dst: 'r2', src: ['r0'], c: '#06b6d4', note: 'load the next number' },
  { op: 'ADD r1, r1, r2', pipe: 'ALU', dst: 'r1', src: ['r1', 'r2'], c: '#f59e0b', note: 'add it to the sum' },
  { op: 'MUL r3, r2, r2', pipe: 'MAC', dst: 'r3', src: ['r2'], c: '#8b5cf6', note: 'square it' },
  { op: 'SUBS r4, r4, #1', pipe: 'ALU', dst: 'r4', src: ['r4'], c: '#f59e0b', note: 'count down' },
  { op: 'BNE loop', pipe: 'ALU', src: ['r4'], branch: true, c: '#ef4444', note: 'go back if not zero' },
];
const AFTER = [
  { op: 'STR r1, [r5]', pipe: 'LS', src: ['r1', 'r5'], c: '#06b6d4' },
  { op: 'MOV r0, #0', pipe: 'ALU', dst: 'r0', src: [], c: '#f59e0b' },
  { op: 'BX lr', pipe: 'ALU', src: ['lr'], c: '#ef4444' },
];

export const COREINFO = {
  levelInfo(level) {
    if (level !== 'core') return null;
    return {
      title: 'ARM1176JZF-S core', subtitle: `one in-order core · 8-stage pipeline · ${APL.mhz} MHz · functional diagram`, badge: 'Standard', noScale: true,
      what: 'The pipeline of the iPhone\'s only CPU core, laid out from left (fetch) to right (write-back). Every instruction passes Fe1, Fe2 (fetch from the instruction cache), De (decode) and Iss (read registers, issue), then takes one of three pipes: the ALU pipe for arithmetic and branches, the multiply pipe (MAC1–3), or the load/store pipe that reaches the data cache (ADD, DC1, DC2).',
      why: 'A pipeline is an assembly line: each stage does a small part of the work, so a new instruction can start every clock even though each takes 8 clocks to finish. More, shorter stages allow a faster clock; ARM11 went from ARM9\'s 5 stages to 8 to reach several hundred MHz in a phone\'s power budget.',
      deeper: [
        'Press "Run the loop": a five-instruction loop that sums and squares numbers from memory. Watch one instruction start every cycle, and the ADD wait (a "stall") for the LDR\'s data.',
        'Press "The loop ends" to see a branch misprediction: the predictor guessed "go back" (backward branches usually do), the guess was wrong, and every instruction fetched behind the branch is thrown away.',
        'Compared with your i5\'s Willow Cove: that core decodes 5 instructions a cycle and keeps 352 in flight, out of order (CPU-3D). This one issues 1 per cycle, in order. Yet the instruction set is the ancestor of the M1\'s: Arm.',
        'J = Jazelle (runs Java bytecode directly), Z = TrustZone (a hardware "secure world"), F = the VFP floating-point coprocessor.',
      ],
      facts: [['Pipeline', '8 stages, single issue (Standard)'], ['Branch target cache', '128 entries (Typical)'], ['Return stack', '3 entries (Typical)'], ['Mispredict cost', '≈ 6 cycles (Typical, 7-cpu.com)'], ['L1 I / D', '16 KB + 16 KB, 4-way, 32 B lines (Typical)'], ['TLBs', '10-entry micro, 64-entry main (Typical)'], ['ISA', 'ARMv6 + Thumb (Standard)']],
      html: '<h3>Compared</h3><table><tr><td></td><td>Issue</td><td>Order</td></tr><tr><td>ARM1176 (here)</td><td>1</td><td>in order</td></tr><tr><td>Your Willow Cove</td><td>5</td><td>out of order</td></tr><tr><td>M1 Firestorm</td><td>8</td><td>out of order</td></tr><tr><td>Your ATmega328P</td><td>1</td><td>2-stage</td></tr></table>',
      actions: [['run', '▶ Run the loop (press again to pause)'], ['step', '⏭ One cycle'], ['exit', '⤳ The loop ends: a mispredicted branch']],
      space: 'Simple in-order pipelines are favoured in space: their timing is predictable for real-time control, and there is far less hidden state (no large reorder buffers) for a particle to corrupt. The LEON3 and LEON4 cores flown by ESA are of exactly this kind: 7-stage, in-order, single-issue.',
    };
  },
  PARTS: {
    stage: (s, k) => STAGEINFO[k] || STAGEINFO.exec,
    unit: (s, k) => UNITINFO[k],
    token: (s, k) => ({ title: k.op, subtitle: k.note || 'an instruction', badge: 'Illustrative', what: `One ARM instruction travelling the pipeline, in the ${k.pipe === 'LS' ? 'load/store' : k.pipe === 'MAC' ? 'multiply' : 'ALU'} pipe.`, why: 'Every instruction is 4 bytes in ARM state (2 in Thumb), so fetching and decoding are simple and regular.', facts: [] }),
  },
};

const STAGEINFO = {
  Fe1: { title: 'Fe1 · fetch 1', badge: 'Standard', what: 'Sends the address to the instruction cache, and looks it up in the branch target cache at the same time.', why: 'Starting the cache read and the branch guess together hides their delay.' },
  Fe2: { title: 'Fe2 · fetch 2', badge: 'Standard', what: 'Receives the instruction from the cache; the branch predictor decides where to fetch next.', why: 'Two fetch stages let the cache take two clocks at a higher frequency.' },
  De: { title: 'De · decode', badge: 'Standard', what: 'Works out what the instruction is (ARM, Thumb or Jazelle) and which registers it needs.', why: 'Fixed 4-byte ARM instructions decode in one stage, unlike x86.' },
  Iss: { title: 'Iss · issue', badge: 'Standard', what: 'Reads the registers and sends the instruction into one of the three pipes, or holds it if an input is not ready.', why: 'In order: if this instruction must wait, everything behind it waits too. That is the price of simplicity.' },
  exec: { title: 'Execution stage', badge: 'Standard', what: 'ALU pipe: Sh (shift), ALU (arithmetic, branch resolved here), Sat (saturate), WBex (write back). Multiply: MAC1–3. Load/store: ADD (address), DC1–DC2 (data cache), WBls (write back).', why: 'Separate pipes let a multiply or a load proceed while the next ALU instruction starts.' },
};
const UNITINFO = {
  icache: { title: 'L1 instruction cache', subtitle: '16 KB, 4-way, 32-byte lines', badge: 'Typical', what: 'Holds the instructions the core is about to run.', why: 'A hit feeds Fe1/Fe2 every clock; a miss waits about 75 cycles for the memory on top of the stack.' },
  btac: { title: 'Branch prediction', subtitle: '128-entry branch target cache · 3-entry return stack', badge: 'Typical', what: 'Dynamic prediction from a 128-entry table with 2-bit counters; if a branch is not in it, a static rule: backward branches (loops) taken, forward not taken. The return stack remembers 3 return addresses for function calls.', why: 'A branch is resolved only in the ALU stage, 6 stages after fetch; without guessing, every branch would cost those cycles.' },
  regs: { title: 'Register file', badge: 'Standard', what: '16 visible 32-bit registers (r0–r15) plus banked copies for interrupt and secure modes.', why: 'Read at Iss, written at WBex and WBls; forwarding paths pass results directly to waiting instructions before they are written.' },
  dcache: { title: 'L1 data cache', subtitle: '16 KB, 4-way, 32-byte lines', badge: 'Typical', what: 'Read in DC1 and DC2. The micro-TLB (10 entries) and main TLB (64) translate virtual to physical addresses.', why: 'Loads find their data here in 2 stages; otherwise ≈ 75 cycles to memory.' },
  vfp: { title: 'VFP11 coprocessor', badge: 'Standard', what: 'Floating-point unit with its own pipelines (multiply-add, divide/square root, load/store) and 32 single-precision registers.', why: 'Hardware fractions for games and audio; it runs beside the integer pipes.' },
};

function tokenTex(text, color) {
  return mmTexture(2.2, 0.9, 120, (ctx, W, H) => {
    ctx.fillStyle = color; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,.96)';
    let fs = 0.32; ctx.font = `bold ${fs}px DejaVu Sans Mono, monospace`;
    const w = ctx.measureText(text).width; if (w > W * 0.92) { fs *= W * 0.92 / w; ctx.font = `bold ${fs}px DejaVu Sans Mono, monospace`; }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, W / 2, H / 2);
  });
}

export function buildCore(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.coreUI || (state.coreUI = { running: false });
  const H = 0.4;

  for (const [k, [x, z]] of Object.entries(ST)) {
    const col = FRONT.includes(k) ? '#475569' : k.startsWith('MAC') ? '#6d28d9' : ['ADD', 'DC1', 'DC2', 'WBls'].includes(k) ? '#0e7490' : '#b45309';
    const b = block(2.3, H, 1.9, col, k, '');
    b.position.set(x, H / 2, z);
    add(b, { id: k, info: 'stage', extra: FRONT.includes(k) ? k : 'exec', name: k, label: false });
  }
  const unit = (k, w, d, x, z, col, text, sub) => {
    const b = block(w, H * 0.8, d, col, text, sub); b.position.set(x, H * 0.4, z);
    add(b, { id: k, info: 'unit', extra: k, name: text, labelAnchor: V(-w / 2, H, -d / 2) });
  };
  unit('icache', 4.9, 1.6, -8.7, -2.8, '#92400e', 'L1 I-cache 16 KB', '');
  unit('btac', 4.9, 1.6, -8.7, 2.8, '#7f1d1d', 'Branch predictor', 'BTAC 128 · stack 3');
  unit('regs', 2.3, 1.6, -2.2, -2.8, '#334155', 'Registers', 'r0–r15');
  unit('dcache', 4.9, 1.6, 4.5, 5.2, '#155e75', 'L1 D-cache 16 KB', 'micro-TLB · TLB');
  unit('vfp', 4.9, 1.6, 4.5, -5.2, '#3f3f46', 'VFP11', 'floating point');

  // Instruction tokens
  const texCache = {};
  const tokGeo = new THREE.BoxGeometry(2.0, 0.28, 0.8);
  const live = [];   // {ins, k (index in path), mesh, flushed}
  let pc = 0, iter = 0, cycle = 0, exitMode = false, after = 0, flushAt = -1, stallNote = '';
  const mkTok = (ins) => {
    const key = ins.op;
    texCache[key] = texCache[key] || tokenTex(ins.op, ins.c);
    const side = new THREE.MeshStandardMaterial({ color: new THREE.Color(ins.c).multiplyScalar(0.6) });
    const top = new THREE.MeshStandardMaterial({ map: texCache[key], emissive: 0x000000 });
    const m = new THREE.Mesh(tokGeo, [side, side, top, side, side, side]);
    group.add(m);
    const [x, z] = ST.Fe1; m.position.set(x, H + 0.2, z);
    return m;
  };
  const reset = () => {
    live.forEach((t) => group.remove(t.mesh)); live.length = 0;
    pc = 0; iter = 0; cycle = 0; after = 0; flushAt = -1;
  };

  const occupied = (name, except) => live.some((t) => t !== except && !t.flushed && PATH[t.ins.pipe][t.k] === name);
  function stepCycle() {
    cycle++;
    stallNote = '';
    // drop flushed tokens from the last cycle
    for (let i = live.length - 1; i >= 0; i--) if (live[i].flushed) { group.remove(live[i].mesh); live.splice(i, 1); }
    // oldest first
    for (let i = 0; i < live.length; i++) {
      const t = live[i], path = PATH[t.ins.pipe];
      if (t.flushed) continue;
      if (t.k === path.length - 1) { t.done = true; continue; }
      const next = path[t.k + 1];
      if (occupied(next, t)) { if (path[t.k] === 'Iss') stallNote = stallNote || `${t.ins.op} waits: its stage ahead is busy.`; continue; }
      if (path[t.k] === 'Iss') {
        const wait = live.slice(0, i).find((p) => !p.done && p.ins.dst && t.ins.src.includes(p.ins.dst) && PATH[p.ins.pipe].indexOf(READY[p.ins.pipe]) > p.k);
        if (wait) { stallNote = `Stall: ${t.ins.op} waits in Iss for the result of ${wait.ins.op}. Everything behind it waits too (in order).`; continue; }
      }
      t.k++;
      // branch resolved in the ALU stage
      if (t.ins.branch && PATH.ALU[t.k] === 'ALU' && t.wrong) {
        live.slice(i + 1).forEach((y) => { y.flushed = true; y.mesh.material[2].emissive.setHex(0x7f1d1d); });
        flushAt = cycle;
        stallNote = 'MISPREDICTED. The branch, resolved now in the ALU stage, does NOT go back: the loop is over. The predictor had guessed "taken" (backward branch). Every instruction fetched behind it (red) is thrown away, and fetching restarts after the loop.';
        pc = -1; after = 0;
      }
    }
    for (let i = live.length - 1; i >= 0; i--) if (live[i].done) { group.remove(live[i].mesh); live.splice(i, 1); }
    // fetch
    if (!occupied('Fe1')) {
      let ins;
      if (pc >= 0) { ins = LOOP[pc]; const isBr = ins.branch; pc = (pc + 1) % LOOP.length; if (isBr) iter++; }
      else if (after < AFTER.length) ins = AFTER[after++];
      if (ins) {
        const t = { ins, k: 0, mesh: mkTok(ins) };
        if (ins.branch && exitMode && iter >= 2) t.wrong = true;
        live.push(t);
      }
    }
    if (!stallNote && flushAt > 0 && cycle - flushAt < 6) stallNote = `Refilling the pipeline after the flush: cycle ${cycle - flushAt} of about 6 lost (Typical, 7-cpu.com).`;
    const msg = stallNote || 'One new instruction enters Fe1 each cycle; up to 8 are in flight, each in its own stage. Click a stage to read what it does.';
    S.ui?.caption(cycle, null, msg, stallNote.startsWith('MIS') ? 'Typical' : 'Illustrative');
  }

  let acc = 0, vref = null;
  const tmp = new THREE.Vector3();
  const update = (dt, viewer) => {
    vref = viewer;
    let moved = false;
    if (S.running) { acc += dt; if (acc > 0.9) { acc = 0; stepCycle(); } moved = true; }
    for (const t of live) {
      const [x, z] = ST[PATH[t.ins.pipe][t.k]];
      tmp.set(x, H + 0.2 + (t.flushed ? 0.5 : 0), z);
      if (t.mesh.position.distanceToSquared(tmp) > 1e-5) { t.mesh.position.lerp(tmp, Math.min(1, dt * 9)); moved = true; }
    }
    if (moved) viewer.invalidate();
    return moved;
  };
  const act = (id, ui) => {
    S.ui = ui;
    if (id === 'run') { S.running = !S.running; if (S.running && !live.length) { reset(); exitMode = false; } ui.toast(S.running ? 'Running: one clock every 0.9 s (the real core does 412 million a second).' : 'Paused.'); }
    if (id === 'step') { S.running = false; stepCycle(); }
    if (id === 'exit') { reset(); exitMode = true; S.running = true; ui.toast('Two trips round the loop, then the counter reaches zero and the branch falls through.'); }
    vref?.invalidate();
  };
  const init = (ui) => { S.ui = ui; S.running = false; };
  const stop = () => { S.running = false; };

  return { key: 'core', group, parts, frameScale: 0.8, viewDir: V(0, 1.15, 0.75), initialExplode: 0, update, act, init, stop };
}
