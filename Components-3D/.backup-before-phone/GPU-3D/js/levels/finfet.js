// Level 6: two n-type FinFETs in series on three fins, drawn to scale for either
// Samsung 14 nm (which makes your MX330's GP108) or Intel 10 nm (your i5), for comparison.
// Adapted from CPU-3D's transistor level.
// Units: nanometres (1 unit = 1 nm). x = along the fins (source -> drain), z = across fins, y = up.
// y = 0 is the top of the isolation oxide; fins stand 46 nm above it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makePart, instanced } from './common.js';

import { NODES, setNode } from '../data/levels3.js';

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.1, ...o });

export function buildFinfet(variant, state) {
  const N_ = NODES[state.node || 'samsung']; setNode(N_);
  const FIN_PITCH = N_.finPitch, FIN_W = N_.finW, FIN_H = N_.finH, GATE_PITCH = N_.gatePitch, LG = N_.lg, MP = N_.metalPitch;
  const FINS = [-FIN_PITCH, 0, FIN_PITCH];
  const LEN = Math.round(GATE_PITCH * 4.25);
  const GATES = [-GATE_PITCH / 2, GATE_PITCH / 2];
  const GATE_TOP = FIN_H + 34, SPACER = 6;
  const ZW = FIN_PITCH * 2 + 82;  // width across the fins
  const group = new THREE.Group();
  const parts = [];

  // Substrate and the fins' buried part.
  const sub = new THREE.Mesh(new THREE.BoxGeometry(LEN + 40, 40, ZW + 14), mat(0x6b7280, { metalness: 0.3 }));
  sub.position.y = -40 - 20;
  group.add(sub);
  parts.push(makePart(sub, { id: 'substrate', info: 'fSub', name: 'Silicon substrate', label: true, labelAnchor: new THREE.Vector3(-LEN / 2 - 20, -50, ZW / 2), explode: new THREE.Vector3(0, -40, 0) }));

  // Isolation oxide (see-through with X-ray).
  const sti = new THREE.Mesh(new THREE.BoxGeometry(LEN + 40, 40, ZW + 14), mat(0x9fd3e6, { transparent: true, opacity: 0.55, roughness: 0.2 }));
  sti.position.y = -20;
  sti.userData.shell = true;
  group.add(sti);
  parts.push(makePart(sti, { id: 'sti', info: 'sti', name: 'Isolation oxide', labelAnchor: new THREE.Vector3(LEN / 2, 0, ZW / 2), explode: new THREE.Vector3(0, -20, 0) }));

  // Fins: silicon walls from the substrate (y = -40) to 46 nm above the oxide.
  const finGeos = FINS.map((z) => { const g = new THREE.BoxGeometry(LEN, FIN_H + 40, FIN_W); g.translate(0, (FIN_H - 40) / 2, z); return g; });
  const fins = new THREE.Mesh(mergeGeometries(finGeos), mat(0xa8b3c4, { metalness: 0.35, roughness: 0.3 }));
  group.add(fins);
  parts.push(makePart(fins, { id: 'fins', info: 'fin', name: 'Fins (3)', labelAnchor: new THREE.Vector3(-LEN / 2 + 8, FIN_H, FIN_PITCH), explode: new THREE.Vector3(0, 0, 0) }));

  // Channel glow: the fin surface under each gate, lit when that gate is on.
  const channels = GATES.map((gx) => {
    const geos = FINS.map((z) => { const g = new THREE.BoxGeometry(LG, FIN_H + 1, FIN_W + 1.2); g.translate(gx, FIN_H / 2, z); return g; });
    const m = new THREE.Mesh(mergeGeometries(geos), new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x22d3ee, emissiveIntensity: 0, transparent: true, opacity: 0, depthWrite: false }));
    group.add(m);
    return m;
  });

  // Source / drain epitaxy: diamond-shaped grown silicon on each fin.
  const epiMat = mat(0xd97786, { roughness: 0.45 });
  const regions = [[-LEN / 2 + 4, GATES[0] - LG / 2 - SPACER - 2], [GATES[0] + LG / 2 + SPACER + 2, GATES[1] - LG / 2 - SPACER - 2], [GATES[1] + LG / 2 + SPACER + 2, LEN / 2 - 4]];
  const epiGeos = [];
  for (const [x0, x1] of regions) for (const z of FINS) {
    const g = new THREE.CylinderGeometry(15, 15, x1 - x0, 4, 1);
    g.rotateZ(Math.PI / 2); g.scale(1, 1.55, 1); // a 4-sided cylinder lying along x: diamond cross-section
    g.translate((x0 + x1) / 2, FIN_H - 16, z);
    epiGeos.push(g);
  }
  const epi = new THREE.Mesh(mergeGeometries(epiGeos), epiMat);
  group.add(epi);
  parts.push(makePart(epi, { id: 'epi', info: 'epi', name: 'Source / drain', labelAnchor: new THREE.Vector3(regions[2][1] - 10, FIN_H + 5, FIN_PITCH), explode: new THREE.Vector3(0, 6, 0) }));

  // Gates: high-k layer, metal gate, spacers. Each gate a separate part.
  const gates = [];
  GATES.forEach((gx, i) => {
    const g = new THREE.Group();
    const hk = new THREE.Mesh(new THREE.BoxGeometry(LG + 2, GATE_TOP + 2, ZW), mat(0xf5d76e, { roughness: 0.3 }));
    hk.position.set(0, GATE_TOP / 2 - 1, 0);
    const metal = new THREE.Mesh(new THREE.BoxGeometry(LG, GATE_TOP, ZW - 2), mat(0x8b95a8, { metalness: 0.8, roughness: 0.25, emissive: 0xf59e0b, emissiveIntensity: 0 }));
    metal.position.set(0, GATE_TOP / 2 + 0.5, 0);
    const spGeo = new THREE.BoxGeometry(SPACER, GATE_TOP + 2, ZW);
    const sp1 = new THREE.Mesh(spGeo, mat(0xe2e8f0, { roughness: 0.7 })); sp1.position.set(-LG / 2 - SPACER / 2 - 1, GATE_TOP / 2, 0);
    const sp2 = sp1.clone(); sp2.position.x = LG / 2 + SPACER / 2 + 1;
    g.add(hk, metal, sp1, sp2);
    g.position.x = gx;
    group.add(g);
    parts.push(makePart(g, { id: `gate${i ? 'B' : 'A'}`, info: 'gate', extra: i ? 'B' : 'A', name: `Gate ${i ? 'B' : 'A'}`, labelAnchor: new THREE.Vector3(0, GATE_TOP, i ? ZW / 2 - 8 : -ZW / 2 + 8), explode: new THREE.Vector3(0, 70, 0) }));
    gates.push(metal);
  });

  // Trench contacts (cobalt) on the outer source and drain; gate contacts over the active area.
  const coMat = mat(0x7fa7c9, { metalness: 0.85, roughness: 0.3 });
  const tc = new THREE.Group();
  for (const [x0, x1] of [regions[0], regions[2]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(Math.min(30, x1 - x0 - 10), GATE_TOP - FIN_H + 26, ZW - 26), coMat);
    m.position.set(x0 < 0 ? x1 - 22 : x0 + 22, FIN_H + (GATE_TOP - FIN_H + 26) / 2 - 8, 0);
    tc.add(m);
  }
  group.add(tc);
  parts.push(makePart(tc, { id: 'contacts', info: 'contact', name: 'Trench contacts', labelAnchor: new THREE.Vector3(regions[0][1] - 22, GATE_TOP + 15, 55), explode: new THREE.Vector3(0, 120, 0) }));
  const gcPos = GATES.map((gx) => [gx, GATE_TOP + 10, N_.coag ? 0 : FIN_PITCH + 30]);
  const gc = instanced(new THREE.BoxGeometry(14, 20, 14), coMat, gcPos);
  group.add(gc);
  parts.push(makePart(gc, { id: 'gcontacts', info: 'gcontact', name: 'Gate contacts', labelAnchor: new THREE.Vector3(GATES[1], GATE_TOP + 20, 0), explode: new THREE.Vector3(0, 150, 0) }));

  // First metal layer (Illustrative routing): lines along x, 36 nm pitch.
  const m0 = new THREE.Group();
  const cuMat = mat(0xd08a4a, { metalness: 0.9, roughness: 0.3, transparent: true, opacity: 0.45, depthWrite: false });
  const nM = Math.max(2, Math.floor((ZW - 10) / MP));
  for (let k = 0; k < nM; k++) {
    const z = (k - (nM - 1) / 2) * MP;
    const m = new THREE.Mesh(new THREE.BoxGeometry(LEN + 20, 22, MP / 2), cuMat);
    m.position.set(0, GATE_TOP + 31, z);
    m0.add(m);
  }
  group.add(m0);
  parts.push(makePart(m0, { id: 'm0', info: 'm0', name: 'First metal layer', labelAnchor: new THREE.Vector3(LEN / 2, GATE_TOP + 31, ((nM - 1) / 2) * MP), explode: new THREE.Vector3(0, 220, 0) }));

  // Electrons travelling source -> drain along the fin surfaces.
  const N = 90;
  const eGeo = new THREE.SphereGeometry(2.2, 8, 6);
  const elec = new THREE.InstancedMesh(eGeo, new THREE.MeshStandardMaterial({ color: 0x93c5fd, emissive: 0x3b82f6, emissiveIntensity: 1.8 }), N);
  const es = [];
  for (let i = 0; i < N; i++) {
    es.push({ x: -LEN / 2 + Math.random() * LEN, fin: FINS[i % 3], side: Math.floor(i / 3) % 3, h: FIN_H - 4 - Math.random() * (FIN_H - 10), sp: 50 + Math.random() * 30 });
  }
  group.add(elec);

  const on = { A: true, B: true };
  const o = new THREE.Object3D();
  function place(dt, viewer) {
    const conduct = on.A && on.B;
    const show = (viewer?.explode ?? 0) < 0.05;
    elec.visible = show;
    for (let i = 0; i < N; i++) {
      const e = es[i];
      let v = conduct ? e.sp : 0;
      // Electrons stop at a gate that is off (no channel there).
      for (const [k, gx] of [['A', GATES[0]], ['B', GATES[1]]]) {
        if (!on[k] && e.x < gx - LG / 2 && e.x + v * dt >= gx - LG / 2 - 3) v = 0;
      }
      if (!conduct) v = Math.max(0, e.sp * 0.02); // tiny leakage drift
      e.x += v * dt;
      if (e.x > LEN / 2) e.x = -LEN / 2;
      const y = e.side === 0 ? FIN_H + 2 : e.h;
      const z = e.fin + (e.side === 1 ? -FIN_W / 2 - 2 : e.side === 2 ? FIN_W / 2 + 2 : 0);
      o.position.set(e.x, y, z); o.updateMatrix(); elec.setMatrixAt(i, o.matrix);
    }
    elec.instanceMatrix.needsUpdate = true;
    elec.computeBoundingSphere();
  }
  function showGates() {
    ['A', 'B'].forEach((k, i) => {
      gates[i].material.emissiveIntensity = on[k] ? 0.35 : 0;
      channels[i].material.opacity = on[k] ? 0.55 : 0;
      channels[i].material.emissiveIntensity = on[k] ? 0.8 : 0;
    });
  }
  showGates();

  return {
    key: 'transistor', group, parts, frameScale: 1.1 * (78 / GATE_PITCH), // same camera distance for both nodes, so sizes compare
    viewDir: new THREE.Vector3(0.75, 0.6, 0.95),
    update(dt, viewer) { place(dt, viewer); return true; },
    act(id, ui) {
      if (id.startsWith('n-')) { state.node = id.slice(2); ui.reload(); return; }
      const k = id === 'gA' ? 'A' : id === 'gB' ? 'B' : null;
      if (!k) return;
      on[k] = !on[k];
      showGates();
      const both = on.A && on.B;
      ui.caption(1, -1, `${N_.short}: Gate A ${on.A ? 'ON' : 'off'}, Gate B ${on.B ? 'ON' : 'off'}: ${both ? 'both channels exist, so electrons flow from source to drain. The output is pulled to 0 (this is a NAND gate\'s pull-down path).' : 'at least one channel is missing, so the path is broken and almost no current flows (only a tiny leakage).'}`);
    },
  };
}
