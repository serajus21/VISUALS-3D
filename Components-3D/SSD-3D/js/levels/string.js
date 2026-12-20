// Level 4: one vertical NAND string, cut open. Units: nanometres (level.unitMM = 1e-6).
// 12 of its word-line cells are drawn (64 on your die), with the select gates at both ends,
// the bit line on top and the common source below.
import * as THREE from 'three';
import { makePart } from './common.js';
import { sector, plate, RAD, WLT, OXT, PITCH, PLATE, LMAT, pointIn } from './nandgeo.js';
import { MODES, levelsOf, refs, levels, gray, electronsFor } from '../data/cellmodel.js';
import { rng } from '../util/textures.js';

export const NSTR = 12;

export function cellTypeOf(v, state) { return state.cellType || (v.cellType === 'floating gate' ? 'fg' : 'ct'); }

export function buildString(v, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const type = cellTypeOf(v, state);
  const mode = v.cell;
  const nSel = 2, N = NSTR + 2 * nSel;
  const yL = (i) => i * PITCH + OXT / 2;                 // bottom of layer i (0 = lowest select gate)
  const H = N * PITCH;
  const R = type === 'fg' ? RAD.fg : RAD.ct;
  const S = state.string || (state.string = { sel: 5, seed: 3 });
  const rand = rng(S.seed);
  const stored = Array.from({ length: NSTR }, () => Math.floor(rand() * levelsOf(mode)));

  // ----- Hole layers, full height -----
  const yBot = -40, hAll = H + 70;
  const core = sector(0, RAD.core, hAll, LMAT.core()); core.position.y = yBot;
  add(core, { id: 'core', info: 'core', name: 'Oxide core', labelMinExplode: 0.2, labelAnchor: new THREE.Vector3(-RAD.core * 0.7, H + 25, 0) });
  const chMat = LMAT.channel();
  const ch = sector(RAD.core, RAD.channel, hAll, chMat); ch.position.y = yBot;
  add(ch, { id: 'channel', info: 'channel', name: 'Polysilicon channel', drill: 'cell', labelAnchor: new THREE.Vector3(0, H * 0.45, -RAD.channel), explode: new THREE.Vector3(0, 0, 0) });
  const tn = sector(RAD.channel, RAD.tunnel, H, LMAT.tunnel()); tn.position.y = 0;
  add(tn, { id: 'tunnel', info: 'tunnel', name: 'Tunnel oxide', labelMinExplode: 0.15, labelAnchor: new THREE.Vector3(-RAD.tunnel, H * 0.7, 0), explode: new THREE.Vector3(-25, 0, 0) });

  // ----- Storage: floating-gate rings (one per word line) or one continuous trap film -----
  const stMat = type === 'fg' ? LMAT.fg() : LMAT.ct();
  const store = new THREE.Group();
  if (type === 'fg') {
    for (let i = nSel; i < nSel + NSTR; i++) { const m = sector(RAD.tunnel, R.store, WLT, stMat); m.position.y = yL(i); store.add(m); }
    const ipd = new THREE.Group();
    const ipdMat = LMAT.ipd();
    for (let i = nSel; i < nSel + NSTR; i++) { const m = sector(R.store, R.ipd, WLT, ipdMat); m.position.y = yL(i); ipd.add(m); }
    add(ipd, { id: 'ipd', info: 'ipd', name: 'Inter-gate insulator', labelMinExplode: 0.15, labelAnchor: new THREE.Vector3(-R.ipd, yL(nSel + 2), 0), explode: new THREE.Vector3(-90, 0, -40) });
  } else {
    const m = sector(RAD.tunnel, R.store, H, stMat); store.add(m);
    const bl = sector(R.store, R.block, H, LMAT.ipd());
    add(bl, { id: 'blockOx', info: 'blockOx', name: 'Blocking oxide', labelMinExplode: 0.15, labelAnchor: new THREE.Vector3(-R.block, H * 0.6, 0), explode: new THREE.Vector3(-90, 0, -40) });
  }
  add(store, { id: 'store', info: type === 'fg' ? 'fgRing' : 'ctFilm', name: type === 'fg' ? 'Floating gates' : 'Charge-trap film', drill: 'cell', labelAnchor: new THREE.Vector3(0, yL(nSel + NSTR - 2) + WLT / 2, -R.store), explode: new THREE.Vector3(-55, 0, -25) });

  // ----- Word-line plates, select gates, oxide between -----
  const wlMat = LMAT.wl(), selMat = LMAT.sel();
  const wls = new THREE.Group(), sels = new THREE.Group();
  const wlMeshes = [];
  for (let i = 0; i < N; i++) {
    const isSel = i < nSel || i >= nSel + NSTR;
    const m = plate(PLATE, isSel ? RAD.tunnel : R.hole, WLT, isSel ? selMat : wlMat.clone());
    m.position.y = yL(i);
    (isSel ? sels : wls).add(m);
    if (!isSel) wlMeshes.push(m);
  }
  add(wls, { id: 'wls', info: 'wlPlate', name: `Word lines (${NSTR} of ${v.layers} drawn)`, labelAnchor: new THREE.Vector3(PLATE / 2, yL(nSel + 7) + WLT, -PLATE / 2), explode: new THREE.Vector3(60, 0, 60) });
  add(sels, { id: 'sels', info: 'selGates', name: 'Select gates (top and bottom)', labelAnchor: new THREE.Vector3(-PLATE / 2, yL(N - 1) + WLT, PLATE / 2), explode: new THREE.Vector3(60, 0, 60) });
  const ox = new THREE.Mesh(new THREE.BoxGeometry(PLATE, H, PLATE), LMAT.oxide());
  ox.position.set(0, H / 2, 0); ox.raycast = () => {}; ox.userData.isShell = true;
  group.add(ox);

  // ----- Bit line and source -----
  const bl = new THREE.Mesh(new THREE.BoxGeometry(30, 30, PLATE + 80), new THREE.MeshStandardMaterial({ color: 0xb87333, metalness: 0.85, roughness: 0.3, emissive: 0x000000 }));
  bl.position.set(0, H + 60, 0);
  const plug = new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 40, 12), bl.material); plug.position.set(0, H + 30, 0);
  const blG = new THREE.Group(); blG.add(bl, plug);
  add(blG, { id: 'bitline', info: 'bitlines', name: 'Bit line', labelAnchor: new THREE.Vector3(0, H + 75, (PLATE + 80) / 2), explode: new THREE.Vector3(0, 60, 0) });
  const src = new THREE.Mesh(new THREE.BoxGeometry(PLATE + 40, 40, PLATE + 40), new THREE.MeshStandardMaterial({ color: 0x6b7280, metalness: 0.6, roughness: 0.4 }));
  src.position.set(0, -60, 0);
  add(src, { id: 'source', info: 'source', name: 'Common source', labelAnchor: new THREE.Vector3(PLATE / 2, -40, PLATE / 2), explode: new THREE.Vector3(0, -50, 0) });

  // ----- Stored electrons (green): more electrons, higher threshold -----
  const eGeo = new THREE.SphereGeometry(3.6, 6, 5);
  const eMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
  const eBox = new THREE.Group();
  stored.forEach((lv, j) => {
    const n = Math.round(electronsFor(mode, lv) / 30);
    for (let k = 0; k < n; k++) {
      const m = new THREE.Mesh(eGeo, eMat); m.raycast = () => {};
      m.position.copy(pointIn(RAD.tunnel, R.store, yL(nSel + j), yL(nSel + j) + WLT, rand));
      eBox.add(m);
    }
  });
  group.add(eBox);
  // the explode moves the storage part; keep the electrons with it
  const followStore = (viewer) => { eBox.position.copy(store.position); };

  // ----- Read: current down the channel if the selected cell's Vth is below the reference -----
  const flow = [];
  const fMat = new THREE.MeshBasicMaterial({ color: 0x56ccf2 });
  for (let k = 0; k < 14; k++) { const m = new THREE.Mesh(new THREE.SphereGeometry(3.2, 6, 5), fMat); m.visible = false; m.raycast = () => {}; group.add(m); flow.push({ m, off: k / 14 }); }
  let reading = null, t = 0;
  const paint = () => {
    wlMeshes.forEach((m, j) => {
      if (!reading) { m.material.emissive.setHex(0); return; }
      m.material.emissive.setHex(j === S.sel ? 0xa07800 : 0x2b2060);
    });
    selMat.emissive.setHex(reading ? 0x2b2060 : 0);
  };
  const doRead = (ui) => {
    const lv = stored[S.sel];
    const R0 = refs(mode);
    const kRef = Math.min(R0.length - 1, Math.max(0, lv - (lv % 2 ? 0 : 1)));    // a reference near this level, for the demonstration
    const vref = R0[kRef];
    const vth = levels(mode)[lv].mean;
    const on = vth < vref;
    reading = { on }; t = 0; paint();
    ui.caption(S.sel + 1, NSTR, `Reading word line ${S.sel}: every other word line and both select gates get a "pass" voltage (≈ 6 V, violet), so their cells conduct whatever they store. The selected word line gets a reference of ${vref.toFixed(2)} V (yellow). This cell stores level ${lv} of ${levelsOf(mode)} (bits ${gray(MODES[mode].bits, lv)}), threshold ≈ ${vth.toFixed(2)} V, so it ${on ? 'switches ON: current flows down the string (cyan) and the bit line discharges' : 'stays OFF: no current flows, the bit line stays charged'}. One comparison gives one answer; telling ${levelsOf(mode)} levels apart takes several references, one after another.`, 'Illustrative');
  };
  const update = (dt, viewer) => {
    followStore(viewer);
    if (!reading) return false;
    t += dt;
    flow.forEach((f) => {
      f.m.visible = reading.on;
      if (reading.on) { const u = (t * 0.3 + f.off) % 1; f.m.position.set(RAD.core + 5, H + 20 - u * (H + 60), 3); }
    });
    viewer.invalidate();
    return true;
  };
  const act = (id, ui) => {
    if (id === 'read') { if (reading) S.sel = (S.sel + 1) % NSTR; doRead(ui); }
    else if (id === 'type') { state.cellType = type === 'fg' ? 'ct' : 'fg'; ui.reload(); ui.toast(state.cellType === 'fg' ? 'Floating gate: a conducting polysilicon ring in each word line (your 660p).' : 'Charge trap: one insulating silicon-nitride film down the whole hole (most newer dies).'); }
    else if (id === 'shuffle') { S.seed++; ui.reload(); }
    else if (id === 'stop') { reading = null; paint(); flow.forEach((f) => { f.m.visible = false; }); ui.caption(0); }
  };
  const stop = () => { reading = null; };

  return { key: 'string', group, parts, frameScale: 1.25, viewDir: new THREE.Vector3(0.95, 0.4, 0.95), initialExplode: 0, update, act, stop };
}
