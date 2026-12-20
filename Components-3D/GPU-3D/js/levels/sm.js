// Level 3: one streaming multiprocessor (Pascal), spread out as a floor plan.
// Units are arbitrary (the SM is 100 units across); proportions Illustrative, counts Standard.
import * as THREE from 'three';
import { makePart, MAT, boxWithFaces } from './common.js';
import { warpsFor } from '../data/levels2.js';

const mat = (c, e = 0) => new THREE.MeshStandardMaterial({ color: c, emissive: e, roughness: 0.5, metalness: 0.1 });

export function buildSm(variant, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const box = (w, h, d, color) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color)); return m; };
  const at = (m, x0, z0, w, d, h, y = 0) => { m.position.set(x0 + w / 2 - 50, y + h / 2, z0 + d / 2 - 50); return m; };

  const floor = boxWithFaces(104, 1, 104, mat(0x1e293b), mat(0x15202f));
  floor.position.y = -0.5;
  add(floor, { id: 'smBase', info: 'smBase', name: 'SM floor', label: false });

  add(at(box(96, 3, 7, 0xb0762c), 2, 2, 96, 7, 3), { id: 'icache', info: 'smIcache', name: 'Instruction cache', explode: new THREE.Vector3(0, 6, -12) });

  const lights = [], coreMats = [], schedMats = [];
  for (let p = 0; p < 4; p++) {
    const x0 = 2 + p * 24.5, W = 23;
    const ex = new THREE.Vector3((p - 1.5) * 7, 4, 0);
    const lab = p === 0;
    add(at(box(W, 2, 4, 0xd4953a), x0, 11, W, 4, 2), { id: `buf${p}`, info: 'smBuf', extra: p, name: 'Instruction buffer', label: lab, explode: ex });

    // Scheduler + 2 dispatch units, one part (double-click opens the Warp level).
    const sg = new THREE.Group();
    const sm = mat(0xf2994a, 0x000000); schedMats.push(sm);
    const s = new THREE.Mesh(new THREE.BoxGeometry(W, 3, 5), sm); at(s, x0, 16, W, 5, 3); sg.add(s);
    for (let d = 0; d < 2; d++) sg.add(at(box(10.5, 2, 3, 0xe9b872), x0 + d * 12.5, 22, 10.5, 3, 2));
    // 16 warp slots (64 per SM / 4 partitions), as lights above the scheduler.
    const lg = new THREE.SphereGeometry(0.55, 10, 8);
    const row = [];
    for (let k = 0; k < 16; k++) {
      const lm = new THREE.MeshStandardMaterial({ color: 0x1f2937, emissive: 0x000000 });
      const l = new THREE.Mesh(lg, lm);
      l.position.set(x0 + 1.5 + k * 1.33 - 50, 4.6, 18.5 - 50);
      sg.add(l); row.push({ m: lm, state: 'off', t: 0 });
    }
    lights.push(row);
    add(sg, { id: `sched${p}`, info: 'smSched', extra: p, name: `Warp scheduler ${p} (16 warp slots)`, label: lab || p === 3, drill: 'warp', explode: ex.clone().add(new THREE.Vector3(0, 1.5, 0)) });

    add(at(box(W, 8, 13, 0x7fd6a0), x0, 27, W, 13, 8), { id: `rf${p}`, info: 'smRF', extra: p, name: 'Register file 64 KB', label: lab, explode: ex.clone().add(new THREE.Vector3(0, 3, 0)) });

    // 32 FP32 lanes: 4 columns x 8 rows.
    const cg = new THREE.Group();
    const rowMats = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 4; c++) {
        const cm = mat(0x2fae66, 0x000000);
        rowMats.push(cm);
        cg.add(at(new THREE.Mesh(new THREE.BoxGeometry(4.6, 2, 1.7), cm), x0 + 0.6 + c * 5.6, 42 + r * 2.3, 4.6, 1.7, 2));
      }
    }
    coreMats.push(rowMats);
    add(cg, { id: `cores${p}`, info: 'smCores', extra: p, name: '32 FP32 lanes', label: lab, drill: 'cuda', explode: ex.clone().add(new THREE.Vector3(0, 1.5, 0)) });

    const lg2 = new THREE.Group();
    for (let k = 0; k < 8; k++) lg2.add(at(box(2.4, 1.6, 3, 0x56ccf2), x0 + 0.3 + k * 2.85, 62, 2.4, 3, 1.6));
    add(lg2, { id: `ldst${p}`, info: 'smLdst', extra: p, name: '8 load/store units', label: lab, explode: ex });
    const sf = new THREE.Group();
    for (let k = 0; k < 8; k++) sf.add(at(box(2.4, 1.6, 3, 0xc084fc), x0 + 0.3 + k * 2.85, 66, 2.4, 3, 1.6));
    add(sf, { id: `sfu${p}`, info: 'smSfu', extra: p, name: '8 special-function units', label: lab, explode: ex });
  }

  add(at(box(96, 5, 8, 0x3fbfa0), 2, 72, 96, 8, 5), { id: 'shared', info: 'smShared', name: 'Shared memory 96 KB', explode: new THREE.Vector3(0, 2, 12) });
  add(at(box(47, 4, 7, 0x2b8cc4), 2, 81, 47, 7, 4), { id: 'l1a', info: 'smL1', name: 'L1 / texture cache', explode: new THREE.Vector3(-3, 3, 16) });
  add(at(box(47, 4, 7, 0x2b8cc4), 51, 81, 47, 7, 4), { id: 'l1b', info: 'smL1', name: 'L1 / texture cache', label: false, explode: new THREE.Vector3(3, 3, 16) });
  const tx = new THREE.Group();
  for (let k = 0; k < 8; k++) tx.add(at(box(10.5, 2.5, 4, 0x5d6f96), 2 + k * 12.1, 89.5, 10.5, 4, 2.5));
  add(tx, { id: 'tex', info: 'smTex', name: '8 texture units', explode: new THREE.Vector3(0, 4, 20) });
  add(at(box(96, 3, 4.5, 0x4f9a6b), 2, 95, 96, 4.5, 3), { id: 'poly', info: 'smPoly', name: 'PolyMorph engine', explode: new THREE.Vector3(0, 5, 24) });

  // ----- Behaviour: warps living in each partition, one issued per cycle per scheduler -----
  const S = state.smAnim || (state.smAnim = { paused: false });
  const applyOcc = () => {
    const per = warpsFor(state.regs || 32) / 4;
    lights.forEach((row) => row.forEach((l, k) => { l.state = k < per ? (Math.random() < 0.35 ? 'wait' : 'ready') : 'off'; l.t = Math.random() * 2; }));
  };
  applyOcc();
  const COL = { off: [0x1f2937, 0], ready: [0x22c55e, 0x0b5d2a], wait: [0x0e7490, 0x06323f], issue: [0xffffff, 0x888888] };
  const paint = (l, st) => { l.m.color.setHex(COL[st][0]); l.m.emissive.setHex(COL[st][1]); };
  let tick = 0;
  const flash = [0, 0, 0, 0];

  return {
    key: 'sm', group, parts, frameScale: 0.85, viewDir: new THREE.Vector3(0.0, 1.35, 1.0),
    update(dt, viewer) {
      if (S.paused) return false;
      tick += dt;
      lights.forEach((row, p) => {
        row.forEach((l) => {
          if (l.state === 'off') { paint(l, 'off'); return; }
          l.t -= dt;
          if (l.state === 'wait' && l.t <= 0) { l.state = 'ready'; }
          if (l.state !== 'wait') paint(l, 'ready'); else paint(l, 'wait');
        });
      });
      if (tick > 0.35) {
        tick = 0;
        lights.forEach((row, p) => {
          const ready = row.filter((l) => l.state === 'ready');
          if (!ready.length) { flash[p] = 0; return; }
          const l = ready[Math.floor(Math.random() * ready.length)];
          paint(l, 'issue');
          if (Math.random() < 0.3) { l.state = 'wait'; l.t = 1.5 + Math.random() * 2.5; } // it issued a load: now waits
          flash[p] = 1;
        });
      }
      coreMats.forEach((ms, p) => {
        flash[p] = Math.max(0, flash[p] - dt * 3);
        const e = Math.round(flash[p] * 0x50);
        ms.forEach((m) => m.emissive.setRGB(e / 400, e / 160, e / 300));
        schedMats[p].emissive.setRGB(flash[p] * 0.25, flash[p] * 0.12, 0);
      });
      viewer.invalidate();
      return true;
    },
    act(id, ui) {
      if (id === 'pause') { S.paused = !S.paused; ui.toast(S.paused ? 'Issuing paused.' : 'Issuing resumed.'); return; }
      const regs = { r32: 32, r64: 64, r128: 128, r255: 255 }[id];
      if (regs) {
        state.regs = regs; applyOcc();
        const w = warpsFor(regs);
        ui.toast(`${regs} registers per thread → ${w} warps (${w * 32} threads) fit in the SM: ${w / 4} per scheduler.`);
        ui.refresh();
      }
    },
  };
}
