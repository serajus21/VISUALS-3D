// Level 2: the GP108 die, circuit side up: blocks, crossbar, and traffic.
// Local axes: x to the right (0..8.6 mm), z towards the viewer (0..8.6 mm), y up.
// y = 0 is the top of the silicon. Placement Illustrative (see data/gp108.js FLOOR).
import * as THREE from 'three';
import { makePart, MAT, boxWithFaces } from './common.js';
import { FLOOR, DIE } from '../data/gp108.js';
import { SAXPY } from '../data/levels2.js';
import { floorplanTexture } from '../util/textures.js';

const SI_T = 0.5, BT = 0.1;
const X = (x) => x - DIE.x / 2, Z = (z) => z - DIE.z / 2;
const C = (b) => new THREE.Vector3(X((b.x0 + b.x1) / 2), BT + 0.06, Z((b.z0 + b.z1) / 2));

// A pulse travelling along a polyline.
export function makeFlows(group, defs) {
  const geo = new THREE.SphereGeometry(1, 10, 8);
  const flows = [];
  for (const d of defs) {
    const pts = d.path;
    const seg = []; let L = 0;
    for (let i = 1; i < pts.length; i++) { const l = pts[i].distanceTo(pts[i - 1]); seg.push(l); L += l; }
    const mat = new THREE.MeshBasicMaterial({ color: d.color });
    for (let k = 0; k < d.n; k++) {
      const m = new THREE.Mesh(geo, mat);
      m.scale.setScalar(d.r || 0.09); m.raycast = () => {};
      group.add(m);
      flows.push({ m, pts, seg, L, kind: d.kind, off: k / d.n, speed: d.speed || 0.35 });
    }
  }
  const at = (f, u, out) => {
    let d = u * f.L;
    for (let i = 0; i < f.seg.length; i++) {
      if (d <= f.seg[i]) return out.lerpVectors(f.pts[i], f.pts[i + 1], d / f.seg[i]);
      d -= f.seg[i];
    }
    return out.copy(f.pts[f.pts.length - 1]);
  };
  return {
    step(time, active) {
      for (const f of flows) {
        const on = active.includes(f.kind);
        f.m.visible = on;
        if (on) at(f, (time * f.speed + f.off) % 1, f.m.position);
      }
    },
  };
}

export function buildDie(variant, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };

  const si = boxWithFaces(DIE.x, SI_T, DIE.z, MAT.silicon(), new THREE.MeshStandardMaterial({ color: 0x1a222c, roughness: 0.6 }), MAT.silicon());
  si.position.y = -SI_T / 2;
  add(si, { id: 'silicon', info: 'dieSi', name: 'Silicon', label: false });

  // ----- Blocks, each showing its own piece of the floorplan artwork -----
  const base = floorplanTexture();
  const edge = new THREE.MeshStandardMaterial({ color: 0x2a3138, roughness: 0.6 });
  const byId = {}, tops = {};
  const meta = {
    pcieBlk: ['pcieBlk', null, 1.0], host: ['host', null, 1.3], raster: ['raster', null, 1.0], video: ['video', null, 1.0],
    sm0: ['sm', 0, 2.2], sm1: ['sm', 1, 2.2], sm2: ['sm', 2, 2.2],
    l2a: ['l2', 0, 1.6], l2b: ['l2', 1, 1.6], mc0: ['mc', 0, 1.3], mc1: ['mc', 1, 1.3], phy0: ['phy', 0, 0.9], phy1: ['phy', 1, 0.9],
  };
  for (const b of FLOOR) {
    const w = b.x1 - b.x0, h = b.z1 - b.z0;
    const t = base.clone();
    t.repeat.set(w / DIE.x, h / DIE.z);
    t.offset.set(b.x0 / DIE.x, 1 - b.z1 / DIE.z);
    t.needsUpdate = true;
    const top = MAT.textured(t, { roughness: 0.45, metalness: 0.1, emissive: 0x000000 });
    const m = boxWithFaces(w - 0.03, BT, h - 0.03, edge, top, edge);
    m.position.set(X((b.x0 + b.x1) / 2), BT / 2, Z((b.z0 + b.z1) / 2));
    const [info, extra, lift] = meta[b.id];
    add(m, { id: b.id, info, extra, name: b.name, drill: info === 'sm' ? 'sm' : null, label: !b.id.startsWith('phy'), labelMinExplode: b.id.startsWith('mc') ? 0.3 : 0, explode: new THREE.Vector3(0, lift, 0) });
    byId[b.id] = b; tops[b.id] = top;
  }

  // ----- Crossbar: every SM to every L2 slice, drawn as arches above the blocks -----
  const xbar = new THREE.Group();
  const xMat = new THREE.MeshStandardMaterial({ color: 0x9be7ff, emissive: 0x135a6e, transparent: true, opacity: 0.75, roughness: 0.4 });
  const arches = {};
  for (const s of ['sm0', 'sm1', 'sm2']) for (const l of ['l2a', 'l2b']) {
    const a = C(byId[s]), b = C(byId[l]);
    a.x = X(byId[s].x1 - 0.3); b.x = X(byId[l].x0 + 0.3);
    const mid = a.clone().add(b).multiplyScalar(0.5); mid.y += 0.6;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    xbar.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.025, 6), xMat));
    arches[`${s}-${l}`] = curve.getPoints(20);
  }
  add(xbar, { id: 'xbar', info: 'xbar', name: 'Crossbar', labelAnchor: new THREE.Vector3(X(5.4), 0.7, Z(4.3)), explode: new THREE.Vector3(0, 2.6, 0) });

  // ----- Traffic -----
  const P = (x, z, y = BT + 0.12) => new THREE.Vector3(X(x), y, Z(z));
  const defs = [];
  defs.push({ kind: 'cmd', color: 0xf2994a, n: 3, path: [P(0.2, 1.5), P(1.9, 1.5)], speed: 0.4 });
  for (const s of ['sm0', 'sm1', 'sm2']) {
    const b = byId[s];
    defs.push({ kind: 'work', color: 0xf2994a, n: 2, path: [P(1.9, 1.5), P(2.8, 1.5), P(2.8, (b.z0 + b.z1) / 2), P(4.1, (b.z0 + b.z1) / 2)], speed: 0.3 });
    for (const l of ['l2a', 'l2b']) {
      defs.push({ kind: 'req', color: 0x56ccf2, n: 2, path: arches[`${s}-${l}`], speed: 0.45 });
      defs.push({ kind: 'data', color: 0x7ef0c0, n: 2, path: arches[`${s}-${l}`].slice().reverse(), speed: 0.45 });
    }
  }
  for (const [l, mc, phy] of [['l2a', 'mc0', 'phy0'], ['l2b', 'mc1', 'phy1']]) {
    const z = (byId[l].z0 + byId[l].z1) / 2;
    defs.push({ kind: 'mem', color: 0x56ccf2, n: 3, path: [P(6.1, z), P(7.3, z), P(8.2, z), P(9.6, z, 0.05)], speed: 0.4 });
    defs.push({ kind: 'memback', color: 0x7ef0c0, n: 3, path: [P(9.6, z + 0.5, 0.05), P(8.2, z + 0.5), P(7.3, z + 0.5), P(6.1, z + 0.5)], speed: 0.4 });
  }
  const flows = makeFlows(group, defs);

  const S = state.die || (state.die = { paused: false });
  let time = 0, walk = null, ui = null;
  const PH = [
    { on: ['cmd'], hi: ['pcieBlk', 'host'], text: `Your program calls saxpy<<<${SAXPY.blocks}, ${SAXPY.block}>>>(…) on the CPU. The driver writes a launch command into memory; the host interface fetches it across PCIe (amber).`, badge: 'Standard' },
    { on: ['work'], hi: ['host', 'sm0', 'sm1', 'sm2'], text: `The GigaThread engine cuts the ${SAXPY.n.toLocaleString('en-GB')} threads into ${SAXPY.blocks} blocks of ${SAXPY.block} and deals them out: up to 8 blocks (2048 threads) per SM, so 24 at once. Each time a block finishes, the next is dealt.`, badge: 'Standard' },
    { on: ['work', 'req'], hi: ['sm0', 'sm1', 'sm2'], text: 'Each warp asks for x[i] and y[i]. The requests cross the crossbar to whichever L2 slice owns each address; consecutive data is spread over both slices (cyan).', badge: 'Typical' },
    { on: ['req', 'mem'], hi: ['l2a', 'l2b', 'mc0', 'mc1', 'phy0', 'phy1'], text: 'Not in L2: each memory controller sends ACTIVATE and READ to its own GDDR5 chip through its PHY. Both chips work at once: 2 × 32 bits = the 64-bit bus.', badge: 'Typical' },
    { on: ['memback', 'data', 'work'], hi: ['l2a', 'l2b', 'sm0', 'sm1', 'sm2'], text: 'The data returns, a copy stays in L2, and it reaches the SM (green). Meanwhile other warps were computing. a·x + y is one fused multiply-add per element; results are written back the same way.', badge: 'Typical' },
    { on: ['cmd'], hi: ['host', 'pcieBlk'], text: `When all ${SAXPY.blocks} blocks are done the GPU tells the driver. SAXPY moves 12 bytes per element for 2 operations, so it is limited by memory, not by arithmetic: 56 GB/s ÷ 12 B ≈ 4.7 billion elements per second, far below the ${(384 * 2 * variant.boostMHz / 1000).toFixed(0)} GFLOPS peak.`, badge: 'Typical' },
  ];
  const highlight = (ids) => { for (const [id, m] of Object.entries(tops)) m.emissive.setHex(ids.includes(id) ? 0x3a3a3a : 0x000000); };
  const show = () => { ui?.caption(walk.i + 1, PH.length, PH[walk.i].text, PH[walk.i].badge); highlight(PH[walk.i].hi); };

  return {
    key: 'die', group, parts, frameScale: 0.95, viewDir: new THREE.Vector3(0.0, 1.25, 0.95),
    update(dt, viewer) {
      if (walk) { walk.t += dt; if (walk.t > 7) { walk.t = 0; walk.i++; if (walk.i >= PH.length) { walk = null; ui?.caption(0); highlight([]); } else show(); } }
      if (S.paused) return !!walk;
      time += dt;
      flows.step(time, walk ? PH[walk.i].on : ['cmd', 'work', 'req', 'data', 'mem', 'memback']);
      viewer.invalidate();
      return true;
    },
    act(id, u) {
      ui = u;
      if (id === 'kernel') { walk = { i: 0, t: 0 }; S.paused = false; show(); }
      else if (id === 'pause') { S.paused = !S.paused; u.toast(S.paused ? 'Traffic paused.' : 'Traffic resumed.'); }
    },
    stop() { walk = null; ui?.caption(0); },
  };
}
