// Level 5: one cell, the physics level. Units: nanometres (level.unitMM = 1e-6).
// One word line wrapped round one stretch of the vertical channel, cut open, with its stored
// electrons drawn (one sphere for every 4 electrons). The side panel shows the threshold-voltage
// windows for SLC, MLC, TLC and QLC, and how leakage and wear blur them.
import * as THREE from 'three';
import { makePart } from './common.js';
import { sector, plate, RAD, WLT, OXT, PLATE, LMAT, pointIn } from './nandgeo.js';
import { MODES, MODE_ORDER, levelsOf, levels, refs, gray, electronsFor, ERASED, rawBitErrorRate } from '../data/cellmodel.js';
import { cellTypeOf } from './string.js';
import { rng } from '../util/textures.js';

export function cellState(v, state) {
  return state.cell || (state.cell = { mode: v.cell, level: Math.min(5, levelsOf(v.cell) - 1), years: 0, kc: 0 });
}

export function buildCell(v, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const type = cellTypeOf(v, state);
  const R = type === 'fg' ? RAD.fg : RAD.ct;
  const C = cellState(v, state);
  const ext = OXT + 18, y0 = -ext, hAll = WLT + 2 * ext;

  const core = sector(0, RAD.core, hAll, LMAT.core()); core.position.y = y0;
  add(core, { id: 'core', info: 'core', name: 'Oxide core', labelMinExplode: 0.2, labelAnchor: new THREE.Vector3(-RAD.core * 0.7, WLT + ext, 0) });
  const chMat = LMAT.channel();
  const ch = sector(RAD.core, RAD.channel, hAll, chMat); ch.position.y = y0;
  add(ch, { id: 'channel', info: 'channel', name: 'Channel (polysilicon)', labelAnchor: new THREE.Vector3(-RAD.channel, y0, 0) });
  const tn = sector(RAD.channel, RAD.tunnel, hAll, LMAT.tunnel()); tn.position.y = y0;
  add(tn, { id: 'tunnel', info: 'tunnel', name: 'Tunnel oxide', labelAnchor: new THREE.Vector3(0, WLT + ext * 0.75, -RAD.tunnel), explode: new THREE.Vector3(0, 22, 0) });
  const stMat = type === 'fg' ? LMAT.fg() : LMAT.ct();
  const st = type === 'fg' ? sector(RAD.tunnel, R.store, WLT, stMat) : sector(RAD.tunnel, R.store, hAll, stMat);
  if (type !== 'fg') st.position.y = y0;
  add(st, { id: 'store', info: type === 'fg' ? 'fgRing' : 'ctFilm', name: type === 'fg' ? 'Floating gate' : 'Charge-trap film (SiN)', labelAnchor: new THREE.Vector3(-R.store, WLT * 0.5, 0), explode: new THREE.Vector3(0, 44, 0) });
  const ins = type === 'fg' ? sector(R.store, R.ipd, WLT, LMAT.ipd()) : sector(R.store, R.block, hAll, LMAT.ipd());
  if (type !== 'fg') ins.position.y = y0;
  add(ins, { id: 'ins', info: type === 'fg' ? 'ipd' : 'blockOx', name: type === 'fg' ? 'Inter-gate insulator' : 'Blocking oxide', labelAnchor: new THREE.Vector3(0, WLT, -(type === 'fg' ? R.ipd : R.block)), explode: new THREE.Vector3(0, 66, 0) });
  const gMat = LMAT.wl();
  const gate = plate(PLATE, R.hole, WLT, gMat);
  add(gate, { id: 'gate', info: 'wlPlate', name: 'Word line (control gate)', labelAnchor: new THREE.Vector3(PLATE / 2, WLT, -PLATE / 2), explode: new THREE.Vector3(0, 95, 0) });
  for (const yy of [-OXT, WLT]) {
    const o = plate(PLATE, RAD.tunnel, OXT, LMAT.oxide()); o.position.y = yy; o.raycast = () => {}; o.userData.isShell = true; group.add(o);
  }

  // ----- Electrons (green), one sphere per 4 electrons -----
  const eGeo = new THREE.SphereGeometry(2.0, 6, 5);
  const eMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
  const MAXS = 80;
  const rand = rng(11);
  const spheres = [];
  const ys0 = type === 'fg' ? 0 : -4, ys1 = type === 'fg' ? WLT : WLT + 4;
  for (let i = 0; i < MAXS; i++) {
    const m = new THREE.Mesh(eGeo, eMat); m.raycast = () => {}; m.visible = false; group.add(m);
    spheres.push({ m, home: pointIn(RAD.tunnel, R.store, ys0, ys1, rand), from: null, t: 1 });
  }
  const countNow = () => {
    const L = levels(C.mode, C.years, C.kc)[C.level], F = levels(C.mode)[C.level];
    const frac = C.level === 0 ? 0 : Math.max(0, (L.mean - ERASED.mean) / (F.mean - ERASED.mean));
    return Math.min(MAXS, Math.round(electronsFor(C.mode, C.level) * frac / 4));
  };
  let shown = countNow();
  const place = (n, animate) => {
    spheres.forEach((s, i) => {
      const was = s.m.visible;
      s.m.visible = i < n;
      if (i < n && !was && animate) { s.from = new THREE.Vector3(s.home.x * 0.55, s.home.y, s.home.z * 0.55); s.t = 0; }
      else if (i < n) { s.t = 1; s.m.position.copy(s.home).add(st.position); }
    });
    shown = n;
  };
  place(shown, false);

  // ----- Behaviour: program step by step (ISPP), read, leak, wear -----
  let job = null, tt = 0, jobUI = null;
  const nLv = () => levelsOf(C.mode);
  const program = (ui, target) => {
    // erase first, then pulse upward until the verify passes
    C.level = 0; C.years = 0; place(0, false);
    const steps = [];
    const Ls = levels(C.mode);
    for (let k = 1; k <= target; k++) steps.push(k);
    job = { kind: 'prog', steps, i: 0, target, Ls }; tt = 0; jobUI = ui;
    if (!target) ui.caption(1, 1, `Erased: no stored electrons, Vth ≈ ${ERASED.mean} V, which this die reads as ${gray(MODES[C.mode].bits, 0)}.`, 'Illustrative');
  };
  const pulseCaption = () => {
    const { i, steps, target, Ls } = job;
    const k = steps[i];
    const vg = (14 + 0.35 * k * (16 / nLv())).toFixed(1);
    const reached = Ls[k].mean;
    jobUI.caption(i + 1, steps.length, `Pulse ${i + 1}: the word line is raised to about ${vg} V for a few microseconds. The field across the thin tunnel oxide lets electrons tunnel through it (Fowler-Nordheim tunnelling) into the ${type === 'fg' ? 'floating gate' : 'nitride film'}. Verify: Vth is now ≈ ${reached.toFixed(2)} V${k < target ? `, still below level ${target}'s window, so pulse again, a little higher` : `: inside level ${target}'s window (${gray(MODES[C.mode].bits, target)}). Stop.`}`, 'Illustrative');
  };
  const read = (ui) => {
    const L = levels(C.mode, C.years, C.kc)[C.level], Rf = refs(C.mode);
    const vth = L.mean;
    let got = 0; for (const r of Rf) if (vth > r) got++;
    const bits = MODES[C.mode].bits;
    gMat.emissive.setHex(0x6b5200);
    ui.caption(1, 1, `Read: the word line steps through ${Rf.length} reference voltage${Rf.length > 1 ? 's' : ''} (${Rf.map((r) => r.toFixed(2)).join(', ')} V). At each, the string conducts only if Vth (now ≈ ${vth.toFixed(2)} V) is lower. The cell lies above ${got} of them: level ${got}, bits ${gray(bits, got)}${got === C.level ? ', as stored.' : `, but it stored ${gray(bits, C.level)}: a bit error, which ECC must correct.`} (A real die reads each page with only the references that page's bit needs; ${bits === 4 ? 'QLC needs 15 in all' : `${Rf.length} in all`}.)`, 'Illustrative');
    setTimeout(() => gMat.emissive.setHex(0), 1500);
  };
  const ber = () => rawBitErrorRate(C.mode, C.years, C.kc);
  const update = (dt, viewer) => {
    let moving = false;
    for (const s of spheres) {
      if (s.m.visible && s.t < 1) {
        s.t = Math.min(1, s.t + dt * 1.6);
        s.m.position.lerpVectors(s.from, s.home, s.t).add(st.position);
        moving = true;
      } else if (s.m.visible) s.m.position.copy(s.home).add(st.position);
    }
    if (job?.kind === 'prog' && job.steps.length) {
      tt += dt;
      const fire = !job.started || tt > 1.4;
      if (fire) {
        if (job.started) job.i++;
        job.started = true; tt = 0;
        if (job.i >= job.steps.length) { job = null; jobUI.refresh?.(); }
        else {
          C.level = job.steps[job.i];
          place(countNow(), true); pulseCaption();
          chMat.emissive.setHex(0x3a1010);
          setTimeout(() => chMat.emissive.setHex(0), 400);
        }
      }
      moving = true;
    }
    if (moving) viewer.invalidate();
    return moving;
  };
  const act = (id, ui) => {
    if (id !== 'read') job = null;   // any change of state ends a programming sequence in progress
    if (id === 'mode') {
      C.mode = MODE_ORDER[(MODE_ORDER.indexOf(C.mode) + 1) % 4];
      C.level = Math.min(C.level, nLv() - 1); C.years = 0;
      place(countNow(), false); ui.caption(0); ui.refresh();
      ui.toast(`${C.mode}: ${MODES[C.mode].bits} bit${MODES[C.mode].bits > 1 ? 's' : ''} per cell, ${nLv()} levels to tell apart.`);
    } else if (id === 'store') {
      const target = (C.level + 1) % nLv();
      program(ui, target); ui.refresh();
    } else if (id === 'read') read(ui);
    else if (id === 'age') {
      C.years += 1; place(countNow(), false); ui.refresh();
      ui.caption(1, 1, `${C.years} year${C.years > 1 ? 's' : ''} later, unpowered: a few electrons have escaped through the oxides, more from the higher levels and from worn cells. The windows drift down and widen (dashed: fresh). Estimated raw bit errors: ${(ber() * 131072).toFixed(ber() * 131072 < 10 ? 1 : 0)} per 16 KiB page, before ECC. (Teaching model.)`, 'Illustrative');
    } else if (id === 'wear') {
      C.kc += 1; ui.refresh();
      ui.caption(1, 1, `${C.kc},000 program/erase cycles: each cycle drives electrons through the tunnel oxide and leaves a few trapped defects in it. The windows widen and leak faster. ${C.mode} is usually rated for ${MODES[C.mode].cycles} cycles. Estimated raw bit errors: ${(ber() * 131072).toFixed(0)} per 16 KiB page, before ECC. (Teaching model.)`, 'Illustrative');
    } else if (id === 'fresh') { C.years = 0; C.kc = 0; place(countNow(), false); ui.caption(0); ui.refresh(); }
    else if (id === 'type') { state.cellType = type === 'fg' ? 'ct' : 'fg'; ui.reload(); }
  };
  const stop = () => { job = null; };

  return { key: 'cell', group, parts, frameScale: 0.95, viewDir: new THREE.Vector3(0.95, 0.55, 0.95), initialExplode: 0, update, act, stop };
}
