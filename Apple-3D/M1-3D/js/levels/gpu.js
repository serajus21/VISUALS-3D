// Step 4: one GPU core (structure Typical, inside Illustrative) and tile-based deferred rendering.
// Typical: 128 ALUs per core (Apple, via Philip Turner's metal-benchmarks and Eclectic Light),
// SIMD width 32, ~208 KB registers, ~60 KB threadgroup/tile memory, 8 KB L1, 12 KB instruction cache,
// 768 KB GPU L2, 1.278 GHz, up to 3,072 threads per core. Arrangement in the drawing: Illustrative.
import * as THREE from 'three';
import { makePart, instanced } from './common.js';
import { V, block } from './kit.js';
import { gpuALUs } from '../data/m1.js';

const SCREEN = { w: 2560, h: 1600 };   // MacBook Air (M1) display (Standard, Apple)
const FRAME_MB = SCREEN.w * SCREEN.h * 4 / 1e6; // 16.4 MB per frame, 4 bytes per pixel

export const GPUINFO = {
  levelInfo(level, s) {
    if (level !== 'gpu') return null;
    return {
      title: 'One GPU core', subtitle: `1 of ${s.gpu.cores} · 128 ALUs · functional diagram`, badge: 'Typical', noScale: true,
      what: 'One of the M1\'s GPU cores: 16 execution units of 8 ALUs each (128 small arithmetic units), a large register file that holds every running thread\'s variables, tile memory where pixels are finished, a small L1 cache, an instruction cache and texture units. Threads run in groups of 32 ("SIMD groups"), all doing the same instruction on different data, as in GPU-3D\'s warps.',
      why: `A GPU wins by running thousands of threads at once: while some wait for memory, others compute. The large register file is what lets so many stay resident: up to 3,072 threads per core, × 8 cores = 24,576, Apple's "nearly 25,000"${s.gpu.cores === 7 ? ' (on your chosen 7-core GPU, 21,504)' : ''}.`,
      deeper: [
        `Throughput check: ${gpuALUs({ cores: 8 })} ALUs × 2 operations (multiply and add) × 1.278 GHz = 2.62 trillion per second: Apple's 2.6 TFLOPS.`,
        'Press "Tile-based rendering" to see how an Apple GPU saves memory bandwidth, which matters greatly when the GPU shares 68.3 GB/s with everyone else.',
        'Your MX330 (GPU-3D) has 384 CUDA cores in 3 SMs with its own GDDR5; the ideas (SIMD groups of 32 threads, many threads to hide latency) are the same.',
        'The exact layout inside a core is not published; the drawing shows the parts, not their real places.',
      ],
      facts: [['ALUs', '16 × 8 = 128'], ['SIMD group', '32 threads'], ['Threads resident', 'up to 3,072'], ['Registers', '≈ 208 KB'], ['Tile / threadgroup memory', '≈ 60 KB'], ['L1 data / instructions', '8 KB / 12 KB'], ['GPU L2 (all cores)', '768 KB'], ['Clock', '1.278 GHz']],
      actions: [['tbdr', '▦ Tile-based rendering, step by step']],
      space: 'GPUs are being tried in orbit for image processing on board (so that only the useful result is sent down a slow radio link). Their huge register files are vulnerable to bit flips, so such work is usually checked, or run twice and compared.',
    };
  },
  PARTS: {
    gp: (s, k) => ({
      eu: { title: 'Execution unit', subtitle: '8 ALUs', badge: 'Typical', what: 'Eight 32-bit arithmetic units side by side.', why: 'Sixteen of these make one core\'s 128 ALUs.' },
      reg: { title: 'Register file', subtitle: '≈ 208 KB', badge: 'Typical', what: 'The working variables of every resident thread.', why: 'Larger than the L1 cache: the more threads stay resident, the better the GPU hides memory delays.' },
      tile: { title: 'Tile memory', subtitle: '≈ 60 KB (threadgroup / imageblock)', badge: 'Typical', what: 'Fast on-core memory in which a tile of the screen is drawn completely before being written out.', why: 'Most reads and writes of a pixel happen here, not in shared memory (Apple, Metal documentation).' },
      l1: { title: 'L1 and instruction caches', subtitle: '8 KB + 12 KB', badge: 'Typical', what: 'Small caches for data and for the shader program.', why: 'Every thread of a group runs the same instructions, so a small instruction cache serves many.' },
      tex: { title: 'Texture units', subtitle: 'sampling images', badge: 'Illustrative', what: 'Fetch and filter pixels from images (textures) for the shaders.', why: 'Filtering is the same arithmetic every time, so fixed hardware does it more cheaply.' },
      sched: { title: 'Scheduler', subtitle: 'chooses the next SIMD group', badge: 'Illustrative', what: 'Each cycle picks SIMD groups whose inputs are ready.', why: 'Switching between groups costs nothing, which is how waiting is hidden.' },
    }[k]),
  },
};

export function buildGpu(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.gpuUI || (state.gpuUI = { step: 0 });
  S.step = 0;
  const H = 0.5;
  const base = block(16, 0.2, 15, '#1e1b2e', '', ''); base.position.set(-4, -0.1, 0); group.add(base);
  // 16 execution units in a 4 × 4 grid, each with 8 ALU cubes
  const aluPos = [];
  for (let e = 0; e < 16; e++) {
    const ex = -10.6 + (e % 4) * 2.8, ez = -5 + Math.floor(e / 4) * 2.5;
    const b = block(2.6, 0.25, 2.2, '#5b21b6', '', ''); b.position.set(ex, 0.125, ez);
    add(b, { id: `eu${e}`, info: 'gp', extra: 'eu', name: `Execution unit ${e + 1}`, label: false });
    for (let a = 0; a < 8; a++) aluPos.push([ex - 0.9 + (a % 4) * 0.6, 0.45, ez - 0.4 + Math.floor(a / 4) * 0.8]);
  }
  const alus = instanced(new THREE.BoxGeometry(0.45, 0.4, 0.6), new THREE.MeshStandardMaterial({ color: 0xc4b5fd, roughness: 0.5 }), aluPos);
  group.add(alus);
  const side = (k, t, sub, col, w, d, x, z) => { const b = block(w, H, d, col, t, sub); b.position.set(x, H / 2, z); add(b, { id: k, info: 'gp', extra: k, name: t, label: false }); };
  side('reg', 'Registers', '≈ 208 KB', '#7c3aed', 3.6, 6, 1.6, -3.4);
  side('tile', 'Tile memory', '≈ 60 KB', '#0891b2', 3.6, 4.2, 1.6, 2.6);
  side('l1', 'L1 + I-cache', '8 + 12 KB', '#0e7490', 7.5, 1.6, -5.8, 5.8);
  side('tex', 'Texture units', '', '#475569', 4.5, 1.6, 0.4, 5.8);
  side('sched', 'Scheduler', 'SIMD groups of 32', '#334155', 11.5, 1.4, -5.8, -6.8);

  // the screen, cut into tiles, and a box standing for shared memory
  const NX = 10, NZ = 6, tw = 1.5;
  const tiles = [];
  for (let i = 0; i < NX * NZ; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(tw - 0.08, 0.1, tw - 0.08), new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.6 }));
    m.position.set(8 + (i % NX) * tw, 0.05, -4.5 + Math.floor(i / NX) * tw);
    group.add(m); tiles.push(m);
  }
  const scrL = block(NX * tw, 0.02, 1.2, '#0f172a', `Screen: ${SCREEN.w} × ${SCREEN.h} pixels, cut into tiles`, ''); scrL.position.set(8 + (NX - 1) * tw / 2, 0.01, -6.2); group.add(scrL);
  const mem = block(8, 0.8, 2.4, '#1b1d22', 'Unified memory', 'frame written once'); mem.position.set(8 + (NX - 1) * tw / 2, 0.4, 6.5); group.add(mem);

  let run = false, t = 0, k = 0;
  const update = (dt, viewer) => {
    if (!run) return false;
    t += dt;
    if (t > 0.08) {
      t = 0;
      if (k < tiles.length) { tiles[k].material.color.setHex(0xfacc15); if (k > 0) tiles[k - 1].material.color.setHex(0x22c55e); k++; }
      else { tiles[k - 1].material.color.setHex(0x22c55e); run = false; }
    }
    viewer.invalidate();
    return true;
  };
  const STEPS = [
    'The problem: a frame for the MacBook Air\'s 2560 × 1600 screen is 16.4 MB (4 bytes per pixel). A traditional "immediate-mode" GPU draws triangles one after another straight into memory, so a pixel covered by several triangles is read and written several times, and hidden pixels are shaded for nothing.',
    'Tiling phase: the GPU first sorts every triangle of the frame by which tiles of the screen it touches (the tiles drawn on the right). Nothing is shaded yet; this is the "deferred" in tile-based deferred rendering (Apple, Metal documentation).',
    'Rendering phase: each core takes one tile at a time (yellow) into its own tile memory, finds which triangle is really visible at each pixel, shades only those, and blends in fast on-core memory.',
    `Only when a tile is finished is it written to unified memory, once (green). So a frame costs about ${FRAME_MB.toFixed(1)} MB of writes, instead of several times that. This is how a GPU sharing 68.3 GB/s with the CPU and Neural Engine stays fast and frugal. (Tile size and counts here are Illustrative.)`,
  ];
  const act = (id, ui) => {
    if (id !== 'tbdr') return;
    if (S.step >= STEPS.length) { S.step = 0; tiles.forEach((m) => m.material.color.setHex(0x1f2937)); ui.caption(0); return; }
    if (S.step === 1) tiles.forEach((m, i) => m.material.color.setHex(i % 3 ? 0x334155 : 0x475569));
    if (S.step === 2) { tiles.forEach((m) => m.material.color.setHex(0x334155)); k = 0; run = true; }
    ui.caption(S.step + 1, STEPS.length, STEPS[S.step], 'Typical');
    S.step++;
  };
  return { key: 'gpu', group, parts, frameScale: 0.78, viewDir: V(0.1, 1.4, 1), initialExplode: 0, update, act, stop: () => {} };
}
