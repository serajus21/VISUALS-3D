// Level 5: one FP32 lane ("CUDA core") doing a fused multiply-add, r = a × b + c.
// The arithmetic is exact IEEE 754 (Standard); the arrangement of the datapath is Illustrative,
// because NVIDIA does not publish it. Units arbitrary.
import * as THREE from 'three';
import { makePart } from './common.js';
import { mmTexture } from '../util/textures.js';

// ---------- IEEE 754 single precision helpers ----------
const dv = new DataView(new ArrayBuffer(4));
export const bitsOf = (f) => { dv.setFloat32(0, f); return dv.getUint32(0); };
export const hex = (f) => '0x' + bitsOf(f).toString(16).toUpperCase().padStart(8, '0');
export function parts32(f) {
  const b = bitsOf(f);
  const s = b >>> 31, e = (b >>> 23) & 0xff, m = b & 0x7fffff;
  return { s, e, m, exp: e - 127, sig: e ? 1 + m / 2 ** 23 : m / 2 ** 23 };
}
const fmt = (x) => (Math.abs(x) < 1e-4 && x !== 0 ? x.toExponential(6) : +x.toPrecision(9)).toString();

export const PRESETS = {
  simple: { name: '1.5 × 2.25 + 0.125', a: 1.5, b: 2.25, c: 0.125 },
  saxpy: { name: 'SAXPY: 2 × π + 1', a: 2, b: Math.fround(Math.PI), c: 1 },
  fused: { name: 'Why "fused" matters', a: Math.fround(1 + 2 ** -12), b: Math.fround(1 + 2 ** -12), c: Math.fround(-(1 + 2 ** -11)) },
};

export function fmaSteps(a, b, c) {
  const A = parts32(a), B = parts32(b), C = parts32(c);
  const exact = a * b;                       // two 24-bit significands: 48-bit product, exact in a double
  const fused = Math.fround(exact + c);      // one rounding (exact for these presets)
  const unfused = Math.fround(Math.fround(exact) + c);
  const pe = A.exp + B.exp;
  const shift = pe - C.exp;
  return { A, B, C, exact, fused, unfused, pe, shift, R: parts32(fused) };
}

function text(str, w, h, { color = '#e2e8f0', size = 0.7, align = 'left' } = {}) {
  const tex = mmTexture(w, h, 60, (ctx, W, H) => {
    ctx.fillStyle = color; ctx.font = `${size}px DejaVu Sans Mono, monospace`; ctx.textBaseline = 'middle';
    ctx.textAlign = align; ctx.fillText(str, align === 'right' ? W - 0.1 : 0.1, H / 2);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.raycast = () => {};
  return m;
}

// A 32-bit register drawn as 32 tiles: sign (red), exponent (amber), fraction (cyan); bright = 1.
function register(f) {
  const g = new THREE.Group();
  const b = bitsOf(f);
  for (let i = 0; i < 32; i++) {
    const bit = (b >>> (31 - i)) & 1;
    const base = i === 0 ? 0xef4444 : i < 9 ? 0xf59e0b : 0x22d3ee;
    const c = new THREE.Color(base);
    if (!bit) c.multiplyScalar(0.18);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.82, bit ? 0.7 : 0.35, 1.1), new THREE.MeshStandardMaterial({ color: c, emissive: bit ? base : 0, emissiveIntensity: 0.25, roughness: 0.5 }));
    m.position.set((i - 15.5) * 0.9 + (i >= 1 ? 0.25 : 0) + (i >= 9 ? 0.25 : 0), (bit ? 0.7 : 0.35) / 2, 0);
    g.add(m);
  }
  return g;
}

export function buildCuda(variant, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const P = PRESETS[state.fmaPreset || 'simple'];
  const S = fmaSteps(P.a, P.b, P.c);

  const regs = [['a', P.a, -22], ['b', P.b, -18.5], ['c', P.c, -15]];
  for (const [n, v, z] of regs) {
    const r = register(v); r.position.set(-4, 0, z);
    add(r, { id: `reg_${n}`, info: 'fmaReg', extra: n, name: `Operand ${n}`, label: n === 'a', labelAnchor: new THREE.Vector3(14.9, 0.7, 0) });
    const t = text(`${n} = ${fmt(v)}  ${hex(v)}`, 16, 1.3); t.position.set(-24 - 4, 0.01, z); group.add(t);
  }
  const key = text('bit 31: sign   30–23: exponent   22–0: fraction', 30, 1.2, { color: '#94a3b8', size: 0.6 }); key.position.set(-4, 0.01, -24.5); group.add(key);

  const blk = (w, h, d, color) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.5, emissive: 0x000000 }));
  // Multiplier: a 24 x 24 array of partial-product cells (one AND gate + adder each).
  const N = 24, cs = 0.42;
  const mul = new THREE.InstancedMesh(new THREE.BoxGeometry(cs * 0.85, 0.35, cs * 0.85), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }), N * N);
  const o = new THREE.Object3D();
  const ma = Math.round(S.A.sig * 2 ** 23), mb = Math.round(S.B.sig * 2 ** 23);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    o.position.set((j - N / 2) * cs, 0.18, (i - N / 2) * cs); o.updateMatrix(); mul.setMatrixAt(i * N + j, o.matrix);
    const on = ((ma >> (23 - i)) & 1) && ((mb >> (23 - j)) & 1);
    mul.setColorAt(i * N + j, new THREE.Color(on ? 0x4ade80 : 0x16241d));
  }
  mul.position.set(-8, 0, -4);
  add(mul, { id: 'mul', info: 'fmaMul', name: 'Multiplier array 24 × 24', labelAnchor: new THREE.Vector3(5, 0.4, -5) });
  const ex = blk(6, 1.2, 4, 0xf59e0b); ex.position.set(9, 0.6, -6);
  add(ex, { id: 'expAdd', info: 'fmaExp', name: 'Exponent adder' });
  const al = blk(12, 1.2, 3.2, 0x38bdf8); al.position.set(9, 0.6, 1);
  add(al, { id: 'align', info: 'fmaAlign', name: 'Alignment shifter (c)' });
  const ad = blk(28, 1.4, 3.2, 0x2fae66); ad.position.set(-1, 0.7, 7.5);
  add(ad, { id: 'adder', info: 'fmaAdd', name: 'Wide adder (≈ 74 bits)' });
  const nz = blk(20, 1.2, 2.8, 0x7c5cd6); nz.position.set(-1, 0.6, 12);
  add(nz, { id: 'norm', info: 'fmaNorm', name: 'Normaliser' });
  const rd = blk(12, 1.2, 2.6, 0xd65c5c); rd.position.set(-1, 0.6, 16);
  add(rd, { id: 'round', info: 'fmaRound', name: 'Rounding (once)' });
  const rr = register(S.fused); rr.position.set(-4, 0, 21);
  add(rr, { id: 'reg_r', info: 'fmaReg', extra: 'r', name: 'Result r', labelAnchor: new THREE.Vector3(14.9, 0.7, 0) });
  const tr = text(`r = ${fmt(S.fused)}  ${hex(S.fused)}`, 16, 1.3); tr.position.set(-28, 0.01, 21); group.add(tr);

  // Wires (pulses) between stages.
  const path = (pts) => pts.map(([x, z]) => new THREE.Vector3(x, 1.6, z));
  const routes = {
    ab: [path([[-8, -18.5], [-8, -9]]), path([[0, -22], [9, -8]])],
    c: [path([[10, -15], [9, -0.5]])],
    add: [path([[-8, 1], [-6, 6]]), path([[9, 2.6], [5, 6]])],
    norm: [path([[-1, 9], [-1, 10.6]])],
    round: [path([[-1, 13.4], [-1, 14.7]])],
    out: [path([[-1, 17.3], [-1, 20]])],
  };
  const pm = new THREE.MeshBasicMaterial({ color: 0xfcd34d });
  const pulses = [];
  for (const [k, list] of Object.entries(routes)) for (const pts of list) for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), pm); m.raycast = () => {}; m.visible = false; group.add(m);
    pulses.push({ k, pts, off: i / 4, m });
  }
  const glow = { ab: [mul, ex], c: [al], add: [ad], norm: [nz], round: [rd], out: [] };
  const PH = [
    { k: [], hi: [], text: `Three 32-bit operands arrive from the register file: a = ${fmt(P.a)}, b = ${fmt(P.b)}, c = ${fmt(P.c)}. Each is a sign bit, an 8-bit exponent (stored plus 127) and 23 fraction bits, with a hidden leading 1.` },
    { k: ['ab'], hi: ['ab'], text: `Multiply: the 24-bit significands ${S.A.sig} × ${S.B.sig} make a 48-bit product in the 24 × 24 array (green cells: both bits 1). At the same time the exponents are added: ${S.A.exp} + ${S.B.exp} = ${S.pe}. The product a × b = ${fmt(S.exact)} is kept exactly, not rounded.` },
    { k: ['c'], hi: ['c'], text: `Align: c has exponent ${S.C.exp}; the product has ${S.pe}. The shifter moves c's significand ${Math.abs(S.shift)} place${Math.abs(S.shift) === 1 ? '' : 's'} ${S.shift >= 0 ? 'right' : 'left'} so that both line up on the same binary point.` },
    { k: ['add'], hi: ['add'], text: `Add: the wide adder adds the full 48-bit product and the aligned c. Exact sum = ${fmt(S.exact + P.c)}.` },
    { k: ['norm'], hi: ['norm'], text: 'Normalise: count leading zeros and shift so the result again has the form 1.xxx × 2^e. If the sum cancelled (as in the "fused" example), many zeros are removed here.' },
    { k: ['round', 'out'], hi: ['round'], text: `Round once, to nearest even, to 24 significant bits: r = ${fmt(S.fused)} (${hex(S.fused)}). Done in one instruction, every cycle, in each of the 384 lanes.` },
    { k: [], hi: [], text: S.fused !== S.unfused ? `Compare: a separate multiply then add rounds twice. fround(a × b) = ${fmt(Math.fround(S.exact))}, then + c = ${fmt(S.unfused)}. The fused result ${fmt(S.fused)} is the correctly rounded answer; the unfused one lost it entirely.` : `A separate multiply then add would round twice; here both give ${fmt(S.unfused)}. Choose "Why fused matters" to see a case where they differ.` },
  ];
  let walk = null, ui = null, time = 0;
  const show = () => {
    ui?.caption(walk.i + 1, PH.length, PH[walk.i].text, 'Standard');
    for (const [k, ms] of Object.entries(glow)) for (const m of ms) if (m.material.emissive) m.material.emissive.setHex(PH[walk.i].hi.includes(k) ? 0x444444 : 0);
  };
  return {
    key: 'cuda', group, parts, frameScale: 0.9, viewDir: new THREE.Vector3(0, 1.5, 0.75),
    init(u) { ui = u; },
    update(dt, viewer) {
      if (!walk) return false;
      walk.t += dt; time += dt;
      if (walk.t > 6) { walk.t = 0; walk.i++; if (walk.i >= PH.length) { walk = null; pulses.forEach((p) => { p.m.visible = false; }); ui?.caption(0); viewer.invalidate(); return false; } show(); }
      const on = PH[walk.i].k;
      for (const p of pulses) {
        p.m.visible = on.includes(p.k);
        if (p.m.visible) p.m.position.lerpVectors(p.pts[0], p.pts[1], (time * 0.8 + p.off) % 1);
      }
      viewer.invalidate();
      return true;
    },
    act(id, u) {
      ui = u;
      if (id === 'run') { walk = { i: 0, t: 0 }; show(); }
      else if (id.startsWith('f-')) { state.fmaPreset = id.slice(2); u.reload(); setTimeout(() => u.act?.('run'), 50); }
    },
    stop() { walk = null; ui?.caption(0); },
  };
}
