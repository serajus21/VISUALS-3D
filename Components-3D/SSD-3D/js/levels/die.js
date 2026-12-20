// Level 2: one NAND die. Four planes of memory array, each with its page buffer and the
// "staircases" where word-line layers step out to their contacts; control logic, charge pumps
// and I/O pads along one edge; the CMOS circuits beneath the array.
// Units mm. The die outline is to scale; the vertical layers are exaggerated (Illustrative).
import * as THREE from 'three';
import { makePart, MAT, boxWithFaces, instanced } from './common.js';
import { PKGL } from '../data/ssd.js';
import { mmTexture, rng } from '../util/textures.js';

export const DIEV = { si: 0.06, cmos: 0.05, arr: 0.12, padW: 0.45, periW: 1.1, gap: 0.22, stairW: 0.28, pbW: 0.32 };

export function planeRects(v) {
  const D = PKGL.die[v.key];
  const xa = -D.x / 2 + DIEV.padW + DIEV.periW + 0.15, xb = D.x / 2 - 0.15;
  const za = -D.z / 2 + 0.15, zb = D.z / 2 - 0.15;
  const pw = (xb - xa - DIEV.gap) / 2, ph = (zb - za - DIEV.gap) / 2;
  const out = [];
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
    const x0 = xa + i * (pw + DIEV.gap), z0 = za + j * (ph + DIEV.gap);
    out.push({ i: out.length, x0, x1: x0 + pw, z0, z1: z0 + ph, pbSide: j === 0 ? 1 : -1 }); // page buffer on the inner edge
  }
  return out;
}

function arrayTexture(w, h, seed) {
  return mmTexture(w, h, 120, (ctx, W, H) => {
    ctx.fillStyle = '#2b5f86'; ctx.fillRect(0, 0, W, H);
    // Blocks: thin bands along the word-line direction (x), separated by slits.
    const nb = 126, bh = H / nb; // one band drawn per 4 real blocks (504 per plane)
    for (let b = 0; b < nb; b++) {
      ctx.fillStyle = b % 2 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.06)';
      ctx.fillRect(0, b * bh, W, bh);
      ctx.fillStyle = 'rgba(10,20,35,.55)'; ctx.fillRect(0, b * bh, W, bh * 0.12);
    }
    const R = rng(seed);
    ctx.strokeStyle = 'rgba(160,220,255,.10)'; ctx.lineWidth = 0.004;
    for (let k = 0; k < 120; k++) { const x = R() * W; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  });
}

export function buildDie(v, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const D = PKGL.die[v.key];
  const ySi = DIEV.si, yC = ySi + DIEV.cmos, yA = yC + DIEV.arr;

  // ----- Silicon body -----
  const si = new THREE.Mesh(new THREE.BoxGeometry(D.x, DIEV.si, D.z), MAT.silicon());
  si.position.y = DIEV.si / 2;
  add(si, { id: 'dieSi', info: 'dieSi', name: 'Silicon base', labelMinExplode: 0.3, labelAnchor: new THREE.Vector3(D.x / 2, DIEV.si, D.z / 2), explode: new THREE.Vector3(0, -0.6, 0) });

  // ----- CMOS under the array (seen with X-ray or when the array is lifted) -----
  const cm = mmTexture(D.x, D.z, 60, (ctx, W, H) => {
    ctx.fillStyle = '#3c4a5e'; ctx.fillRect(0, 0, W, H);
    const R = rng(21);
    for (let k = 0; k < 900; k++) { ctx.fillStyle = `rgba(${150 + R() * 80},${170 + R() * 60},${200},${0.08 + R() * 0.18})`; ctx.fillRect(R() * W, R() * H, 0.05 + R() * 0.3, 0.03 + R() * 0.12); }
    ctx.fillStyle = 'rgba(86,204,242,.35)';
    for (const p of planeRects(v)) { const zz = p.pbSide > 0 ? p.z1 - DIEV.pbW : p.z0; ctx.fillRect(p.x0 + W / 2, zz + H / 2, p.x1 - p.x0, DIEV.pbW); }
  });
  const cmos = boxWithFaces(D.x - 0.1, DIEV.cmos, D.z - 0.1, new THREE.MeshStandardMaterial({ color: 0x334155 }), MAT.textured(cm, { roughness: 0.5 }));
  cmos.position.y = ySi + DIEV.cmos / 2;
  add(cmos, { id: 'cua', info: 'cua', name: 'CMOS under the array', labelMinExplode: 0.25, labelAnchor: new THREE.Vector3(-D.x / 2 + 2.2, DIEV.cmos, D.z / 2 - 0.1), explode: new THREE.Vector3(0, 0, 0) });

  // ----- Pads and periphery along the -x edge -----
  const padG = new THREE.Group();
  const pp = [];
  for (let k = 0; k < 24; k++) pp.push([-D.x / 2 + 0.22, yC + 0.01, -D.z / 2 + 0.5 + k * (D.z - 1) / 23]);
  padG.add(instanced(new THREE.BoxGeometry(0.26, 0.02, (D.z - 1) / 23 * 0.55), MAT.gold(), pp));
  add(padG, { id: 'pads', info: 'pads', name: 'I/O pads', labelAnchor: new THREE.Vector3(-D.x / 2 + 0.2, yC, D.z / 2 - 0.5), explode: new THREE.Vector3(-0.8, 0, 0) });

  const peri = mmTexture(DIEV.periW, D.z - 0.3, 120, (ctx, W, H) => {
    ctx.fillStyle = '#4a5568'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#b45309'; ctx.fillRect(0.05, 0.1, W - 0.1, H * 0.28);           // charge pumps
    ctx.fillStyle = '#7c5cd6'; ctx.fillRect(0.05, H * 0.32, W - 0.1, H * 0.36);       // control logic and state machine
    ctx.fillStyle = '#c9a227'; ctx.fillRect(0.05, H * 0.72, W - 0.1, H * 0.25);       // I/O and ONFI interface
    ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.font = '0.11px DejaVu Sans, sans-serif';
    ctx.fillText('charge pumps', 0.1, H * 0.15); ctx.fillText('control logic', 0.1, H * 0.5); ctx.fillText('I/O interface', 0.1, H * 0.84);
  });
  const periM = boxWithFaces(DIEV.periW, DIEV.arr * 0.5, D.z - 0.3, new THREE.MeshStandardMaterial({ color: 0x4a5568 }), MAT.textured(peri, { roughness: 0.5 }));
  periM.position.set(-D.x / 2 + DIEV.padW + DIEV.periW / 2, yC + DIEV.arr * 0.25, 0);
  add(periM, { id: 'peri', info: 'peri', name: 'Logic, charge pumps, I/O', labelAnchor: new THREE.Vector3(0, DIEV.arr * 0.25, -D.z / 2 + 1.5), explode: new THREE.Vector3(-0.5, 0.25, 0) });

  // ----- Four planes: array slab, page buffer, staircases -----
  const S = state.die || (state.die = { multi: true });
  const glowMats = [];
  const rects = planeRects(v);
  for (const p of rects) {
    const g = new THREE.Group();
    const w = p.x1 - p.x0, h = p.z1 - p.z0;
    const aw = w - 2 * DIEV.stairW, ah = h - DIEV.pbW;
    const top = MAT.textured(arrayTexture(aw, ah, 30 + p.i), { roughness: 0.35, metalness: 0.2 });
    glowMats.push(top);
    const arr = boxWithFaces(aw, DIEV.arr, ah, new THREE.MeshStandardMaterial({ color: 0x24506f }), top);
    const azc = p.pbSide > 0 ? p.z0 + ah / 2 : p.z1 - ah / 2;
    arr.position.set((p.x0 + p.x1) / 2, yC + DIEV.arr / 2, azc);
    g.add(arr);
    // staircases at both word-line ends: 8 steps drawn (64 real)
    const stairMat = new THREE.MeshStandardMaterial({ color: 0x6b5a8e, roughness: 0.5 });
    for (const side of [-1, 1]) for (let s = 0; s < 8; s++) {
      const sw = DIEV.stairW / 8, hh = DIEV.arr * (8 - s) / 8;
      const st = new THREE.Mesh(new THREE.BoxGeometry(sw, hh, ah), stairMat);
      const xEdge = side < 0 ? p.x0 + DIEV.stairW - (s + 0.5) * sw : p.x1 - DIEV.stairW + (s + 0.5) * sw;
      st.position.set(xEdge, yC + hh / 2, azc);
      g.add(st);
    }
    add(g, { id: `plane${p.i}`, info: 'plane', extra: p.i, name: `Plane ${p.i}`, drill: 'block', labelAnchor: new THREE.Vector3((p.x0 + p.x1) / 2, yA, azc), explode: new THREE.Vector3(0, 0.55, 0) });
    p.arrMesh = arr; p.azc = azc; p.ah = ah;
  }
  // page buffers (one part)
  const pbG = new THREE.Group();
  const pbMat = new THREE.MeshStandardMaterial({ color: 0x56ccf2, roughness: 0.4, emissive: 0x0b3a4a });
  for (const p of rects) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(p.x1 - p.x0, DIEV.arr * 0.6, DIEV.pbW), pbMat);
    m.position.set((p.x0 + p.x1) / 2, yC + DIEV.arr * 0.3, p.pbSide > 0 ? p.z1 - DIEV.pbW / 2 : p.z0 + DIEV.pbW / 2);
    pbG.add(m); p.pbPos = m.position.clone();
  }
  add(pbG, { id: 'pageBuf', info: 'pageBuf', name: 'Page buffers', labelAnchor: rects[1].pbPos.clone().add(new THREE.Vector3((rects[1].x1 - rects[1].x0) / 2 - 0.4, 0.04, 0)), explode: new THREE.Vector3(0, 0.3, 0) });

  // ----- Read animation: pages sensed in each plane, then out through the pads -----
  const pulses = [];
  const pGeo = new THREE.BoxGeometry(0.22, 0.05, 0.12);
  const pMat = new THREE.MeshBasicMaterial({ color: 0x56ccf2 });
  const sweepMat = new THREE.MeshBasicMaterial({ color: 0xf2c94c, transparent: true, opacity: 0.85 });
  const sweeps = rects.map((p) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(p.x1 - p.x0 - 2 * DIEV.stairW, 0.012, 0.05), sweepMat);
    m.raycast = () => {}; group.add(m); return m;
  });
  rects.forEach((p) => {
    for (let k = 0; k < 3; k++) {
      const m = new THREE.Mesh(pGeo, pMat); m.raycast = () => {}; group.add(m);
      const a = p.pbPos.clone().setY(yA + 0.03), b = new THREE.Vector3(-D.x / 2 + 0.25, yC + 0.05, p.pbPos.z * 0.6);
      pulses.push({ m, a, b, off: k / 3, plane: p.i });
    }
  });
  let t = 0;
  const update = (dt, viewer) => {
    if (S.paused) return false;
    t += dt;
    const cyc = t % 3.2;                   // 0..2: sensing (the word line sweeps), 2..3.2: data out
    rects.forEach((p, i) => {
      const on = S.multi || i === 0;
      const sw = sweeps[i];
      sw.visible = on && cyc < 2;
      const frac = (Math.floor(t / 3.2) * 37 % 100) / 100;
      sw.position.set((p.x0 + p.x1) / 2, yA + 0.01 + viewer.explode * 0.55, p.azc - p.ah / 2 + frac * p.ah);
    });
    for (const q of pulses) {
      const on = (S.multi || q.plane === 0) && cyc >= 2;
      q.m.visible = on;
      if (on) q.m.position.lerpVectors(q.a, q.b, Math.min(1, ((cyc - 2) / 1.2 + q.off * 0.3) % 1));
    }
    viewer.invalidate();
    return true;
  };
  const act = (id, ui) => {
    if (id === 'multi') { S.multi = !S.multi; ui.toast(S.multi ? 'Multi-plane read: all four planes sense a page at once, four pages for one wait.' : 'Single-plane read: one plane works, three wait.'); }
    else if (id === 'pause') { S.paused = !S.paused; ui.toast(S.paused ? 'Paused.' : 'Resumed.'); }
  };

  return { key: 'die', group, parts, frameScale: 0.95, viewDir: new THREE.Vector3(-0.35, 0.85, 0.75), initialExplode: 0, update, act, stop: () => {} };
}
