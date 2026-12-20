// Step 3: the memory system, the centre of the model. Left: the M1 (engines, SLC, memory controllers,
// eight channels, two LPDDR4X packages). Right: your laptop (i5 + DDR4, MX330 + GDDR5, PCIe x4).
// "One pool" hands a photo from engine to engine by pointer; "Your laptop" copies it across PCIe.
import * as THREE from 'three';
import { makePart } from './common.js';
import { V, block, tube, Swarm } from './kit.js';
import { MEM_GBS, YOURS } from '../data/m1.js';
import { mmTexture } from '../util/textures.js';

// A 12-megapixel photo, 4032 × 3024 pixels × 4 bytes (red, green, blue, alpha): Illustrative choice.
const PHOTO_MB = 4032 * 3024 * 4 / 1e6;           // 48.8 MB
const ms = (gbs) => PHOTO_MB / 1000 / gbs * 1000; // milliseconds to move the photo once at gbs GB/s
const f = (x) => x.toFixed(x < 1 ? 2 : 1);

export const MEMINFO = {
  levelInfo(level, s) {
    if (level !== 'memory') return null;
    return {
      title: 'Unified memory: one pool', subtitle: 'the M1 (left) beside your laptop (right) · drawn as a diagram, not to scale', badge: 'Typical', noScale: true,
      what: 'On the left, the M1\'s engines (camera processor, Neural Engine, GPU, CPU) all reach the same 8 MB system level cache, the same memory controllers and the same two LPDDR4X packages. On the right, your laptop: the i5 (with its Iris Xe) uses the DDR4 on the motherboard, and the MX330 has its own GDDR5, reached only across four PCIe lanes.',
      why: 'When several engines must work on the same data, the cheapest way to hand it over is not to move it at all: give the next engine its address (a "pointer"). That only works if every engine can reach the same memory, quickly. This is what Apple means by unified memory.',
      deeper: [
        `Press "One pool" and "Your laptop" in turn: both follow a 12-megapixel photo (4032 × 3024 pixels × 4 bytes = ${f(PHOTO_MB)} MB) through camera processing, a neural network and a GPU filter. Times are arithmetic from peak bandwidths (derived); real systems overlap work and rarely reach the peak.`,
        'Honest nuance: your Iris Xe also shares the DDR4 with the CPU, so a laptop can avoid the copy when it uses the integrated graphics. What the M1 adds is scale: a large GPU and a Neural Engine on the same pool, one shared cache in front of it, the memory on the package, and software written to pass pointers.',
        'Unified memory has a price too: everyone competes for the same 68.3 GB/s, and the RAM cannot be upgraded.',
        'The white dot is a pointer: 8 bytes that say where the photo lies. Yellow dots are the photo\'s data.',
      ],
      facts: [['Photo', `${f(PHOTO_MB)} MB (Illustrative)`], ['M1 unified memory', `${MEM_GBS} GB/s`], ['Your DDR4', `${YOURS.ramGBs} GB/s`], ['Your MX330 GDDR5', `${YOURS.gddrGBs} GB/s`], ['PCIe 3.0 x4', `${YOURS.pcieGBs} GB/s`], ['Photo once, M1', `${f(ms(MEM_GBS))} ms`], ['Photo once across PCIe', `${f(ms(YOURS.pcieGBs))} ms`]],
      hint: 'Press a button below repeatedly to advance one step at a time. Double-click a memory package to open it.',
      actions: [['pool', '▶ One pool: the photo on the M1'], ['copy', '▶ Your laptop: the photo with the MX330']],
      space: 'Spacecraft computers often keep separate memories for separate processors, partly so that a fault in one cannot corrupt another. A unified pool is efficient, but it puts every engine\'s data behind one set of controllers, so it needs error correction and careful protection between engines (the M1 has hardware that limits which engine may touch which memory pages).',
    };
  },
  PARTS: {
    mem: (s, k) => ({
      isp: { title: 'Camera processor (ISP)', subtitle: 'on the M1 die', badge: 'Standard', what: 'Turns the camera sensor\'s raw readings into a clean picture: colour, noise reduction, exposure.', why: 'It writes the finished frame once into unified memory; every other engine can then read it there.' },
      npu: { title: 'Neural Engine', subtitle: 'on the M1 die', badge: 'Standard', what: 'Runs neural networks: finding faces, separating a person from the background.', why: 'It reads the same frame the ISP wrote, given only its address.' },
      gpu: { title: 'GPU', subtitle: 'on the M1 die', badge: 'Standard', what: 'Applies filters and draws the result.', why: 'No graphics memory of its own: it reads and writes unified memory directly.' },
      cpu: { title: 'CPU clusters', subtitle: 'on the M1 die', badge: 'Standard', what: 'Coordinates the work and runs the application.', why: 'It hands out pointers; it never needs to copy the photo itself.' },
      slc: { title: 'System level cache', subtitle: '8 MB, in front of memory', badge: 'Typical', what: 'The shared cache every engine passes through.', why: 'Small pieces just written by one engine are often still here when the next reads them.' },
      mc: { title: 'Memory controllers', subtitle: '8 × 16-bit channels', badge: 'Typical', what: 'Turn requests into LPDDR4X commands (activate a row, read, write, refresh) and keep all eight channels busy.', why: 'They decide whose request goes next, so that the GPU\'s large transfers do not starve the CPU\'s small urgent ones (arbitration; policy not published).' },
      i5: { title: 'Your i5-1135G7 (with Iris Xe)', subtitle: 'CPU die', badge: 'Typical', what: 'Your processor; its Iris Xe graphics shares the DDR4 with the CPU, much as the M1 does.', why: 'CPU-3D explains it.' },
      ddr4: { title: 'Your DDR4', subtitle: 'on the motherboard', badge: 'Typical', what: 'Your system RAM, 51.2 GB/s, used by the CPU and the Iris Xe.', why: 'RAM-3D explains it.' },
      mx: { title: 'Your MX330', subtitle: 'separate GPU', badge: 'Typical', what: '384 ALUs with their own memory.', why: 'To work on a picture it must first receive a copy across PCIe. GPU-3D explains it.' },
      gddr: { title: 'MX330\'s GDDR5', subtitle: '2 GB, 56 GB/s', badge: 'Typical', what: 'Graphics memory that only the MX330 can use.', why: 'Fast for the GPU, but the CPU reaches it only through PCIe.' },
      pcie: { title: 'PCIe 3.0 x4', subtitle: '3.94 GB/s each way', badge: 'Standard', what: 'Four lanes, each a pair of wires out and a pair in, at 8 GT/s.', why: 'The only road between your CPU\'s memory and the MX330\'s: some 14 times narrower than the GDDR5 itself.' },
    }[k]),
    memDram: (s, i) => ({ title: `LPDDR4X package ${i ? 'B' : 'A'}`, subtitle: `${s.ram.perPkg} GB · 4 channels × 16 bit`, badge: 'Typical', what: 'Half of the unified memory. Double-click to open it.', why: 'Four of the eight channels end here.', facts: [['Capacity', `${s.ram.perPkg} GB`]] }),
  },
};

export function buildMemory(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.mem || (state.mem = { mode: null, step: 0 });
  S.mode = null; S.step = 0;
  const H = 0.6;

  // ----- M1 side -----
  const die = block(26, 0.3, 16, '#1e293b', '', '');
  die.position.set(-20, -0.15, 0);
  group.add(die);
  const dieLbl = block(4.4, 0.02, 1.3, '#1e293b', 'M1 die', '');
  dieLbl.position.set(-23.2, 0.01, -7.2); group.add(dieLbl);
  const eng = {};
  [['isp', 'ISP', 'camera', '#475569', -5.4], ['npu', 'Neural Engine', '16 cores', '#0e9f9a', -1.8], ['gpu', 'GPU', '8 cores', '#7c3aed', 1.8], ['cpu', 'CPU', '4 + 4 cores', '#d97706', 5.4]].forEach(([k, t, sub, c, z]) => {
    const b = block(6, H, 2.8, c, t, sub); b.position.set(-28.5, H / 2, z);
    add(b, { id: k, info: 'mem', extra: k, name: t, label: false });
    eng[k] = V(-25.3, H + 0.3, z);
  });
  const slc = block(4, H, 12, '#0891b2', 'SLC 8 MB', 'shared'); slc.position.set(-19, H / 2, 0);
  add(slc, { id: 'slc', info: 'mem', extra: 'slc', name: 'System level cache', label: false });
  const mc = block(2.4, H, 13, '#ca8a04', 'MC', ''); mc.position.set(-12.5, H / 2, 0);
  add(mc, { id: 'mc', info: 'mem', extra: 'mc', name: 'Memory controllers (8 channels)', label: false });
  // fabric links
  for (const k in eng) group.add(tube([V(-25.4, 0.15, eng[k].z), V(-21, 0.15, eng[k].z)], 0.12, 0xa78bfa, 0x3b2a7a));
  group.add(tube([V(-17, 0.15, 0), V(-13.7, 0.15, 0)], 0.25, 0xa78bfa, 0x3b2a7a));
  // two LPDDR4X packages with the photo drawn on one
  const drams = [];
  [-4.2, 4.2].forEach((z, i) => {
    const d = block(6.5, 1.0, 6.8, '#1b1d22', `LPDDR4X ${s.ram.perPkg} GB`, 'SK hynix'); d.position.set(-2.5, 0.5, z);
    add(d, { id: `dram${i}`, info: 'memDram', extra: i, name: `LPDDR4X ${i ? 'B' : 'A'}`, drill: 'lpddr4x', label: false });
    drams.push(V(-2.5, 1.3, z));
    for (let c = 0; c < 4; c++) group.add(tube([V(-11.3, 0.2, z - 2.4 + c * 1.6 + (i ? 0 : 0)), V(-8, 0.2, z - 2.4 + c * 1.6), V(-5.8, 0.2, z - 2.4 + c * 1.6)], 0.09, 0xfacc15, 0x5a4300));
  });
  // the photo, a small picture lying in memory package A
  const photoTex = mmTexture(4, 3, 60, (ctx, W, Hh) => {
    const g = ctx.createLinearGradient(0, 0, 0, Hh); g.addColorStop(0, '#7dd3fc'); g.addColorStop(0.6, '#bae6fd'); g.addColorStop(0.61, '#4d7c0f'); g.addColorStop(1, '#365314');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, Hh);
    ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(3.1, 0.7, 0.35, 0, 7); ctx.fill();
    ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.arc(1.6, 1.4, 0.35, 0, 7); ctx.fill(); ctx.fillRect(1.3, 1.75, 0.6, 1.0);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.08; ctx.strokeRect(0, 0, W, Hh);
  });
  const photo = new THREE.Mesh(new THREE.PlaneGeometry(4, 3), new THREE.MeshBasicMaterial({ map: photoTex }));
  photo.rotation.x = -Math.PI / 2; photo.position.set(-2.5, 1.03, -4.2); photo.visible = false;
  group.add(photo);

  // ----- Your laptop side -----
  const lp = (k, t, sub, c, w, d, x, z, h = H) => { const b = block(w, h, d, c, t, sub); b.position.set(x, h / 2, z); add(b, { id: k, info: 'mem', extra: k, name: t, label: false }); return b; };
  lp('i5', 'i5 CPU + Iris Xe', 'your laptop', '#2563eb', 8, 6, 14, -6);
  lp('ddr4', 'DDR4', '51.2 GB/s', '#1b1d22', 10, 4, 14, 6, 1.0);
  group.add(tube([V(14, 0.2, -2.9), V(14, 0.2, 3.9)], 0.3, 0x94a3b8));
  lp('mx', 'MX330', '384 ALUs', '#16a34a', 6, 6, 34, -6);
  lp('gddr', 'GDDR5', '2 GB · 56 GB/s', '#1b1d22', 7, 4, 34, 6, 1.0);
  group.add(tube([V(34, 0.2, -2.9), V(34, 0.2, 3.9)], 0.3, 0x94a3b8));
  const pcie = new THREE.Group();
  for (let i = 0; i < 4; i++) pcie.add(tube([V(18.1, 0.2, -7.2 + i * 0.8), V(30.9, 0.2, -7.2 + i * 0.8)], 0.08, 0xf472b6, 0x5a1a3a));
  add(pcie, { id: 'pcie', info: 'mem', extra: 'pcie', name: 'PCIe x4' });
  const divider = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 20), new THREE.MeshBasicMaterial({ color: 0x334155 }));
  divider.position.set(5, 0, 0); group.add(divider);
  const ttl = (text, x) => { const b = block(16, 0.02, 2.6, '#0f172a', text, ''); b.position.set(x, 0.01, -11); group.add(b); };
  ttl('Apple M1: one pool', -18); ttl('Your laptop: i5 + MX330', 24);

  // ----- Animation helpers -----
  const data = new Swarm(group, 0xfacc15, 14, 0.32);
  const ptr = new Swarm(group, 0xffffff, 1, 0.42);
  const P = {
    slc: V(-19, H + 0.3, 0), mc: V(-12.5, H + 0.3, 0), dA: V(-2.5, 1.5, -4.2),
    i5: V(14, H + 0.3, -6), ddr: V(14, 1.3, 6), mx: V(34, H + 0.3, -6), gddr: V(34, 1.3, 6),
    pa: V(18.5, 0.5, -6), pb: V(30.5, 0.5, -6),
  };
  const toMem = (from) => [from, V(-21, from.y, from.z), P.slc, P.mc, V(-6, 0.6, -4.2), P.dA];
  const fromMem = (to) => toMem(to).reverse();
  const viaSlc = (a, b) => [a, V(-21, a.y, a.z), P.slc, V(-21, b.y, b.z), b];
  const lit = (ids, on) => parts.forEach((p) => { const m = p.userData.topMat; if (m) m.emissive.setHex(on && ids.includes(p.userData.part.id) ? 0x334155 : 0x000000); });

  const POOL = [
    { go: () => { photo.visible = true; data.start(toMem(eng.isp), 2.2); lit(['isp'], true); }, text: `The camera processor (ISP) cleans up the frame and writes it once into unified memory: ${f(PHOTO_MB)} MB at ${MEM_GBS} GB/s ≈ ${f(ms(MEM_GBS))} ms.`, t: ms(MEM_GBS) },
    { go: () => { ptr.start(viaSlc(eng.isp, eng.npu), 1.2); lit(['isp', 'npu'], true); }, text: 'The ISP hands the Neural Engine a pointer: 8 bytes saying where the photo lies. Nothing else moves. Time: practically none.', t: 0 },
    { go: () => { data.start(fromMem(eng.npu), 2.2); lit(['npu'], true); }, text: `The Neural Engine reads the photo from the very same memory to find the faces: ≈ ${f(ms(MEM_GBS))} ms.`, t: ms(MEM_GBS) },
    { go: () => { ptr.start(viaSlc(eng.npu, eng.gpu), 1.2); lit(['npu', 'gpu'], true); }, text: 'Another pointer, now to the GPU, together with the face positions (a few bytes).', t: 0 },
    { go: () => { data.start(fromMem(eng.gpu), 2.2); lit(['gpu'], true); }, text: `The GPU reads the photo, applies the filter, and writes the result back to unified memory: 2 × ${f(ms(MEM_GBS))} ms.`, t: 2 * ms(MEM_GBS) },
    { go: () => { ptr.start(viaSlc(eng.gpu, eng.cpu), 1.2); lit(['cpu'], true); }, text: 'A last pointer to the CPU, which tells the display engine where the finished picture is. Copies made: none.', t: 0 },
  ];
  const COPY = [
    { go: () => { data.start([P.i5, V(14, 0.8, 0), P.ddr], 2.2); }, text: `Your laptop: the frame arrives in your DDR4: ${f(PHOTO_MB)} MB at ${YOURS.ramGBs} GB/s ≈ ${f(ms(YOURS.ramGBs))} ms.`, t: ms(YOURS.ramGBs) },
    { go: () => { data.start([P.ddr, V(14, 0.8, 0), P.i5, P.pa, P.pb, P.mx, V(34, 0.8, 0), P.gddr], 4.5); }, text: `To use the MX330, the photo must be COPIED across PCIe 3.0 x4 into its GDDR5: ${f(PHOTO_MB)} MB at ${YOURS.pcieGBs} GB/s ≈ ${f(ms(YOURS.pcieGBs))} ms. The narrow link, not the memories, sets the pace.`, t: ms(YOURS.pcieGBs) },
    { go: () => { data.start([P.gddr, V(34, 0.8, 0), P.mx], 1.5); }, text: `The MX330 reads and writes it in its own GDDR5 (56 GB/s): 2 × ${f(ms(YOURS.gddrGBs))} ms.`, t: 2 * ms(YOURS.gddrGBs) },
    { go: () => { data.start([P.gddr, V(34, 0.8, 0), P.mx, P.pb, P.pa, P.i5, V(14, 0.8, 0), P.ddr], 4.5); }, text: `The result is copied BACK across PCIe for the rest of the system: another ${f(ms(YOURS.pcieGBs))} ms. Two copies, and the photo now exists three times.`, t: ms(YOURS.pcieGBs) },
  ];
  let total = 0;
  const run = (list, ui, name) => {
    if (S.step >= list.length) {
      const m1t = POOL.reduce((a, x) => a + x.t, 0), lpt = COPY.reduce((a, x) => a + x.t, 0);
      ui.caption(list.length + 1, list.length + 1, `${name} finished: ${f(total)} ms of memory traffic. For comparison: the M1 path ≈ ${f(m1t)} ms with no copies; your MX330 path ≈ ${f(lpt)} ms, of which ${f(2 * ms(YOURS.pcieGBs))} ms is copying across PCIe. At 30 frames a second each frame has 33 ms. (Peak-bandwidth arithmetic: derived.) Press again to restart.`, 'Typical');
      S.step = 0; S.mode = null; total = 0; lit([], false); return;
    }
    const st = list[S.step];
    st.go(); total += st.t;
    ui.caption(S.step + 1, list.length + 1, `${st.text} Running total: ${f(total)} ms.`, S.step === 1 && list === COPY ? 'Typical' : 'Typical');
    S.step++;
  };

  const update = (dt, viewer) => {
    const a = data.update(dt), b = ptr.update(dt);
    if (a || b) viewer.invalidate();
    return a || b;
  };
  const act = (id, ui) => {
    if (id !== S.mode) { S.mode = id; S.step = 0; total = 0; lit([], false); data.stop(); ptr.stop(); }
    if (id === 'pool') run(POOL, ui, 'One pool');
    if (id === 'copy') run(COPY, ui, 'Your laptop');
  };
  return { key: 'memory', group, parts, frameScale: 0.86, viewDir: V(0, 1.6, 0.9), initialExplode: 0, update, act, stop: () => {} };
}
