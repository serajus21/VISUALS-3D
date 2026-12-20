// Level 3: a piece of one block, cut open. Units: micrometres (level.unitMM = 0.001).
// Word-line layers stacked up (64 on your die), vertical strings through them, bit lines on top,
// select gates top and bottom, common source below, slits either side.
// Counts of layers are real; how many strings are drawn is a small sample (Illustrative).
import * as THREE from 'three';
import { makePart, instanced } from './common.js';

export const BLK = { nc: 16, nr: 4, px: 0.16, pz: 0.14, rHole: 0.05, tWL: 0.03, tOx: 0.025, sel: 2, slitZ: 0.36, src: 0.14 };

export function buildBlock(v, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const NL = v.layers, P = BLK.tWL + BLK.tOx;
  const nSel = BLK.sel;
  const yW = (k) => (nSel + k) * P;                      // bottom of word line k (0 = lowest)
  const H = (NL + 2 * nSel) * P;
  const X = BLK.nc * BLK.px + 0.3, xMid = 0;
  const colX = (c, r) => -X / 2 + 0.2 + c * BLK.px + (r % 2) * BLK.px / 2;
  const rowZ = (r) => -((BLK.nr - 1) / 2) * BLK.pz + r * BLK.pz;
  const zFront = rowZ(0);                                 // the cut: plates are drawn behind the front row's centre line

  // ----- Common source (bottom) -----
  const srcM = new THREE.MeshStandardMaterial({ color: 0x6b7280, metalness: 0.6, roughness: 0.4, emissive: 0x000000 });
  const src = new THREE.Mesh(new THREE.BoxGeometry(X, BLK.src, 2 * BLK.slitZ + 0.1), srcM);
  src.position.set(xMid, -BLK.src / 2, 0);
  add(src, { id: 'source', info: 'source', name: 'Common source', labelAnchor: new THREE.Vector3(X / 2, 0, -BLK.slitZ), explode: new THREE.Vector3(0, -0.5, 0) });

  // ----- Word-line layers: one instanced stack (plates behind the cut) -----
  const depth = BLK.slitZ - zFront;
  const wlMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.55, roughness: 0.35 });
  const wlPos = [];
  for (let k = 0; k < NL; k++) wlPos.push([xMid, yW(k) + BLK.tWL / 2, zFront + depth / 2]);
  const wls = instanced(new THREE.BoxGeometry(X, BLK.tWL, depth), wlMat, wlPos);
  const base = new THREE.Color(0x8d94a3);
  for (let k = 0; k < NL; k++) wls.setColorAt(k, base);
  wls.instanceColor.needsUpdate = true;
  const wlG = new THREE.Group(); wlG.add(wls);
  // oxide between them, faint
  const ox = new THREE.Mesh(new THREE.BoxGeometry(X, H, depth), new THREE.MeshStandardMaterial({ color: 0x9fb4c8, transparent: true, opacity: 0.12, depthWrite: false }));
  ox.position.set(xMid, H / 2, zFront + depth / 2); ox.raycast = () => {};
  wlG.add(ox);
  for (const m of [wls, ox]) m.userData.isShell = true;
  add(wlG, { id: 'wls', info: 'wl', name: `Word-line layers (${NL})`, labelAnchor: new THREE.Vector3(X / 2, yW(Math.round(NL * 0.6)), zFront), explode: new THREE.Vector3(0, 0, 0.6) });

  // ----- Select gates: SGS (bottom, shared) and SGD (top, one per row = sub-block) -----
  const selMat = (c) => new THREE.MeshStandardMaterial({ color: c, metalness: 0.4, roughness: 0.4, emissive: 0x000000 });
  const sgsM = selMat(0x7c5cd6);
  const sgs = new THREE.Group();
  for (let s = 0; s < nSel; s++) { const m = new THREE.Mesh(new THREE.BoxGeometry(X, BLK.tWL, depth), sgsM); m.position.set(xMid, s * P + BLK.tWL / 2, zFront + depth / 2); m.userData.isShell = true; sgs.add(m); }
  add(sgs, { id: 'sgs', info: 'sgs', name: 'Source select gate', labelAnchor: new THREE.Vector3(X / 2, P, zFront), explode: new THREE.Vector3(0, -0.25, 0.3) });
  const sgdMats = [];
  const sgd = new THREE.Group();
  for (let r = 0; r < BLK.nr; r++) {
    const za = r === 0 ? zFront : (rowZ(r - 1) + rowZ(r)) / 2 + 0.008, zb = r === BLK.nr - 1 ? BLK.slitZ : (rowZ(r) + rowZ(r + 1)) / 2 - 0.008;
    const m0 = selMat(0xa78bfa); sgdMats.push(m0);
    for (let s = 0; s < nSel; s++) { const m = new THREE.Mesh(new THREE.BoxGeometry(X, BLK.tWL, zb - za), m0); m.position.set(xMid, yW(NL) + s * P + BLK.tWL / 2, (za + zb) / 2); m.userData.isShell = true; sgd.add(m); }
  }
  add(sgd, { id: 'sgd', info: 'sgd', name: 'Drain select gates (one per row)', labelAnchor: new THREE.Vector3(-X / 2, H, zFront), explode: new THREE.Vector3(0, 0.5, 0.3) });

  // ----- Vertical strings -----
  const strPos = [];
  for (let r = 0; r < BLK.nr; r++) for (let c = 0; c < BLK.nc; c++) strPos.push([colX(c, r), H / 2 + 0.03, rowZ(r)]);
  const strMat = new THREE.MeshStandardMaterial({ color: 0xc9a46a, roughness: 0.5, metalness: 0.1 });
  const strings = instanced(new THREE.CylinderGeometry(BLK.rHole, BLK.rHole * 0.8, H + 0.06, 14), strMat, strPos);
  add(strings, { id: 'strings', info: 'strings', name: `Vertical strings (${BLK.nc} × ${BLK.nr} drawn)`, drill: 'string', labelAnchor: new THREE.Vector3(colX(BLK.nc - 1, 0), H * 0.35, rowZ(0) - BLK.rHole), explode: new THREE.Vector3(0, 0, -0.5) });

  // ----- Bit lines on top (pitch = half the hole pitch, because the rows are staggered) -----
  const yBL = H + 0.16;
  const blPos = [];
  for (let c = 0; c < BLK.nc * 2; c++) blPos.push([-X / 2 + 0.2 + c * BLK.px / 2, yBL, 0]);
  const blMat = new THREE.MeshStandardMaterial({ color: 0xb87333, metalness: 0.85, roughness: 0.3, emissive: 0x000000 });
  const bls = new THREE.Group();
  bls.add(instanced(new THREE.BoxGeometry(0.03, 0.04, 2 * BLK.slitZ + 0.2), blMat, blPos));
  bls.add(instanced(new THREE.CylinderGeometry(0.018, 0.018, 0.13, 8), blMat, strPos.map(([x, , z]) => [x, H + 0.08, z])));
  add(bls, { id: 'bitlines', info: 'bitlines', name: 'Bit lines', labelAnchor: new THREE.Vector3(X / 2 - 0.2, yBL, -BLK.slitZ - 0.1), explode: new THREE.Vector3(0, 0.9, 0) });

  // ----- Slits (filled walls) and the neighbouring block behind -----
  const slitM = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 0.7, roughness: 0.35 });
  const slit = new THREE.Mesh(new THREE.BoxGeometry(X, H, 0.03), slitM);
  slit.position.set(xMid, H / 2, BLK.slitZ + 0.015);
  add(slit, { id: 'slit', info: 'slit', name: 'Slit (block boundary)', labelMinExplode: 0.2, labelAnchor: new THREE.Vector3(-X / 2 + 0.3, H * 0.75, BLK.slitZ + 0.03), explode: new THREE.Vector3(0, 0, 0.9) });
  const nb = new THREE.Mesh(new THREE.BoxGeometry(X, H, 0.5), new THREE.MeshStandardMaterial({ color: 0x5b6478, transparent: true, opacity: 0.22, depthWrite: false }));
  nb.position.set(xMid, H / 2, BLK.slitZ + 0.03 + 0.25); nb.userData.isShell = true;
  add(nb, { id: 'nextBlock', info: 'nextBlock', name: 'Next block', labelMinExplode: 0.2, labelAnchor: new THREE.Vector3(X / 2, H, BLK.slitZ + 0.5), explode: new THREE.Vector3(0, 0, 1.6) });

  // ----- Highlights and operation effects (not selectable) -----
  const S = state.block || (state.block = { show: 'page', k: Math.round(NL * 0.4) });
  const ringGeo = new THREE.TorusGeometry(BLK.rHole + 0.012, 0.012, 6, 20);
  ringGeo.rotateX(Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
  const rings = new THREE.InstancedMesh(ringGeo, ringMat, BLK.nc * BLK.nr * 2);
  rings.raycast = () => {}; group.add(rings);
  const box = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(X + 0.04, H + 0.04, 2 * BLK.slitZ - (BLK.slitZ - (-BLK.slitZ)) * 0 + 0.04)), new THREE.LineBasicMaterial({ color: 0x4ade80 }));
  box.position.set(xMid, H / 2, 0); box.raycast = () => {}; group.add(box);
  const tmp = new THREE.Object3D();
  const setRings = (list) => {
    rings.count = list.length;
    list.forEach(([x, y, z], i) => { tmp.position.set(x, y, z); tmp.updateMatrix(); rings.setMatrixAt(i, tmp.matrix); });
    rings.instanceMatrix.needsUpdate = true;
  };
  const yCell = (k) => yW(k) + BLK.tWL / 2;
  const showUnit = () => {
    box.visible = S.show === 'block';
    if (S.show === 'cell') setRings([[colX(6, 0), yCell(S.k), rowZ(0)]]);
    else if (S.show === 'page') setRings(Array.from({ length: BLK.nc }, (_, c) => [colX(c, 0), yCell(S.k), rowZ(0)]));
    else setRings([]);
  };
  showUnit();

  const colorWL = (sel, other) => {
    for (let k = 0; k < NL; k++) wls.setColorAt(k, k === S.k && sel ? sel : other || base);
    wls.instanceColor.needsUpdate = true;
  };
  const electrons = [];
  const eGeo = new THREE.SphereGeometry(0.024, 6, 5);
  const eMat = new THREE.MeshBasicMaterial({ color: 0x56ccf2 });
  for (let c = 0; c < BLK.nc; c++) for (let j = 0; j < 5; j++) {
    const m = new THREE.Mesh(eGeo, eMat); m.visible = false; m.raycast = () => {}; group.add(m);
    electrons.push({ m, c, off: j / 5 });
  }
  const conducts = Array.from({ length: BLK.nc }, (_, c) => ((c * 7 + 3) % 5) < 3); // which cells of the page read as "below the reference"

  let op = null, t = 0, opUI = null;
  const OPS = {
    read: { sel: new THREE.Color(0xf2c94c), other: new THREE.Color(0x9b8ad8), sgd: 0x4c3a99, src: 0x000000, badge: 'Typical',
      text: () => `READ one page (word line ${S.k}, row 0). Unselected word lines get a "pass" voltage (≈ 6 V, violet) so every other cell conducts whatever it holds; the selected one gets a reference voltage (yellow). Row 0's drain select gate opens, the bit lines are precharged (≈ 0.5 V). Where the selected cell's threshold lies below the reference, current flows down its string (cyan) and its bit line discharges; the page buffer senses each of the ${BLK.nc} bit lines drawn (about 150,000 on the real die).` },
    program: { sel: new THREE.Color(0xef4444), other: new THREE.Color(0x9b8ad8), sgd: 0x4c3a99, src: 0x000000, badge: 'Typical',
      text: () => `PROGRAM one page. The selected word line is pulsed to about 15 to 20 V (red); the others get ≈ 8 to 10 V. Bit lines at 0 V let electrons tunnel through the thin oxide into the storage layer of the cells that must be programmed; bit lines raised to the supply voltage "inhibit" the rest. After each pulse the die verifies and pulses again, a little higher: about 1.9 ms for a TLC page, longer for QLC.` },
    erase: { sel: null, other: new THREE.Color(0x3b82f6), sgd: 0x000000, src: 0xb91c1c, badge: 'Typical',
      text: () => `ERASE the whole block. All ${NL} word lines are held near 0 V (blue) while about 20 V is applied to the channels from the source side (red), pulling the stored electrons out of every cell at once: about 15 ms for the reference die. This is why an SSD erases whole blocks of tens of megabytes but writes 16 KiB pages: the high voltage reaches the shared channels of every string in the block.` },
  };
  const startOp = (name, ui) => {
    op = name; t = 0; opUI = ui;
    const o = OPS[name];
    colorWL(o.sel, o.other);
    sgdMats.forEach((m, r) => m.emissive.setHex(r === 0 ? o.sgd : 0));
    srcM.emissive.setHex(o.src);
    blMat.emissive.setHex(name === 'read' ? 0x0b4a5a : name === 'program' ? 0x3a1010 : 0);
    S.show = name === 'erase' ? 'block' : 'page'; showUnit();
    ui.caption(name === 'read' ? 1 : name === 'program' ? 2 : 3, 3, o.text(), o.badge);
  };
  const clearOp = () => {
    op = null; colorWL(null, base); sgdMats.forEach((m) => m.emissive.setHex(0)); srcM.emissive.setHex(0); blMat.emissive.setHex(0);
    electrons.forEach((e) => { e.m.visible = false; });
    ringMat.color.setHex(0x4ade80);
  };
  const update = (dt, viewer) => {
    if (!op) return false;
    t += dt;
    if (op === 'read') {
      electrons.forEach((e) => {
        const on = conducts[e.c];
        e.m.visible = on;
        if (on) { const u = (t * 0.35 + e.off) % 1; e.m.position.set(colX(e.c, 0), H - u * H, rowZ(0)); }
      });
    } else if (op === 'program') {
      const k = 0.5 + 0.5 * Math.sin(t * 6);
      ringMat.color.setRGB(0.3 + 0.7 * k, 0.86 - 0.5 * k, 0.5 - 0.3 * k);
    } else if (op === 'erase') {
      const k = 0.5 + 0.5 * Math.sin(t * 4);
      ringMat.color.setRGB(0.2 + 0.7 * k, 0.4, 0.5 + 0.4 * k);
    }
    viewer.invalidate();
    return true;
  };
  const act = (id, ui) => {
    if (id === 'cell' || id === 'page' || id === 'block') {
      clearOp(); S.show = id; showUnit(); ui.caption(0);
      ui.toast(id === 'cell' ? 'One cell: one word line crossing one string.' : id === 'page' ? `One page: word line ${S.k} across every string of row 0 (16 drawn), read or written together: 16 KiB of data.` : 'One block: every layer of every string between two slits, erased together.');
    } else if (id === 'layer') {
      S.k = (S.k + 7) % NL; clearOp(); S.show = 'page'; showUnit(); ui.toast(`Word line ${S.k} of ${NL} selected.`);
    } else if (OPS[id]) startOp(id, ui);
    else if (id === 'stop') { clearOp(); ui.caption(0); }
    ui.refresh?.();
  };
  const stop = () => { clearOp(); opUI?.caption(0); };

  return { key: 'block', group, parts, frameScale: 1.08, viewDir: new THREE.Vector3(0.7, 0.42, -1.0), initialExplode: 0, update, act, stop };
}
