// Level 0: the APL0098 package-on-package stack. From the bottom: balls to the phone's board, the logic
// substrate, the S5L8900 die with its bond wires under a mould cap, the ring of PoP balls, the memory
// package's substrate, the 1 Gb Mobile DDR die with its wires, and the memory's mould with its markings.
// Optional: the board area saved by stacking, and your own chips beside it at the same scale.
// Axes: x, z across the package, y up; y = 0 is the top of the bottom substrate.
import * as THREE from 'three';
import { makePart, MAT, boxWithFaces, instanced } from './common.js';
import { BOT, SOC, CAP, RING, TOP, DRAM, MOULD, YOURS, APL } from '../data/apl.js';
import { socTexture, dramTexture, substrateTexture, chipTop } from '../util/textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// The ring of PoP balls: two rows round the edge (Illustrative count).
function ringPositions() {
  const out = [];
  for (let r = 0; r < RING.rows; r++) {
    const e = BOT.x / 2 - 0.55 - r * RING.pitch;
    const n = Math.floor((2 * e) / RING.pitch);
    for (let i = 0; i <= n; i++) {
      const t = -e + i * (2 * e / n);
      out.push([t, -e], [t, e]);
      if (i > 0 && i < n) out.push([-e, t], [e, t]);
    }
  }
  return out;
}

// Bond wires: arcs from pads on a die's edge to pads on the substrate around it.
function bondWires(dw, dd, dieTopY, padOut, n, mat) {
  const g = new THREE.Group();
  const geo = [];
  const side = (fx, fz, t) => [fx ? fx * dw / 2 - fx * 0.12 : t * (dw / 2 - 0.3), fz ? fz * dd / 2 - fz * 0.12 : t * (dd / 2 - 0.3)];
  const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const [fx, fz] of sides) {
    for (let i = 0; i < n; i++) {
      const t = -1 + 2 * i / (n - 1);
      const [x0, z0] = side(fx, fz, t);
      const x1 = fx ? fx * (dw / 2 + padOut) : x0 * 1.18, z1 = fz ? fz * (dd / 2 + padOut) : z0 * 1.18;
      const a = V(x0, dieTopY, z0), b = V(x1, 0.02, z1);
      const m1 = V(x0 + (x1 - x0) * 0.2, dieTopY + 0.16, z0 + (z1 - z0) * 0.2);
      const m2 = V(x0 + (x1 - x0) * 0.7, dieTopY * 0.6 + 0.06, z0 + (z1 - z0) * 0.7);
      geo.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, m1, m2, b]), 10, 0.012, 3));
    }
  }
  geo.forEach((gg) => g.add(new THREE.Mesh(gg, mat)));
  return g;
}

export function buildPackage(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.pkg || (state.pkg = { stack: false, scale: false, paused: false });
  const gold = new THREE.MeshStandardMaterial({ color: 0xe8c66a, metalness: 1, roughness: 0.25 });
  const edge = new THREE.MeshStandardMaterial({ color: 0xd6c9ad, roughness: 0.6 });   // pale champagne edges
  const ring = ringPositions();

  // ----- Balls to the phone's main board -----
  const bp = [];
  const nb = BOT.rows;
  for (let i = 0; i < nb; i++) for (let j = 0; j < nb; j++) {
    const x = (i - (nb - 1) / 2) * BOT.pitch, z = (j - (nb - 1) / 2) * BOT.pitch;
    if (Math.max(Math.abs(x), Math.abs(z)) < 2.2) continue;   // a clear centre, as many PoP packages have (Illustrative)
    bp.push([x, 0, z]);
  }
  const balls = instanced(new THREE.SphereGeometry(BOT.ballR, 8, 6), MAT.solder(), bp, [1, 0.8, 1]);
  balls.position.y = -BOT.t - BOT.ballR * 0.7;
  add(balls, { id: 'balls', info: 'balls', name: 'Balls to the main board', labelMinExplode: 0.3, labelAnchor: V(-BOT.x / 2 + 0.6, 0, BOT.z / 2 - 0.6), explode: V(0, -2.2, 0) });

  // ----- Bottom substrate -----
  const botTop = MAT.textured(substrateTexture(ring), { roughness: 0.55 });
  const bot = boxWithFaces(BOT.x, BOT.t, BOT.z, edge, botTop, MAT.substrate());
  bot.position.y = -BOT.t / 2;
  add(bot, { id: 'botSub', info: 'botSub', name: 'Processor package substrate', labelMinExplode: 0.2, labelAnchor: V(BOT.x / 2, 0, BOT.z / 2) });

  // ----- The S5L8900 die, its wires, and its cap -----
  const UP1 = 1.3;
  const socTop = MAT.textured(socTexture(), { roughness: 0.3, metalness: 0.25 });
  const soc = boxWithFaces(SOC.x, SOC.t, SOC.z, MAT.silicon(), socTop, MAT.silicon());
  soc.position.y = SOC.attach + SOC.t / 2;
  add(soc, { id: 'soc', info: 'soc', name: 'S5L8900 die', drill: 'die', labelAnchor: V(-SOC.x / 2, SOC.t / 2, -SOC.z / 2), explode: V(0, UP1, 0) });

  const w1 = bondWires(SOC.x, SOC.z, SOC.attach + SOC.t, 0.55, 14, gold);
  add(w1, { id: 'wires', info: 'wires', name: 'Bond wires', labelMinExplode: 0.3, labelAnchor: V(SOC.x / 2 + 0.5, 0.1, 0), explode: V(0, UP1, 0) });

  const capMat = new THREE.MeshStandardMaterial({ color: 0x1b1c20, roughness: 0.75, transparent: true, opacity: 0.92 });
  const cap = new THREE.Mesh(new THREE.BoxGeometry(CAP.x, CAP.h, CAP.z), capMat);
  cap.position.y = CAP.h / 2;
  cap.userData.shell = true;
  add(cap, { id: 'cap', info: 'cap', name: 'Mould cap', labelAnchor: V(CAP.x / 2, CAP.h / 2, -CAP.z / 2), explode: V(0, 2.4, -12) });

  // ----- The PoP ring of balls -----
  const ringBalls = instanced(new THREE.SphereGeometry(RING.ballR, 10, 8), MAT.solder(), ring.map(([x, z]) => [x, 0, z]), [1, TOP.gap / (RING.ballR * 2), 1]);
  ringBalls.position.y = TOP.gap / 2;
  add(ringBalls, { id: 'ring', info: 'ring', name: 'PoP balls (processor ↔ memory)', labelAnchor: V(BOT.x / 2 - 0.55, 0.2, BOT.z / 2 - 0.55), explode: V(0, 2.2, 0) });

  // ----- Memory package: substrate, die, wires, mould -----
  const topY = TOP.gap;
  const tsub = boxWithFaces(TOP.x, TOP.t, TOP.z, edge, MAT.substrate(), new THREE.MeshStandardMaterial({ color: 0x9a9da4, roughness: 0.5 }));
  tsub.position.y = topY + TOP.t / 2;
  add(tsub, { id: 'topSub', info: 'topSub', name: 'Memory package substrate', labelMinExplode: 0.2, labelAnchor: V(-TOP.x / 2, TOP.t / 2, TOP.z / 2), explode: V(16, 4.6, 0) });

  const dY = topY + TOP.t;
  const dramTop = MAT.textured(dramTexture(), { roughness: 0.3, metalness: 0.25 });
  const dram = boxWithFaces(DRAM.x, DRAM.t, DRAM.z, MAT.silicon(), dramTop, MAT.silicon());
  dram.position.y = dY + 0.03 + DRAM.t / 2;
  add(dram, { id: 'dram', info: 'dram', name: '1 Gb Mobile DDR die', drill: 'mddr', labelAnchor: V(DRAM.x / 2, DRAM.t / 2, -DRAM.z / 2), explode: V(16, 5.9, 0) });

  const w2 = bondWires(DRAM.x, DRAM.z, 0.03 + DRAM.t, 0.7, 12, gold);
  w2.position.y = dY;
  add(w2, { id: 'wires2', info: 'wires', name: 'Memory bond wires', label: false, explode: V(16, 5.6, 0) });

  const mouldTop = MAT.textured(chipTop(TOP.x, TOP.z, ['SAMSUNG', APL.ramPart, '1Gb Mobile DDR', '', `${APL.marking}`], '#1b1d22', 1.0), { roughness: 0.7, transparent: true });
  const mouldSide = new THREE.MeshStandardMaterial({ color: 0x1b1c20, roughness: 0.75, transparent: true });
  const mould = boxWithFaces(TOP.x, MOULD.h, TOP.z, mouldSide, mouldTop, mouldSide);
  mould.position.y = dY + MOULD.h / 2;
  mould.userData.shell = true;
  add(mould, { id: 'mould', info: 'mould', name: 'Memory mould (printed top)', labelAnchor: V(-TOP.x / 2, MOULD.h / 2, -TOP.z / 2), explode: V(16, 9.0, -13) });

  // ----- Traffic: dots from the die, out through a PoP ball, up to the memory die and back -----
  const P = (id) => parts.find((p) => p.userData.part.id === id).position;
  const dotGeo = new THREE.SphereGeometry(0.13, 10, 8);
  const dots = [];
  const lanes = [[6.3, -3], [6.3, 0], [6.3, 3], [-6.3, -2], [-6.3, 2], [-3, 6.3], [3, 6.3], [0, -6.3]];
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(dotGeo, new THREE.MeshBasicMaterial({ color: i % 4 === 3 ? 0xa78bfa : 0xf59e0b }));
    m.userData = { lane: lanes[i % lanes.length], t: (i * 0.31) % 1, dir: i % 2 ? 1 : -1 };
    group.add(m); dots.push(m);
  }
  const pts = [V(), V(), V(), V(), V(), V()];
  const pathFor = (lane) => {
    const sp = P('soc'), rp = P('ring'), tp = P('topSub'), dp = P('dram');
    const [lx, lz] = lane;
    const sx = Math.sign(lx) * Math.min(Math.abs(lx), SOC.x / 2) * 0.95, sz = Math.sign(lz) * Math.min(Math.abs(lz), SOC.z / 2) * 0.95;
    pts[0].set(sp.x + sx * 0.3, sp.y + SOC.t / 2 + 0.05, sp.z + sz * 0.3);
    pts[1].set(sp.x + sx, sp.y + SOC.t / 2 + 0.05, sp.z + sz);
    pts[2].set(rp.x + lx, 0.05, rp.z + lz);
    pts[3].set(rp.x + lx, rp.y + TOP.gap / 2 + 0.05, rp.z + lz);
    pts[4].set(tp.x + lx * 0.75, tp.y + TOP.t / 2 + 0.05, tp.z + lz * 0.75);
    pts[5].set(dp.x + Math.sign(lx) * Math.min(Math.abs(lx), DRAM.x / 2) * 0.4, dp.y + DRAM.t / 2 + 0.05, dp.z + Math.sign(lz) * Math.min(Math.abs(lz), DRAM.z / 2) * 0.4);
    return pts;
  };
  const along = (p, t, out) => {
    let total = 0; const seg = [];
    for (let i = 0; i < p.length - 1; i++) { const l = p[i].distanceTo(p[i + 1]); seg.push(l); total += l; }
    let d = t * total;
    for (let i = 0; i < seg.length; i++) { if (d <= seg[i] || i === seg.length - 1) return out.lerpVectors(p[i], p[i + 1], seg[i] ? Math.min(1, d / seg[i]) : 1); d -= seg[i]; }
    return out.copy(p[0]);
  };

  // ----- "Why stack?": the board area a separate memory package would take (Illustrative) -----
  if (S.stack) {
    const outline = (w, d, x, z, color) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.5, depthWrite: false }));
      m.position.set(x, -BOT.t - 0.6, z); return m;
    };
    const boardPlate = new THREE.Mesh(new THREE.BoxGeometry(46, 0.5, 22), new THREE.MeshStandardMaterial({ color: 0x8e8e93, transparent: true, opacity: 0.25, depthWrite: false }));
    boardPlate.position.set(8, -BOT.t - 0.95, 0);
    group.add(boardPlate);
    const ghostPkg = new THREE.Group();
    const gp = new THREE.Mesh(new THREE.BoxGeometry(12, 1.0, 12), new THREE.MeshStandardMaterial({ color: 0x64748b, transparent: true, opacity: 0.45 }));
    gp.position.y = 0.5;
    ghostPkg.add(gp, outline(16, 16, 0, 0, 0xf59e0b));
    ghostPkg.children[1].position.y = 0.03;
    for (let k = 0; k < 10; k++) {
      const tr = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.05, 0.12), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
      tr.position.set(-11, 0.03, -4.5 + k);
      ghostPkg.add(tr);
    }
    ghostPkg.position.set(19, -BOT.t - 0.68, 0);
    add(ghostPkg, { id: 'saved', info: 'ghost', extra: 'board', name: 'A separate memory package would need this', labelAnchor: V(-6, 1, -6) });
  }

  // ----- Your chips at the same scale (Typical sizes; positions Illustrative) -----
  if (S.scale) {
    const zOff = BOT.z / 2 + 22;
    const ip = new THREE.Group();
    const ipSub = new THREE.Mesh(new THREE.BoxGeometry(YOURS.cpuPkg.x, 0.6, YOURS.cpuPkg.z), MAT.substrate());
    ipSub.position.y = -0.3;
    const cdie = new THREE.Mesh(new THREE.BoxGeometry(YOURS.cpuDie.x, 0.33, YOURS.cpuDie.z), MAT.silicon());
    cdie.position.set(-8.0, 0.17, 0.6);
    const pdie = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.33, 5.6), MAT.silicon());
    pdie.position.set(12.5, 0.17, 0.6);
    ip.add(ipSub, cdie, pdie);
    ip.position.set(6, -BOT.t, zOff);
    add(ip, { id: 'i5', info: 'ghost', extra: 'i5', name: 'Your i5-1135G7 (45.5 × 25 mm)', labelAnchor: V(-YOURS.cpuPkg.x / 2, 0.4, -YOURS.cpuPkg.z / 2) });

    const avr = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(YOURS.avrBody, 1.0, YOURS.avrBody), MAT.mould());
    body.position.y = 0.5;
    avr.add(body);
    const leg = new THREE.MeshStandardMaterial({ color: 0xc9ccd2, metalness: 0.9, roughness: 0.3 });
    for (let i = 0; i < 8; i++) {
      const t = -2.8 + i * 0.8;
      for (const [x, z, w, d] of [[t, 4.0, 0.37, 1.0], [t, -4.0, 0.37, 1.0], [4.0, t, 1.0, 0.37], [-4.0, t, 1.0, 0.37]]) {
        const l = new THREE.Mesh(new THREE.BoxGeometry(w, 0.15, d), leg); l.position.set(x, 0.1, z); avr.add(l);
      }
    }
    avr.position.set(-BOT.x / 2 - 9, -BOT.t, 0);
    add(avr, { id: 'avr', info: 'ghost', extra: 'avr', name: 'Your ATmega328P (TQFP-32)', labelAnchor: V(-3.5, 1, -3.5) });
  }

  const update = (dt, viewer) => {
    const show = !S.paused;
    dots.forEach((d) => { d.visible = show; });
    if (!show) return false;
    for (const d of dots) {
      d.userData.t = (d.userData.t + dt * 0.3) % 1;
      const t = d.userData.dir > 0 ? d.userData.t : 1 - d.userData.t;
      along(pathFor(d.userData.lane), t, d.position);
    }
    viewer.invalidate();
    return true;
  };

  const act = (id, ui) => {
    if (id === 'stack') {
      S.stack = !S.stack; S.scale = false;
      ui.reload();
      if (S.stack) {
        ui.setExplode(0);
        ui.caption(1, -1, 'Stacked, the 128 MB costs no board area at all. Side by side (grey, Illustrative size) a separate memory package needs its own square of board plus a band of 16 data wires and about 20 address, command and clock wires (amber) between them: perhaps 250–300 mm², a large share of a phone board the size of half a playing card. The stacked bus is also a fraction of a millimetre long instead of centimetres, so each bit costs less energy.', 'Illustrative');
      } else { ui.caption(0); ui.toast('Back to the stack alone.'); }
      return;
    }
    if (id === 'scale') {
      S.scale = !S.scale; S.stack = false;
      ui.reload();
      if (S.scale) {
        ui.setExplode(0);
        ui.caption(1, -1, `At the same scale: your laptop's i5 package (45.5 × 25 mm) behind, your Arduino-class ATmega328P (7 × 7 mm body) on the left. The APL0098 stack, about 14 mm square, carries a 32-bit CPU, a GPU AND all of its RAM; the i5 carries none of its RAM; the ATmega carries 2 KB of RAM on its own die.`, 'Typical');
      } else { ui.caption(0); ui.toast('Comparison hidden.'); }
      return;
    }
    if (id === 'traffic') { S.paused = !S.paused; ui.toast(S.paused ? 'Memory traffic paused.' : 'Memory traffic: amber from the CPU, violet from the GPU, all through the ring of PoP balls.'); }
  };

  return { key: 'package', group, parts, frameScale: S.scale ? 0.8 : S.stack ? 0.85 : 0.95, viewDir: V(-0.55, 0.62, 0.95), initialExplode: 1, update, act, stop: () => {} };
}
