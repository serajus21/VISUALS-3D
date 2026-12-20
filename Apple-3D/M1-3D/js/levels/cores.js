// Step 4: a CPU core, drawn as a functional diagram (not a floorplan): Firestorm or Icestorm,
// with your i5's Willow Cove as an optional ghost for comparison, and an x86 vs Arm decode demonstration.
import * as THREE from 'three';
import { makePart } from './common.js';
import { V, block, along } from './kit.js';

// Typical: AnandTech (A14/M1 deep dive), Dougall Johnson (Firestorm/Icestorm measurements), CPU-3D (Willow Cove).
export const CORE = {
  fs: { name: 'Firestorm', decode: 8, window: 630, int: 6, ls: 4, fp: 4, l1i: 192, l1d: 128, l2: '12 MB shared by 4', ghz: 3.2,
    decodeNote: '8 instructions per cycle (AnandTech)', windowNote: '≈ 630 instructions (AnandTech); Dougall Johnson measures ≈ 623 renames and ≈ 330 retire groups' },
  is: { name: 'Icestorm', decode: 4, window: 111, int: 3, ls: 2, fp: 2, l1i: 128, l1d: 64, l2: '4 MB shared by 4', ghz: 2.06,
    decodeNote: 'drawn 4 wide (Illustrative): it retires up to 4 per cycle (Dougall Johnson); its decode width is not published', windowNote: '≈ 111 renames in flight (Dougall Johnson)' },
};
const WC = { decode: 5, window: 352, ports: 10 };   // your i5's Willow Cove (CPU-3D)

export const COREINFO = {
  levelInfo(level, s, st) {
    if (level !== 'firestorm') return null;
    const c = CORE[st.core || 'fs'];
    const fs = (st.core || 'fs') === 'fs';
    return {
      title: `${c.name} core`, subtitle: `${fs ? 'performance' : 'efficiency'} core · up to ${c.ghz} GHz · functional diagram, not to scale`, badge: 'Typical', noScale: true,
      what: `One ${c.name} core drawn as its stages, from the back (instructions arrive) to the front (results). Each lane is a path for one instruction per clock: ${c.decode} decoders, a window of ${c.window} instructions waiting or in flight, and ${c.int} integer, ${c.ls} load/store and ${c.fp} floating-point/SIMD units. The width of the window bar is drawn in proportion to its size.`,
      why: fs
        ? 'Apple chose to be very wide rather than very fast in clock: doing 8 things per cycle at 3.2 GHz instead of 4 or 5 per cycle at higher clocks. Power rises steeply with clock (more voltage is needed), so width is the more efficient way to speed.'
        : 'A narrow core with a short window does far less speculative work and leaks less, so it does light work for about a tenth of the power (Apple). Most of the time, a Mac runs on these.',
      deeper: [
        `Decode: ${c.decodeNote}.`, `Window: ${c.windowNote}.`,
        'Why can Arm be so wide? Every Arm64 instruction is exactly 4 bytes, so the decoders know where each instruction begins without looking at the others. An x86 instruction is 1 to 15 bytes; its length must be worked out before the next one can be found. Press "x86 vs Arm decode".',
        'Press "Your i5 beside it" to see Willow Cove\'s width as grey ghosts: 5 decoders (1 complex + 4 simple), a 352-entry window, 10 ports (CPU-3D).',
      ],
      facts: [['Decode width', `${c.decode}${fs ? '' : ' (Illustrative)'}`], ['Window', `≈ ${c.window}`], ['Integer units', c.int], ['Load/store units', c.ls], ['FP/SIMD units (128-bit)', c.fp], ['L1 instruction', `${c.l1i} KB`], ['L1 data', `${c.l1d} KB`], ['L2', c.l2], ['Clock', `${c.ghz} GHz`]],
      html: `<h3>Compared</h3><table><tr><td></td><td>Decode</td><td>Window</td></tr><tr><td>Firestorm</td><td>8</td><td>≈630</td></tr><tr><td>Icestorm</td><td>≈4</td><td>≈111</td></tr><tr><td>Your Willow Cove</td><td>5</td><td>352</td></tr></table>`,
      actions: [['swap', fs ? '⇄ Show an Icestorm (efficiency) core' : '⇄ Show a Firestorm (performance) core'], ['ghost', '◌ Your i5 beside it (Willow Cove)'], ['decode', '▤ x86 vs Arm decode']],
      space: 'Wide out-of-order cores hold hundreds of instructions in flight in large register files and queues; every bit of that state can be upset by radiation. Space processors usually prefer simpler in-order cores (such as the LEON family on many European spacecraft), trading speed for predictability and easier protection.',
    };
  },
  PARTS: {
    stage: (s, k) => ({
      l1i: { title: 'L1 instruction cache', badge: 'Typical', what: 'Holds the instructions the core is about to run.', why: 'Fetching from here takes a few cycles; from DRAM, hundreds.' },
      bp: { title: 'Branch predictor', badge: 'Illustrative', what: 'Guesses which way each branch will go, so fetching can continue without waiting.', why: 'With hundreds of instructions in flight, a wrong guess throws away much work (CPU-3D showed a misprediction). Its design is not published.' },
      dec: { title: 'Decoders', badge: 'Typical', what: 'Turn each 4-byte Arm instruction into the core\'s internal operations.', why: 'Width here sets the ceiling on how many instructions per clock the core can ever sustain.' },
      ren: { title: 'Rename and dispatch', badge: 'Typical', what: 'Gives each result a fresh physical register, removing false dependences, then places the operations in the window.', why: 'Without renaming, instructions that merely reuse a register name would have to wait for each other.' },
      win: { title: 'Out-of-order window', badge: 'Typical', what: 'Instructions waiting for their inputs, or executing, or finished and waiting to retire in order.', why: 'A large window lets the core look far ahead for independent work while a slow load (a cache miss) is outstanding.' },
      int: { title: 'Integer units', badge: 'Typical', what: 'Add, subtract, compare, shift; some also branch, multiply or divide.', why: 'The everyday arithmetic of programs.' },
      ls: { title: 'Load/store units', badge: 'Typical', what: 'Calculate addresses and move data between registers and the L1 data cache.', why: 'Programs touch memory constantly; several units allow several loads per cycle.' },
      fp: { title: 'FP / SIMD units', badge: 'Typical', what: '128-bit NEON units: four 32-bit numbers at once, or floating-point arithmetic.', why: 'Media, graphics and maths work on many numbers the same way.' },
      l1d: { title: 'L1 data cache', badge: 'Typical', what: 'The core\'s own data cache; a hit takes 3 cycles on Firestorm (AnandTech).', why: 'The first and fastest place loads look.' },
    }[k]),
  },
};

export function buildCores(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const key = state.core || (state.core = 'fs');
  const c = CORE[key];
  const S = state.coreUI || (state.coreUI = { ghost: false, decode: false });
  const H = 0.5;
  const row = (k, w, z, color, text, sub, x = 0, grid) => {
    const b = block(w, H, 2.2, color, text, sub, grid ? { grid } : {}); b.position.set(x, H / 2, z);
    add(b, { id: `${k}${x}`, info: 'stage', extra: k, name: text, label: false });
    return b;
  };
  // back row
  row('l1i', 9, -9, '#b45309', `L1 instruction cache · ${c.l1i} KB`, '', -2.5);
  row('bp', 4.5, -9, '#78350f', 'Branch predictor', '', 5);
  // decoders: one block per lane
  const laneW = 1.5, laneX = (i, n) => (i - (n - 1) / 2) * (laneW + 0.3);
  for (let i = 0; i < c.decode; i++) row('dec', laneW, -5.5, '#d97706', 'DEC', '', laneX(i, c.decode));
  row('ren', 15, -2.2, '#92400e', 'Rename and dispatch', `${c.decode} per cycle`);
  const winW = Math.max(4, c.window / 630 * 18);
  row('win', winW, 1.2, '#475569', `Window ≈ ${c.window}`, 'waiting · executing · retiring');
  // execution units
  const units = [];
  for (let i = 0; i < c.int; i++) units.push(['int', '#f59e0b', 'INT']);
  for (let i = 0; i < c.ls; i++) units.push(['ls', '#06b6d4', 'LD/ST']);
  for (let i = 0; i < c.fp; i++) units.push(['fp', '#8b5cf6', 'FP']);
  const uW = 1.15;
  units.forEach(([k, col, t], i) => row(k, uW, 4.8, col, t, '', (i - (units.length - 1) / 2) * (uW + 0.2)));
  row('l1d', 9, 8.2, '#0e7490', `L1 data cache · ${c.l1d} KB`, '');

  // Willow Cove ghosts: 5 decoders and a 352 window, as grey outlines above
  const ghost = new THREE.Group();
  const gm = new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.35, depthWrite: false });
  for (let i = 0; i < WC.decode; i++) { const g = new THREE.Mesh(new THREE.BoxGeometry(laneW, 0.1, 2.2), gm); g.position.set(laneX(i, WC.decode), 1.6, -5.5); ghost.add(g); }
  const gw = new THREE.Mesh(new THREE.BoxGeometry(WC.window / 630 * 18, 0.1, 2.2), gm); gw.position.set(0, 1.6, 1.2); ghost.add(gw);
  for (let i = 0; i < WC.ports; i++) { const g = new THREE.Mesh(new THREE.BoxGeometry(uW, 0.1, 2.2), gm); g.position.set((i - (WC.ports - 1) / 2) * (uW + 0.2), 1.6, 4.8); ghost.add(g); }
  ghost.visible = S.ghost; group.add(ghost);

  // x86 vs Arm decode strips, to the right
  const dec = new THREE.Group();
  const bytes = 32, bw = 0.55;
  const arm = [4, 4, 4, 4, 4, 4, 4, 4];
  const x86 = [3, 1, 5, 2, 7, 3, 4, 1, 6];   // example lengths (Illustrative): x86 instructions are 1 to 15 bytes
  const strip = (lens, z, col1, col2, title) => {
    let pos = 0;
    lens.forEach((L, i) => {
      if (pos >= bytes) return;
      const l = Math.min(L, bytes - pos);
      const b = block(l * bw - 0.06, 0.3, 1.2, i % 2 ? col1 : col2, `${L} B`, ''); b.position.set(14 + (pos + l / 2) * bw, 0.15, z); dec.add(b);
      pos += l;
    });
    const t = block(9, 0.02, 1.2, '#0f172a', title, ''); t.position.set(14 + 4.5, 0.01, z - 1.5); dec.add(t);
  };
  strip(arm, -3, '#d97706', '#b45309', 'Arm64: every instruction 4 bytes');
  strip(x86, 2, '#2563eb', '#1d4ed8', 'x86: 1 to 15 bytes each (example)');
  if (S.decode) group.add(dec);   // added only when shown, so the camera frames the core alone otherwise

  // instruction dots: down the lanes, into the window, out to the units
  const dots = [];
  const dg = new THREE.SphereGeometry(0.22, 10, 8), dm = new THREE.MeshBasicMaterial({ color: 0xfde68a });
  for (let i = 0; i < c.decode * 3; i++) {
    const lane = i % c.decode, u = (i * 7) % units.length;
    const ux = (u - (units.length - 1) / 2) * (uW + 0.2);
    const pts = [V(-2.5 + (lane - c.decode / 2) * 0.6, 0.8, -9), V(laneX(lane, c.decode), 0.8, -5.5), V(laneX(lane, c.decode) * 0.8, 0.8, -2.2), V(ux * 0.6, 0.8, 1.2), V(ux, 0.8, 4.8)];
    const d = new THREE.Mesh(dg, dm); d.userData = { pts, t: (i / (c.decode * 3)) }; group.add(d); dots.push(d);
  }
  const update = (dt, viewer) => {
    for (const d of dots) { d.userData.t = (d.userData.t + dt * 0.25) % 1; along(d.userData.pts, d.userData.t, d.position); }
    viewer.invalidate();
    return true;
  };
  const act = (id, ui) => {
    if (id === 'swap') { state.core = key === 'fs' ? 'is' : 'fs'; ui.reload(); ui.toast(state.core === 'is' ? 'Icestorm: the efficiency core.' : 'Firestorm: the performance core.'); return; }
    if (id === 'ghost') {
      S.ghost = !S.ghost; ghost.visible = S.ghost;
      if (S.ghost) ui.caption(1, -1, `Grey ghosts: your i5's Willow Cove core at the same scale of width: 5 decoders (1 complex + 4 simple), a 352-instruction window and 10 execution ports (CPU-3D). ${key === 'fs' ? 'Firestorm decodes 8 and keeps about 630 in flight: much wider, at a lower clock (3.2 GHz against 4.2 GHz).' : 'Icestorm is narrower than even your Willow Cove; it is built for efficiency, not speed.'}`, 'Typical');
      else ui.caption(0);
      return;
    }
    if (id === 'decode') {
      S.decode = !S.decode; ui.reload();
      if (S.decode) ui.caption(1, -1, 'The same 32 bytes of program. Top: Arm64, where every instruction is exactly 4 bytes, so 8 decoders can each take the next 4 bytes at once. Bottom: x86 (example lengths), where an instruction can be 1 to 15 bytes; a decoder cannot know where instruction 2 starts until it has measured instruction 1. x86 cores spend effort on length-finding and keep caches of already-decoded operations to cope; this is a major reason Apple could build an 8-wide decoder.', 'Typical');
      else ui.caption(0);
    }
  };
  return { key: 'firestorm', group, parts, frameScale: 0.8, viewDir: V(0.15, 1.3, 1), initialExplode: 0, update, act, stop: () => {} };
}
