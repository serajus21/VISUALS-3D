// Step 4: the Neural Engine. 16 cores (Standard), 11 TOPS (Standard); its inside is not published
// (Illustrative). A convolution demonstration shows the multiply-and-add work it exists to do.
import * as THREE from 'three';
import { makePart } from './common.js';
import { V, block } from './kit.js';

const TOPS = 11;
const MAC_PER_S = TOPS * 1e12 / 2;         // one multiply-and-add = 2 operations → 5.5 × 10¹² per second
const PHOTO_PIX = 4032 * 3024;             // the 12-megapixel photo of the memory level

// A tiny picture (6 × 6) and a 3 × 3 "edge" kernel: the output is 4 × 4.
const IMG = [
  [0, 0, 0, 9, 9, 9], [0, 0, 0, 9, 9, 9], [0, 0, 0, 9, 9, 9],
  [0, 0, 0, 9, 9, 9], [0, 0, 0, 9, 9, 9], [0, 0, 0, 9, 9, 9]];
const KER = [[-1, 0, 1], [-1, 0, 1], [-1, 0, 1]];
const conv = (r, c) => { let s = 0; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) s += IMG[r + i][c + j] * KER[i][j]; return s; };

export const NPUINFO = {
  levelInfo(level) {
    if (level !== 'npu') return null;
    return {
      title: 'Neural Engine', subtitle: '16 cores · 11 trillion operations per second · inside Illustrative', badge: 'Standard', noScale: true,
      what: 'Sixteen cores built for one kind of work: multiplying grids of numbers by other grids and adding the products ("multiply-accumulate", MAC). Each core is drawn as an array of MAC units fed from a shared buffer. Apple publishes the core count and the throughput only; everything inside is Illustrative.',
      why: 'A neural network is mostly multiply-and-add, billions of times over, on numbers that need little precision. A CPU core does a few such operations per cycle with all its general machinery switched on; an array of simple MAC units does thousands per cycle for far less energy each.',
      deeper: [
        `Arithmetic: 11 trillion operations per second ÷ 2 operations per MAC = ${(MAC_PER_S / 1e12).toFixed(1)} trillion MACs per second, about ${(MAC_PER_S / 16 / 1e9).toFixed(0)} billion per core (derived).`,
        `A 3 × 3 filter over the 12-megapixel photo: 9 × ${(PHOTO_PIX / 1e6).toFixed(1)} million = ${(9 * PHOTO_PIX / 1e6).toFixed(0)} million MACs ≈ ${(9 * PHOTO_PIX / MAC_PER_S * 1e6).toFixed(0)} microseconds at the peak rate. A real face-finding network applies thousands of such filters, layer after layer.`,
        'It reads its input from, and writes its results to, unified memory: given a pointer, as on the memory level.',
        'Eclectic Light reports the Neural Engine\'s cores share a cache of their own; its size is not given by Apple.',
      ],
      facts: [['Cores', '16 (Apple)'], ['Throughput', '11 TOPS (Apple)'], ['MACs per second', `≈ ${(MAC_PER_S / 1e12).toFixed(1)} × 10¹² (derived)`], ['Inside', 'not published']],
      actions: [['conv', '▦ One convolution, step by step']],
      space: 'Neural networks on satellites decide on board which images are worth sending (cloudy pictures are discarded). Their weights stored in memory can be corrupted by radiation; flight systems check them with checksums and reload them from protected storage.',
    };
  },
  PARTS: {
    npuCore: (s, i) => ({ title: `Neural Engine core ${i + 1}`, subtitle: 'MAC array (Illustrative)', badge: 'Illustrative', what: 'One of 16 cores; drawn as a grid of multiply-accumulate units.', why: 'Sixteen working together share each layer of a network between them.' }),
    npuBuf: () => ({ title: 'Shared buffer', subtitle: 'on the Neural Engine', badge: 'Illustrative', what: 'Holds the current layer\'s inputs and weights close to the cores.', why: 'Re-using numbers from here, rather than reading them again from DRAM, is where most of the energy saving comes from.' }),
  },
};

export function buildNpu(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.npuUI || (state.npuUI = { step: 0 });
  S.step = 0;
  const base = block(15, 0.2, 15, '#0b2a28', '', ''); base.position.set(-6, -0.1, 0); group.add(base);
  const coreMats = [];
  for (let i = 0; i < 16; i++) {
    const b = block(2.9, 0.4, 2.6, '#0e9f9a', `${i + 1}`, 'MAC array', { grid: [6, 5] });
    b.position.set(-11 + (i % 4) * 3.3, 0.2, -6 + Math.floor(i / 4) * 3);
    add(b, { id: `nc${i}`, info: 'npuCore', extra: i, name: `Core ${i + 1}`, label: false });
    coreMats.push(b.userData.topMat);
  }
  const buf = block(13.2, 0.4, 1.6, '#115e59', 'Shared buffer', 'inputs and weights'); buf.position.set(-6, 0.2, 6.4);
  add(buf, { id: 'buf', info: 'npuBuf', name: 'Shared buffer', label: false });

  // The convolution demonstration: picture (6 × 6), kernel (3 × 3), output (4 × 4)
  const cell = 0.9;
  const grid = (rows, cols, x0, z0, val, col) => {
    const ms = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const v = val(r, c);
      const m = block(cell - 0.08, 0.15, cell - 0.08, col(v), v === null ? '' : String(v), '', { ink: v === 9 ? '#111827' : undefined });
      m.position.set(x0 + c * cell, 0.08, z0 + r * cell); group.add(m); ms.push(m);
    }
    return ms;
  };
  const img = grid(6, 6, 5, -6, (r, c) => IMG[r][c], (v) => (v ? '#e5e7eb' : '#1f2937'));
  grid(3, 3, 12, -6, (r, c) => KER[r][c], (v) => (v > 0 ? '#16a34a' : v < 0 ? '#dc2626' : '#475569'));
  const out = grid(4, 4, 6, 1.5, () => null, () => '#111827');
  const lab = (t, x, z, w = 6) => { const b = block(w, 0.02, 0.8, '#0f172a', t, ''); b.position.set(x, 0.01, z); group.add(b); };
  lab('Picture (6 × 6)', 7.25, -7.2); lab('Filter (3 × 3)', 12.9, -7.2, 4); lab('Result (4 × 4)', 7.35, 0.4);
  const win = new THREE.Mesh(new THREE.BoxGeometry(3 * cell, 0.1, 3 * cell), new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.35, depthWrite: false }));
  win.visible = false; win.position.y = 0.25; group.add(win);

  let run = false, t = 0, k = 0, dirty = false;
  const show = (i) => {
    const r = Math.floor(i / 4), c = i % 4;
    win.position.set(5 + (c + 1) * cell, 0.25, -6 + (r + 1) * cell);
    const v = conv(r, c);
    const m = out[i];
    m.material[2] = block(cell - 0.08, 0.15, cell - 0.08, v > 0 ? '#f59e0b' : '#1f2937', String(v), '').userData.topMat;
    coreMats.forEach((cm, j) => cm.emissive.setHex(j === i ? 0x14532d : 0x000000));
    dirty = true;
  };
  const update = (dt, viewer) => {
    if (!run) { if (!dirty) return false; dirty = false; viewer.invalidate(); return true; }
    t += dt;
    if (t > 0.45) { t = 0; if (k < 16) { show(k); k++; } else { run = false; coreMats.forEach((cm) => cm.emissive.setHex(0)); } }
    viewer.invalidate();
    return true;
  };
  const STEPS = [
    'The picture on the right is 6 × 6 numbers: dark (0) on the left, bright (9) on the right. The filter is 3 × 3 numbers that detect a vertical edge: −1 on the left, +1 on the right.',
    'Place the filter on the top-left 3 × 3 patch (yellow). Multiply each of the 9 pairs and add them: 9 multiply-accumulates (MACs) give one number of the result. Over flat dark ground the answer is 0.',
    'Slide the filter one step at a time over the whole picture: 16 positions × 9 MACs = 144 MACs. Where the patch straddles the edge the answer is large (27): the filter has found the edge. Each position can go to a different core at the same moment.',
    `A real network does this with thousands of filters on millions of pixels, layer after layer. At ${(MAC_PER_S / 1e12).toFixed(1)} trillion MACs per second (derived from Apple's 11 TOPS), the Neural Engine does in a fraction of a millisecond what would keep a CPU core busy far longer, and at a small fraction of the energy.`,
  ];
  const act = (id, ui) => {
    if (id !== 'conv') return;
    if (S.step >= STEPS.length) { S.step = 0; win.visible = false; dirty = true; ui.caption(0); return; }
    if (S.step === 1) { win.visible = true; show(0); }
    if (S.step === 2) { k = 1; run = true; }
    ui.caption(S.step + 1, STEPS.length, STEPS[S.step], S.step === 3 ? 'Typical' : 'Standard');
    S.step++;
  };
  void img;
  return { key: 'npu', group, parts, frameScale: 0.8, viewDir: V(0.1, 1.4, 1), initialExplode: 0, update, act, stop: () => {} };
}
