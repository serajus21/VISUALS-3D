// Level 1: the M1 die. Each floorplan block is a raised tile on the silicon; the fabric (violet)
// joins every block to the SLC and the memory interfaces; dots show requests travelling.
// Actions: power view (four situations), "Why one die?" walk, pause traffic.
// Local axes: x right, z towards the viewer, y up; the die is centred on the origin.
import * as THREE from 'three';
import { makePart, MAT, boxWithFaces } from './common.js';
import { DIE, FLOOR } from '../data/m1.js';
import { PARTS2, SCEN, SCEN_ORDER, ENERGY } from '../data/levels2.js';
import { mmTexture, rng } from '../util/textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const BASE_T = 0.3, TILE_T = 0.14;

// Fine detail drawn on each block's top: the sub-units that make it up.
function tileTexture(b, s) {
  return mmTexture(b.w, b.h, 90, (ctx, W, H) => {
    ctx.fillStyle = b.c; ctx.fillRect(0, 0, W, H);
    const R = rng(b.id.length * 7 + 3);
    ctx.fillStyle = 'rgba(0,0,0,.08)';
    for (let i = 0; i < 300; i++) ctx.fillRect(R() * W, R() * H, 0.2 + R() * 0.4, 0.025);
    ctx.lineWidth = 0.04;
    const grid = (nx, nz, stroke, fill, off = []) => {
      for (let i = 0; i < nx * nz; i++) {
        const x = 0.1 + (i % nx) * (W - 0.2) / nx, z = 0.1 + Math.floor(i / nx) * (H - 0.2) / nz;
        const w = (W - 0.2) / nx - 0.1, h = (H - 0.2) / nz - 0.1;
        if (off.includes(i)) { ctx.fillStyle = 'rgba(30,32,40,.9)'; ctx.fillRect(x, z, w, h); }
        else if (fill) { ctx.fillStyle = fill; ctx.fillRect(x, z, w, h); }
        ctx.strokeStyle = stroke; ctx.strokeRect(x, z, w, h);
      }
    };
    if (b.id === 'pclu') grid(2, 2, 'rgba(255,240,210,.9)', 'rgba(255,255,255,.08)');
    if (b.id === 'eclu') grid(4, 1, 'rgba(255,240,210,.9)', 'rgba(255,255,255,.08)');
    if (b.id === 'gpu') grid(4, 2, 'rgba(235,225,255,.9)', 'rgba(255,255,255,.1)', s.gpu.cores === 7 ? [7] : []);
    if (b.id === 'npu') grid(8, 2, 'rgba(200,255,250,.85)', 'rgba(255,255,255,.08)');
    if (b.id === 'slc' || b.id === 'pl2' || b.id === 'el2') grid(b.id === 'el2' ? 4 : 8, b.id === 'el2' ? 1 : 2, 'rgba(10,30,50,.55)', null);
    if (b.id === 'phy') grid(1, 8, 'rgba(70,50,0,.9)', null);
  });
}

export function buildDie(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.die || (state.die = { scen: null, paused: false, why: 0 });
  state.dieScen = S.scen;
  const C = (b) => V(b.x + b.w / 2 - DIE.x / 2, 0, b.z + b.h / 2 - DIE.z / 2);

  // ----- Silicon base -----
  const baseTop = new THREE.MeshStandardMaterial({ color: 0x1a2130, metalness: 0.3, roughness: 0.4 });
  const base = boxWithFaces(DIE.x, BASE_T, DIE.z, MAT.silicon(), baseTop, MAT.silicon());
  base.position.y = -BASE_T / 2;
  add(base, { id: 'base', info: 'base', name: 'Silicon and wiring', drill: 'finfet', labelMinExplode: 0.3, labelAnchor: V(-DIE.x / 2, BASE_T / 2, DIE.z / 2) });

  // ----- The blocks -----
  const tileMats = {};
  const centres = {};
  for (const b of FLOOR) {
    const top = MAT.textured(tileTexture(b, s), { roughness: 0.45, metalness: 0.1 });
    const side = new THREE.MeshStandardMaterial({ color: new THREE.Color(b.c).multiplyScalar(0.6), roughness: 0.5 });
    const t = boxWithFaces(b.w - 0.04, TILE_T, b.h - 0.04, side, top, side);
    const c = C(b);
    t.position.set(c.x, TILE_T / 2, c.z);
    centres[b.id] = c;
    tileMats[b.id] = top;
    const info = PARTS2.blk(s, b.id);
    add(t, { id: b.id, info: 'blk', extra: b.id, name: b.name, drill: info.drill || null,
      labelAnchor: V(-b.w / 2 + 0.1, TILE_T / 2, -b.h / 2 + 0.1),
      explode: V(c.x * 0.28, 1.4 + (b.id === 'slc' ? 0.6 : 0), c.z * 0.28) });
  }

  // ----- Fabric: a star of violet links from each block to the SLC, and SLC to the memory interfaces (Illustrative) -----
  const fab = new THREE.Group();
  const fabMat = new THREE.MeshStandardMaterial({ color: 0xa78bfa, emissive: 0x3b2a7a, roughness: 0.4 });
  const yF = TILE_T + 0.02; // the fabric is drawn just above the tiles so that it can be seen
  const hub = centres.slc.clone().setY(yF);
  const routes = {};
  for (const b of FLOOR) {
    if (b.id === 'slc') continue;
    const a = centres[b.id].clone().setY(yF);
    // Manhattan route: along x, then along z (on-chip wires run in two directions only)
    const mid = V(hub.x, yF, a.z);
    const pts = b.id === 'phy' ? [hub, V(a.x, yF, hub.z)] : [a, mid, hub];
    routes[b.id] = pts;
    for (let i = 0; i < pts.length - 1; i++) {
      const len = pts[i].distanceTo(pts[i + 1]); if (len < 0.01) continue;
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.03, len), fabMat);
      m.position.copy(pts[i]).add(pts[i + 1]).multiplyScalar(0.5);
      m.lookAt(pts[i + 1]);
      fab.add(m);
    }
  }
  add(fab, { id: 'fabric', info: 'fabric', name: 'Fabric (on-chip network)', labelMinExplode: 0.3, labelAnchor: V(hub.x, yF, centres.npu.z) });

  // ----- Traffic: dots travel block → SLC; one in four misses and continues to a memory interface -----
  const SRC = [['pclu', 0xf59e0b], ['eclu', 0xfbbf24], ['gpu', 0xa78bfa], ['npu', 0x2dd4bf], ['media', 0x94a3b8], ['io', 0x94a3b8]];
  const phy = FLOOR.find((b) => b.id === 'phy');
  const dotGeo = new THREE.SphereGeometry(0.11, 10, 8);
  const dots = [];
  for (let i = 0; i < 36; i++) {
    const [src, col] = SRC[i % SRC.length];
    const m = new THREE.Mesh(dotGeo, new THREE.MeshBasicMaterial({ color: col }));
    m.userData = { src, t: (i * 0.173) % 1, miss: i % 4 === 0, ch: i % 8 };
    group.add(m); dots.push(m);
  }
  const path = (d) => {
    const pts = routes[d.userData.src].map((p) => p.clone());
    if (d.userData.miss) {
      const z = phy.z + (d.userData.ch + 0.5) * phy.h / 8 - DIE.z / 2;
      pts.push(V(hub.x, yF, z), V(phy.x + phy.w / 2 - DIE.x / 2, yF, z));
    }
    return pts;
  };
  const along = (pts, t, out) => {
    let total = 0; const seg = [];
    for (let i = 0; i < pts.length - 1; i++) { const l = pts[i].distanceTo(pts[i + 1]); seg.push(l); total += l; }
    let d = t * total;
    for (let i = 0; i < seg.length; i++) { if (d <= seg[i] || i === seg.length - 1) return out.lerpVectors(pts[i], pts[i + 1], Math.min(1, d / (seg[i] || 1))); d -= seg[i]; }
    return out.copy(pts[0]);
  };
  dots.forEach((d) => { d.userData.pts = path(d); });

  // ----- Power view -----
  // Heat colours: switched off = dark grey; then deep red (little power) to bright amber (full power).
  const COLD = new THREE.Color(0x3a0a04), HOT = new THREE.Color(0xffc040), OFF = new THREE.Color(0x16181e);
  const paint = () => {
    const sc = S.scen ? SCEN[S.scen] : null;
    for (const b of FLOOR) {
      const m = tileMats[b.id];
      if (!m.userData.map) m.userData.map = m.map;
      if (!sc) { m.map = m.userData.map; m.color.setHex(0xffffff); m.emissive.setHex(0x000000); m.needsUpdate = true; continue; }
      let p = sc[b.id] ?? 0;
      if (b.id === 'gpu' && s.gpu.cores === 7) p *= 7 / 8;
      m.map = null; m.needsUpdate = true;
      if (p < 0.02) { m.color.copy(OFF); m.emissive.setHex(0x000000); }
      else { m.color.copy(COLD).lerp(HOT, p * p); m.emissive.copy(m.color).multiplyScalar(0.4 * p); }
    }
  };
  paint();
  const active = (src) => {
    if (!S.scen) return true;
    const p = SCEN[S.scen][src] ?? 0;
    return p > 0.1;
  };

  // ----- "Why one die?" walk: one 64-bit read from a Firestorm core, farther and farther -----
  const walker = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  walker.visible = false; group.add(walker);
  const WALK = [
    { to: centres.pclu, text: `Inside a Firestorm core, adding two numbers costs about ${ENERGY[0][1]} pJ (picojoule: a millionth of a millionth of a joule), and reading 64 bits from its own small L1 cache about ${ENERGY[2][1]} pJ. The data has moved well under a millimetre.` },
    { to: centres.pl2, text: `Not in L1: the core asks its 12 MB L2. A large SRAM read costs about ${ENERGY[3][1]} pJ, because the signal must travel across a much bigger array of cells.` },
    { to: centres.slc, text: 'Not in L2: the request crosses the fabric to the shared 8 MB SLC, a few millimetres away. Still on the die: a few nanoseconds and some tens of picojoules more.' },
    { to: V(phy.x + phy.w / 2 - DIE.x / 2, 0, centres.slc.z), text: `Not in the SLC: the request leaves the die through a memory interface to an LPDDR4X package. A DRAM access costs about ${(ENERGY[4][1] / 1000).toFixed(0)} nJ (nanojoules), some 100 to 200 times a cache read and 20,000 times an addition (Horowitz, 45 nm; Typical). Most of that is spent driving long wires.` },
    { to: V(phy.x + phy.w / 2 - DIE.x / 2 + 3, 0, centres.slc.z), text: 'Why does a long wire cost so much? Every wire is a tiny capacitor. Each time a bit changes from 0 to 1, the supply must charge it: energy = C × V², where C grows with the wire\'s length. On the die, C is tiny. To another package C is far larger, so the M1 keeps memory a few millimetres away and uses LPDDR4X, which swings only 0.6 V: (1.2 ÷ 0.6)² = 4 times less energy per bit than 1.2 V DDR4 for the same wire. That, and sharing one cache, is "why one die, and memory beside it".' },
  ];

  let glow = 0;
  const tmp = V(0, 0, 0);
  const update = (dt, viewer) => {
    let moving = false;
    if (!S.paused) {
      for (const d of dots) {
        const on = active(d.userData.src);
        d.visible = on && viewer.explode < 0.5;
        if (!on) continue;
        d.userData.t += dt * (d.userData.miss ? 0.18 : 0.3);
        if (d.userData.t > 1) d.userData.t -= 1;
        along(d.userData.pts, d.userData.t, d.position);
        d.position.y = yF + 0.1;
      }
      moving = true;
    } else dots.forEach((d) => { d.visible = false; });
    if (walker.visible && walker.userData.target) {
      walker.position.lerp(walker.userData.target, Math.min(1, dt * 3));
      glow += dt; walker.scale.setScalar(1 + 0.25 * Math.sin(glow * 6));
      moving = true;
    }
    if (moving) viewer.invalidate();
    return moving;
  };

  const act = (id, ui) => {
    if (id === 'traffic') { S.paused = !S.paused; ui.toast(S.paused ? 'Fabric traffic paused.' : 'Fabric traffic resumed. One request in four misses the SLC and goes on to memory.'); return; }
    if (id === 'power') {
      const i = S.scen ? SCEN_ORDER.indexOf(S.scen) + 1 : 0;
      S.scen = i < SCEN_ORDER.length ? SCEN_ORDER[i] : null;
      state.dieScen = S.scen;
      paint();
      ui.refresh();
      if (!S.scen) { ui.caption(0); ui.toast('Power view off.'); return; }
      const sc = SCEN[S.scen];
      const notes = {
        idle: 'Idle with the screen on: the Firestorm cores, the GPU and the Neural Engine are switched off entirely (dark). A little Icestorm activity, the display engine and memory refresh are nearly all that remains.',
        web: 'Reading a web page: scripts wake the Firestorm cores in short bursts, the GPU draws the page, and the SLC and memory carry moderate traffic. The Neural Engine stays off.',
        call: 'A video call: the camera processor and video engines (ISP, encode and decode) work hard, the Neural Engine cleans up the picture and the sound, and mostly the efficiency cores coordinate. The Firestorm cores are nearly asleep.',
        game: 'A game: the GPU runs flat out, the Firestorm cores prepare each frame, and memory traffic is at its highest, since the GPU has no memory of its own and shares the 68.3 GB/s.',
      };
      ui.caption(SCEN_ORDER.indexOf(S.scen) + 1, SCEN_ORDER.length, `${notes[S.scen]} Only the blocks with traffic send dots. Levels are Illustrative: Apple publishes no per-block power.`, 'Illustrative');
      return;
    }
    if (id === 'why') {
      if (S.why >= WALK.length) { S.why = 0; walker.visible = false; ui.caption(0); ui.toast('Walk finished.'); return; }
      const w = WALK[S.why];
      if (!walker.visible) { walker.visible = true; walker.position.copy(centres.pclu).setY(0.45); }
      walker.userData.target = w.to.clone().setY(0.45);
      ui.setExplode(0);
      ui.caption(S.why + 1, WALK.length, w.text + (S.why < WALK.length - 1 ? ' Press again to go farther.' : ''), 'Typical');
      S.why++;
    }
  };
  const stop = () => {};

  return { key: 'die', group, parts, frameScale: 0.9, viewDir: V(0.05, 0.95, 0.75), initialExplode: 0, update, act, stop };
}
