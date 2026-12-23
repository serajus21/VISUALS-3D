// Level 5: the crystal, in ångströms (1 scene unit = 1 Å = 0.1 nm).
// Ball-and-stick models built from the real lattice constants:
//   wurtzite GaN (blue): a = 3.189 Å, c = 5.185 Å, u = 0.377 (Standard, Ioffe)
//   zincblende AlGaInP lattice-matched to GaAs (red): a = 5.653 Å (Standard)
// The growth direction (c-axis, or [001]) points up (+y), as on every other level.
import * as THREE from 'three';
import { makePart } from './common.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const LAT = {
  gan: { a: 3.189, c: 5.185, u: 0.377, bond: 1.95 },
  zb: { a: 5.653, bond: 5.653 * Math.sqrt(3) / 4 },
};
const COL = { Ga: 0xb8a9c9, N: 0x3b6cf6, In: 0xf472b6, Al: 0xd1d5db, P: 0xf59e0b, Si: 0xfde047, Mg: 0x4ade80, Zn: 0x4ade80, H: 0xffffff };

// Build the atom list. Each atom: { el, p: Vector3, region: 'n' | 'well' | 'p' | 'act' }.
function wurtzite(state) {
  const { a, c, u } = LAT.gan;
  const nx = 7, nz = 7, nc = 10;                       // cells: 7 x 7 in the plane, 10 along c (52 Å)
  const a1 = V(a, 0, 0), a2 = V(a / 2, 0, a * Math.sqrt(3) / 2), cc = V(0, c, 0);
  // with a2 at 60° to a1, the second site of the hexagonal close packing is at (1/3, 1/3)
  const basis = [['M', 0, 0, 0], ['M', 1 / 3, 1 / 3, 0.5], ['N', 0, 0, u], ['N', 1 / 3, 1 / 3, 0.5 + u]];
  const Lx = nx * a, Lz = nz * a * Math.sqrt(3) / 2;
  const atoms = [];
  for (let i = -nz; i < nx + nz; i++) for (let j = 0; j < nz + 1; j++) for (let k = 0; k < nc; k++) for (const [t, f1, f2, f3] of basis) {
    const p = a1.clone().multiplyScalar(i + f1).add(a2.clone().multiplyScalar(j + f2)).add(cc.clone().multiplyScalar(k + f3));
    if (p.x < -0.01 || p.x > Lx - 0.3 || p.z < -0.01 || p.z > Lz - 0.3) continue;
    const ml = Math.floor((k + f3 + 0.01) * 2);       // monolayer index (two per cell along c)
    const region = ml < 6 ? 'n' : ml < 16 ? 'well' : 'p';
    atoms.push({ el: t === 'N' ? 'N' : 'Ga', p, region, ml });
  }
  return { atoms, Lx, Lz, H: nc * c, bond: LAT.gan.bond * 1.08, wellY: [3 * c, 8 * c], lattice: 'gan' };
}
function zincblende() {
  const { a } = LAT.zb;
  const n = 5, nc = 6;
  const fcc = [[0, 0, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [0.5, 0.5, 0]];
  const atoms = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < nc; k++) for (const [fx, fy, fz] of fcc) {
    for (const [t, d] of [['M', 0], ['P', 0.25]]) {
      const p = V((i + fx + d) * a, (k + fz + d) * a, (j + fy + d) * a);    // [001] along y
      const region = p.y < 2 * a ? 'n' : p.y < 4 * a ? 'act' : 'p';
      atoms.push({ el: t === 'P' ? 'P' : 'Ga', p, region });
    }
  }
  return { atoms, Lx: n * a, Lz: n * a, H: nc * a, bond: LAT.zb.bond * 1.08, wellY: [2 * a, 4 * a], lattice: 'zb' };
}

export function buildCrystal(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); const p = makePart(obj, opts); parts.push(p); return obj; };
  const chip = state.chipData;
  const S = state.crys = { lattice: null, hydrogen: false, bonds: true, compact: matchMedia('(max-width: 760px)').matches, ...(state.crys || {}) };
  if (!S.lattice || S.chip !== chip.key) { S.chip = chip.key; S.lattice = chip.key === 'red' || chip.key === 'gaasp' ? 'zb' : 'gan'; }
  const M = S.lattice === 'gan' ? wurtzite() : zincblende();
  let seed = 17; const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  // Alloy: replace metal atoms at random. GaN well: 20% In. AlGaInP: (Al0.3 Ga0.7)0.5 In0.5 P in the active
  // layer and (Al0.7 Ga0.3)0.5 In0.5 P in the claddings (Typical recipes; the arrangement is random).
  for (const at of M.atoms) {
    if (at.el !== 'Ga') continue;
    if (M.lattice === 'gan') { if (at.region === 'well' && rand() < 0.2) at.el = 'In'; }
    else { const r = rand(); const al = at.region === 'act' ? 0.3 : 0.7; at.el = r < 0.5 ? 'In' : r < 0.5 + 0.5 * al ? 'Al' : 'Ga'; }
  }
  // One donor in the n-side and one acceptor in the p-side, near the middle of the slab.
  const centre = V(M.Lx / 2, 0, M.Lz / 2);
  const pick = (region) => M.atoms.filter((a) => a.region === region && (a.el === 'Ga' || a.el === 'Al' || a.el === 'In')).sort((a, b) => a.p.distanceTo(V(centre.x, a.p.y, centre.z)) - b.p.distanceTo(V(centre.x, b.p.y, centre.z)))[0];
  const donor = pick('n'); donor.el = 'Si';
  const acc = pick('p'); acc.el = M.lattice === 'gan' ? 'Mg' : 'Zn';

  // Bonds: every metal-to-anion pair closer than the bond length (+8%), found with a spatial grid.
  const cell = M.bond, grid = new Map();
  const key = (p) => `${Math.floor(p.x / cell)},${Math.floor(p.y / cell)},${Math.floor(p.z / cell)}`;
  M.atoms.forEach((a, i) => { const k = key(a.p); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); });
  const bonds = [];
  M.atoms.forEach((a, i) => {
    if (a.el === 'N' || a.el === 'P') return;
    const [gx, gy, gz] = key(a.p).split(',').map(Number);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
      for (const j of grid.get(`${gx + dx},${gy + dy},${gz + dz}`) || []) {
        const b = M.atoms[j];
        if ((b.el === 'N' || b.el === 'P') && a.p.distanceTo(b.p) < M.bond) bonds.push([i, j]);
      }
    }
  });

  // Instanced spheres per element
  const o = new THREE.Object3D();
  const R = { Ga: 0.55, In: 0.62, Al: 0.5, N: 0.42, P: 0.55, Si: 0.62, Mg: 0.62, Zn: 0.62, H: 0.28 };
  const NAMES = { Ga: 'Gallium atoms', N: 'Nitrogen atoms', In: 'Indium atoms', Al: 'Aluminium atoms', P: 'Phosphorus atoms', Si: 'Silicon donor (on a metal site)', Mg: 'Magnesium acceptor (on a gallium site)', Zn: 'Zinc acceptor (on a metal site)' };
  const byEl = {};
  M.atoms.forEach((a) => { (byEl[a.el] = byEl[a.el] || []).push(a); });
  const meshes = {};
  // Hover detail for one atom: which layer it sits in and how many bonds are drawn to it
  // (four in the bulk; fewer at the cut faces of this small slab, where its neighbours were left out).
  const nb = new Map(); bonds.forEach(([i, j]) => { nb.set(M.atoms[i], (nb.get(M.atoms[i]) || 0) + 1); nb.set(M.atoms[j], (nb.get(M.atoms[j]) || 0) + 1); });
  const REG = M.lattice === 'gan' ? { n: 'n-GaN', well: 'InGaN well', p: 'p-GaN' } : { n: 'n-cladding', act: 'active layer', p: 'p-cladding' };
  const SYM = { Ga: 'Ga', N: 'N', In: 'In', Al: 'Al', P: 'P', Si: 'Si', Mg: 'Mg', Zn: 'Zn' };
  for (const [el, list] of Object.entries(byEl)) {
    const mat = new THREE.MeshStandardMaterial({ color: COL[el], roughness: 0.4, metalness: 0.1, emissive: el === 'Si' || el === 'Mg' || el === 'Zn' ? COL[el] : 0, emissiveIntensity: 0.5 });
    const m = new THREE.InstancedMesh(new THREE.SphereGeometry(R[el], 14, 10), mat, list.length);
    list.forEach((a, i) => { o.position.copy(a.p); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.computeBoundingSphere(); m.computeBoundingBox();
    const g = new THREE.Group(); g.add(m);
    const anchor = list.reduce((best, a) => (!best || a.p.x + a.p.z > best.p.x + best.p.z ? a : best), null).p.clone();
    add(g, { id: el, info: 'atom', extra: { el, n: list.length, lattice: M.lattice }, name: list.length > 1 ? `${NAMES[el]} · ${list.length}` : NAMES[el], describe: (k) => { const a = list[k]; if (!a) return ''; const n = nb.get(a) || 0; return `This ${SYM[el]} atom: in the ${REG[a.region]} · ${n} bond${n === 1 ? '' : 's'} drawn${n < 4 ? ' (cut face of the slab)' : ''}`; }, labelAnchor: el === 'Si' || el === 'Mg' || el === 'Zn' ? list[0].p.clone() : anchor, explode: el === 'Si' || el === 'Mg' || el === 'Zn' ? V(0, 0, M.Lz * 0.9) : V(0, 0, 0) });
    meshes[el] = m;
  }
  // Bonds as instanced cylinders
  const bg = new THREE.CylinderGeometry(0.13, 0.13, 1, 6, 1); bg.translate(0, 0.5, 0);
  const bm = new THREE.InstancedMesh(bg, new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.6 }), bonds.length);
  const up = V(0, 1, 0), q = new THREE.Quaternion();
  bonds.forEach(([i, j], k) => {
    const A = M.atoms[i].p, B = M.atoms[j].p, d = B.clone().sub(A);
    q.setFromUnitVectors(up, d.clone().normalize());
    o.position.copy(A); o.quaternion.copy(q); o.scale.set(1, d.length(), 1); o.updateMatrix(); bm.setMatrixAt(k, o.matrix);
  });
  o.quaternion.identity(); o.scale.set(1, 1, 1);
  const bondG = new THREE.Group(); bondG.add(bm); bondG.visible = S.bonds;
  add(bondG, { id: 'bonds', info: 'bonds', extra: { lattice: M.lattice, n: bonds.length }, name: `Bonds · ${bonds.length}`, label: false });

  // Region slabs (faint), so the n-side, the well / active layer and the p-side can be told apart
  const slab = (y0, y1, col, id, name) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(M.Lx + 2, y1 - y0, M.Lz + 2), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.06, depthWrite: false }));
    m.position.set(M.Lx / 2, (y0 + y1) / 2, M.Lz / 2);
    add(m, { id, info: 'region', extra: { id, lattice: M.lattice }, name, labelAnchor: V(-M.Lx / 2 - 1, 0, -M.Lz / 2 - 1) });
    m.userData.shell = true;
  };
  slab(-1, M.wellY[0], 0x3b82f6, 'rn', M.lattice === 'gan' ? 'n-GaN' : 'n-AlGaInP cladding');
  slab(M.wellY[0], M.wellY[1], 0x22d3ee, 'rw', M.lattice === 'gan' ? 'InGaN well (20% indium)' : 'AlGaInP active layer');
  slab(M.wellY[1], M.H + 1, 0xef4444, 'rp', M.lattice === 'gan' ? 'p-GaN' : 'p-AlGaInP cladding');

  // The donor's loosely bound electron and the acceptor's hole (Illustrative size: the real orbits are
  // about 2 to 3 nm across in GaN, larger than this whole slab).
  const cloud = new THREE.Mesh(new THREE.SphereGeometry(4.5, 24, 16), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.16, depthWrite: false }));
  cloud.position.copy(donor.p); group.add(cloud);
  const eDot = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 8), new THREE.MeshBasicMaterial({ color: 0x38bdf8 })); group.add(eDot);
  const hole = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.14, 8, 20), new THREE.MeshBasicMaterial({ color: 0xf87171 })); group.add(hole);
  // Hydrogen bonded next to magnesium (as grown, before annealing): it fills the hole
  const nNear = M.atoms.filter((a) => a.el === 'N' || a.el === 'P').sort((a, b) => a.p.distanceTo(acc.p) - b.p.distanceTo(acc.p))[0];
  const hPos = nNear.p.clone().add(nNear.p.clone().sub(acc.p).normalize().multiplyScalar(1.0));
  const hG = new THREE.Group();
  const hAt = new THREE.Mesh(new THREE.SphereGeometry(R.H, 12, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.4 }));
  hAt.position.copy(hPos); hG.add(hAt);
  if (S.hydrogen && M.lattice === 'gan') add(hG, { id: 'H', info: 'hydrogen', name: 'Hydrogen bound to the magnesium (as grown)', labelAnchor: hPos.clone(), explode: V(0, 0, M.Lz * 0.9) });

  // Recombination: an electron drifts up from the n-side, a hole down from the p-side; they meet in the
  // well, and a photon leaves sideways.
  const holeHome = acc.p.clone().add(V(0.9, 0, 0.9));
  const meet = V(M.Lx * 0.45, (M.wellY[0] + M.wellY[1]) / 2, M.Lz * 0.55);
  const ph = new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 8), new THREE.MeshBasicMaterial({ color: chip.glow })); group.add(ph);
  const trail = [];
  let t = 0;
  const update = (dt, viewer) => {
    t += dt * 0.25;
    const apart = viewer.explode > 0.05;
    const passive = S.hydrogen && M.lattice === 'gan';
    const u = t % 1;
    eDot.visible = !apart; hole.visible = !apart && !passive; ph.visible = false; cloud.visible = !apart;
    if (passive) {
      // with hydrogen in place there are no free holes on the p-side: the electron wanders and nothing happens
      along3(donor.p, meet, u < 0.5 ? u * 2 : 2 - u * 2, eDot.position, 1.5);
      hole.visible = false;
    } else if (u < 0.6) {
      const s2 = u / 0.6;
      along3(donor.p, meet, s2, eDot.position, 1.2);
      along3(holeHome, meet, s2, hole.position, 1.0);
      hole.lookAt(viewer.camera.position);
    } else if (u < 0.65) {
      eDot.position.copy(meet); hole.position.copy(meet);
    } else {
      eDot.visible = false; hole.visible = false; ph.visible = !apart;
      ph.position.copy(meet).add(V((u - 0.65) / 0.35 * M.Lx * 1.2, 0, (u - 0.65) / 0.35 * M.Lz * 0.6));
    }
    if (!passive && u < 0.6) hole.visible = !apart;
    viewer.invalidate();
    return true;
  };
  // a wandering path between two points (a random walk is what diffusion is; drawn as a wobbly line)
  function along3(a, b, s2, out, wob) {
    out.lerpVectors(a, b, s2);
    out.x += Math.sin(s2 * 23) * wob; out.z += Math.cos(s2 * 17) * wob; out.y += Math.sin(s2 * 11) * wob * 0.4;
  }

  // ---------- Panel ----------
  let hudEl = null, ui = null;
  const vol = M.lattice === 'gan' ? Math.sqrt(3) / 2 * LAT.gan.a ** 2 * LAT.gan.c : LAT.zb.a ** 3;
  const perCell = M.lattice === 'gan' ? 4 : 8;
  const dens = perCell / (vol * 1e-24);             // atoms per cm³
  function renderHud() {
    if (!hudEl) return;
    hudEl.classList.toggle('compact', !!S.compact);
    const nAt = M.atoms.length;
    const dop = 5e18;                              // a typical doping level, per cm³ (Typical)
    hudEl.innerHTML = `
      <div class="bt"><button data-h="fold">${S.compact ? '▸' : '▾'} THE CRYSTAL · ATOMS</button><span>${M.lattice === 'gan' ? 'wurtzite GaN' : 'zincblende AlGaInP'}</span></div>
      <div class="brow"><i>Lattice</i><div class="seg mini"><button data-h="gan" class="${M.lattice === 'gan' ? 'on' : ''}">GaN · blue</button><button data-h="zb" class="${M.lattice === 'zb' ? 'on' : ''}">AlGaInP · red</button></div></div>
      ${M.lattice === 'gan' ? `<div class="brow"><i>Magnesium</i><div class="seg mini"><button data-h="h1" class="${S.hydrogen ? 'on' : ''}">As grown (H)</button><button data-h="h0" class="${S.hydrogen ? '' : 'on'}">Annealed</button></div></div>` : ''}
      <div class="brow"><i>Bonds</i><div class="seg mini"><button data-h="b1" class="${S.bonds ? 'on' : ''}">Show</button><button data-h="b0" class="${S.bonds ? '' : 'on'}">Hide</button></div></div>
      <table>
        <tr><td>Lattice constant${M.lattice === 'gan' ? 's a · c' : ' a'}</td><td>${M.lattice === 'gan' ? `${LAT.gan.a} · ${LAT.gan.c} Å` : `${LAT.zb.a} Å`}</td></tr>
        <tr><td>Bond length</td><td>${(M.lattice === 'gan' ? LAT.gan.bond : LAT.zb.bond).toFixed(2)} Å</td></tr>
        <tr><td>Atoms drawn · bonds</td><td>${nAt} · ${bonds.length}</td></tr>
        <tr><td>Atoms per cm³ (from a, c)</td><td>${dens.toExponential(2)}</td></tr>
        <tr><td>Typical doping</td><td>5 × 10¹⁸ per cm³</td></tr>
        <tr><td>One dopant per</td><td>${Math.round(dens / dop).toLocaleString('en-GB')} atoms</td></tr>
      </table>
      <div class="verdict">${S.hydrogen && M.lattice === 'gan'
        ? 'As grown, each magnesium atom has a hydrogen atom sitting beside it (bonded to a nitrogen neighbour). The hydrogen supplies the electron the magnesium was missing, so there is no hole: the p-side does not conduct, the electron finds no partner, and nothing lights. For decades no one could make p-type GaN. Amano and Akasaki (1989) freed the holes with an electron beam; Nakamura (1992) found that heating in nitrogen drives the hydrogen out.'
        : `Each atom is bonded to four neighbours in a tetrahedron. The dopants are drawn one each, but a real slab this size (${nAt} atoms) would hold, on average, only ${(nAt / (dens / dop)).toFixed(2)} of each: dopants are rare. The electron (blue) wanders up from the silicon's side, the hole (red ring) down from the ${M.lattice === 'gan' ? 'magnesium' : 'zinc'}'s side; where they meet in the ${M.lattice === 'gan' ? 'well' : 'active layer'}, a broken bond is repaired and a photon leaves.`}</div>`;
    hudEl.querySelectorAll('[data-h]').forEach((el) => {
      el.onclick = () => {
        const h = el.dataset.h;
        if (h === 'fold') S.compact = !S.compact;
        else if (h === 'gan' || h === 'zb') { S.lattice = h; ui.reload(); return; }
        else if (h === 'h1' || h === 'h0') { S.hydrogen = h === 'h1'; ui.reload(); return; }
        else if (h === 'b1' || h === 'b0') { S.bonds = h === 'b1'; bondG.visible = S.bonds; }
        renderHud(); ui.refresh(); ui.invalidate();
      };
    });
  }
  const init = (u) => { ui = u; hudEl = u.hud.show(); renderHud(); };
  const stop = () => { ui?.hud.hide(); };
  state.crysSol = { lattice: M.lattice, n: M.atoms.length, dens };
  return { key: 'crystal', group, parts, frameScale: 0.95, frameCenter: V(M.Lx / 2, M.H / 2, M.Lz / 2), frameSize: Math.max(M.Lx, M.H, M.Lz) * 1.9, viewDir: V(0.8, 0.35, 1.0), initialExplode: 0, update, init, stop };
}
